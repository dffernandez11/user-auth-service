import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { ConfigService } from '@nestjs/config';
import { AmqpConnection } from '@golevelup/nestjs-rabbitmq';

import {
  PasswordChangedEvent,
  PasswordResetEvent,
  PasswordResetOtpEvent,
  TwoFACodeEvent,
  TypeEvent,
  UserCreatedEvent,
} from './interfaces/email-event-payload.interface';
import { EMAIL_ROUTING_KEYS, EmailRoutingKey, PUBLISH_OPTIONS } from './constants/events.constants';

@Injectable()
export class RabbitMQService {
  private readonly logger = new Logger(RabbitMQService.name);
  private readonly source: string;
  private readonly exchangeName: string;
  private readonly maxRetries: number;
  private readonly retryDelay: number;

  constructor(
    private readonly amqpConnection: AmqpConnection,
    private readonly configService: ConfigService,
  ) {
    this.source = this.configService.getOrThrow<string>('JWT_ISSUER');
    this.exchangeName = this.configService.getOrThrow<string>('RABBITMQ_EXCHANGE');
    this.maxRetries = this.configService.getOrThrow<number>('RABBITMQ_PUBLISH_RETRIES');
    this.retryDelay = this.configService.getOrThrow<number>('RABBITMQ_RETRY_DELAY');
  }

  /**
   * Publica evento de usuario creado.
   *
   * @param data - Datos del usuario (sin campos base)
   */
  async publishUserCreated(
    fullname: string,
    userEmail: string,
    username: string,
    password: string,
  ): Promise<void> {
    const event: UserCreatedEvent = {
      eventId: randomUUID(),
      timestamp: new Date().toISOString(),
      source: this.source,
      fullName: fullname,
      email: userEmail,
      username: username,
      password: password,
    };

    await this.publishWithRetry(EMAIL_ROUTING_KEYS.USER_CREATED, event);
  }

  /**
   * Publica evento de código de verificación generado (2FA).
   *
   * @param data - Email y código de verificación
   */
  async publishTwoFACode(userEmail: string, userCode: string): Promise<void> {
    const event: TwoFACodeEvent = {
      eventId: randomUUID(),
      timestamp: new Date().toISOString(),
      source: this.source,
      email: userEmail,
      code: userCode,
    };

    await this.publishWithRetry(EMAIL_ROUTING_KEYS.TWO_FA_CODE, event);
  }

  /**
   * Publica evento de reset de contraseña.
   *
   * @param data - Email - Token de reset
   */
  async publishPasswordReset(userEmail: string, tokenReset: string): Promise<void> {
    const event: PasswordResetEvent = {
      eventId: randomUUID(),
      timestamp: new Date().toISOString(),
      source: this.source,
      email: userEmail,
      resetToken: tokenReset,
    };

    await this.publishWithRetry(EMAIL_ROUTING_KEYS.PASSWORD_RESET, event);
  }

  /**
   * Publica evento de código OTP para restablecimiento de contraseña
   *
   * @param userEmail - Email del usuario
   * @param otpCode - Cödigo OTP de 6 dígitos
   */
  async publishPasswordResetOtp(userEmail: string, otpCode: string): Promise<void> {
    const event: PasswordResetOtpEvent = {
      eventId: randomUUID(),
      timestamp: new Date().toISOString(),
      source: this.source,
      email: userEmail,
      code: otpCode,
    };

    await this.publishWithRetry(EMAIL_ROUTING_KEYS.PASSWORD_RESET_OTP, event);
  }

  /**
   * Publica evento de notificación de cambio de contraseña
   *
   * @param userEmail - Email del usuario
   */
  async publishPasswordChanged(
    userEmail: string,
    ipAddress?: string,
    device?: string,
  ): Promise<void> {
    const event: PasswordChangedEvent = {
      eventId: randomUUID(),
      timestamp: new Date().toISOString(),
      source: this.source,
      email: userEmail,
      changedAt: new Date().toISOString(),
      ipAddress,
      device,
    };

    await this.publishWithRetry(EMAIL_ROUTING_KEYS.PASSWORD_CHANGED, event);
  }

  /**
   * Publica evento a RabbitMQ con reintentos automáticos.
   *
   * @param routingKey - Routing key del evento
   * @param event - Evento a publicar
   * @param attempt - Número de intento actual (interno)
   */
  private async publishWithRetry(
    routingKey: EmailRoutingKey,
    event: TypeEvent,
    attempt: number = 1,
  ): Promise<void> {
    try {
      await this.amqpConnection.publish(this.exchangeName, routingKey, event, PUBLISH_OPTIONS);

      this.logger.log(`Evento publicado: ${routingKey} | EventID: ${event.eventId}`);

      // Log detallado solo en desarrollo
      if (this.configService.get<string>('NODE_ENV') === 'development') {
        this.logger.debug(`Payload: ${JSON.stringify(event, null, 2)}`);
      }
    } catch (error: unknown) {
      if (attempt < this.maxRetries) {
        // Reintento
        this.logger.warn(
          `Error al publicar ${routingKey} (intento ${attempt}/${this.maxRetries}):`,
          (error as Error) ? error : String(error),
          `Reintentando en ${this.retryDelay}ms...`,
        );

        // Esperar antes de reintentar
        await this.sleep(this.retryDelay);

        // Reintentar recursivamente
        return this.publishWithRetry(routingKey, event, attempt + 1);
      } else {
        // Falló definitivamente
        this.logger.error(
          `Error CRÍTICO: No se pudo publicar evento ${routingKey} después de ${this.maxRetries} intentos`,
          error instanceof Error ? error.stack : error,
        );

        /**
         * TO-DO: Implementar fallback más robusto
         *
         * Opciones:
         * 1. Guardar en DB para reintento manual
         * 2. Enviar alerta a equipi de ops
         * 3. Métricas para monitoreo
         */
      }
    }
  }

  /**
   * Espera un tiempo determinado (para reintentos).
   *
   * @param ms - Milisegundos a esperar
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
