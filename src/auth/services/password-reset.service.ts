/**
 * PasswordResetService
 *
 * Servicio de gestión de restablecimiento de contraseña
 *
 * RESPONSABILIDADES:
 * - Genera y almacenar OTP + resetToken vinculados
 * - Validar OTP con límite de intentos
 * - Activar resetToken después de verificar OTP
 * - Validar y revocar resetToken (un solo uso)
 * - Getsionar TTL y expiración en Redis
 */
import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'crypto';

import { PasswordResetOtpData, ResetTokenData } from '../interfaces/password-reset.interface';
import { RedisCacheService } from '../../redis/redis-cache.service';

@Injectable()
export class PasswordResetService {
  private readonly logger = new Logger(PasswordResetService.name);
  // Prefijos de claves en Redis
  private readonly OTP_PREFIX = 'password-reset:otp:';
  private readonly TOKEN_PREFIX = 'password-reset:token:';
  // Configuraciones
  private readonly OTP_TTL_SECONDS = 5 * 60; // 5 minutos
  private readonly TOKEN_TTL_SECONDS = 5 * 60; // 5 minutos
  private readonly MAX_OTP_ATTEMPTS = 3;

  constructor(private readonly cache: RedisCacheService) {}

  /**
   * Genera y almacena código OTP + resetToken vinculados
   *
   * @param userId - ID del usuario
   * @param email - Email del usuario
   * @param otpCode - Código OTP generado
   * @returns - resetToken generado (para uso interno)
   */
  async createPasswordResetRequest(
    userId: string,
    email: string,
    otpCode: string,
  ): Promise<string> {
    const resetToken = randomUUID();
    const now = Date.now();

    const otpData: PasswordResetOtpData = {
      code: otpCode,
      resetToken,
      email,
      attempts: 0,
      maxAttempts: this.MAX_OTP_ATTEMPTS,
      createdAt: now,
      userId,
    };

    const otpKey = this.getOtpKey(userId);

    try {
      // Guardar OTP en Redis con TTL
      await this.cache.set(otpKey, JSON.stringify(otpData), this.OTP_TTL_SECONDS * 1000);

      this.logger.debug(
        `[REDIS] OTP creado para usuario: ${userId} | TTL: ${this.OTP_TTL_SECONDS}s`,
      );

      return resetToken;
    } catch (error) {
      this.logger.error(`Error al crear OTP para usuario: ${userId}`, (error as Error).message);
      throw new Error('Error al crear solicitud de restablecimiento');
    }
  }

  /**
   * Valida código OTP y activa el resetToken
   *
   * @param userId - ID del usuario
   * @param email - Email del usuario (validación adicional)
   * @param inputCode - Código OTP ingresado
   * @returns - resetToken activado o null si falla
   */
  async verifyOtpAndActivateToken(
    userId: string,
    email: string,
    inputCode: string,
  ): Promise<string | null> {
    const otpKey = this.getOtpKey(userId);

    try {
      // Obtener datos del OTP
      const storeData = await this.cache.get<string>(otpKey);

      if (!storeData) {
        this.logger.debug(`[REDIS] OTP no encontrado o expirado para usuario: ${userId}`);
        return null;
      }

      const otpData = JSON.parse(storeData) as PasswordResetOtpData;

      // Validar email adicional
      if (otpData.email !== email) {
        this.logger.warn(`[REDIS] Email no coincide para usuario: ${userId}`);
        return null;
      }

      // Verificar intentos
      if (otpData.attempts >= otpData.maxAttempts) {
        this.logger.warn(`[REDIS] Máximo de intentos alcanzado para usuario: ${userId}`);
        await this.cache.del(otpKey);
        return null;
      }

      // Validar código
      if (otpData.code !== inputCode) {
        // Incrementar intentos
        otpData.attempts += 1;
        await this.cache.set(otpKey, JSON.stringify(otpData), this.OTP_TTL_SECONDS * 1000);

        this.logger.debug(
          `[REDIS] OTP inválido para usuario: ${userId} (Intento: ${otpData.attempts}/${otpData.maxAttempts})`,
        );
        return null;
      }

      // OTP válido → Activar resetToken
      const tokenData: ResetTokenData = {
        userId,
        email,
        used: false,
        createdAt: Date.now(),
      };

      const tokenKey = this.getTokenKey(otpData.resetToken);

      await this.cache.set(tokenKey, JSON.stringify(tokenData), this.TOKEN_TTL_SECONDS * 1000);

      // Eliminar OTP (ya fue usado)
      await this.cache.del(otpKey);

      this.logger.log(`[REDIS] OTP verificado y resetToken activado para usuario: ${userId}`);

      return otpData.resetToken;
    } catch (error) {
      this.logger.error(
        `Error al verificar OTP paara usuario: ${userId}`,
        (error as Error).message,
      );
      return null;
    }
  }

  /**
   * Valida un resetToken y lo marca como usado
   *
   * @param resetToken - Token a validar
   * @returns - Datos del token si es valido, null si no
   */
  async validateAndConsumeResetToken(resetToken: string): Promise<ResetTokenData | null> {
    const tokenKey = this.getTokenKey(resetToken);

    try {
      const storeData = await this.cache.get<string>(tokenKey);

      if (!storeData) {
        this.logger.debug(`[REDIS] ResetToken no encontrado o expirado: ${resetToken}`);
        return null;
      }

      const tokenData = JSON.parse(storeData) as ResetTokenData;

      // Verificar si ya fue usado
      if (tokenData.used) {
        this.logger.warn(`[REDIS] Intento de reusar resetToken: ${resetToken}`);
        return null;
      }

      // Marcar como usado y actualizar
      tokenData.used = true;
      tokenData.usedAt = Date.now();

      // Guardar estado actualizado (ya no se podrá reusar)
      await this.cache.set(tokenKey, JSON.stringify(tokenData), this.TOKEN_TTL_SECONDS * 1000);

      this.logger.log(`[REDIS] ResetToken validado y marcado como usado: ${resetToken}`);

      return tokenData;
    } catch (error) {
      this.logger.error(`Error al validar resetToken: ${resetToken}`, (error as Error).message);
      return null;
    }
  }

  /**
   * Revoca un resetToken (lo elimina de Redis)
   *
   * @param resetToken - Token a revocar
   */
  async revokeResetToken(resetToken: string): Promise<void> {
    const tokenKey = this.getTokenKey(resetToken);

    try {
      await this.cache.del(tokenKey);
      this.logger.debug(`[REDIS] ResetToken revocado: ${resetToken}`);
    } catch (error) {
      this.logger.error(`Error al revocar resetToken: ${resetToken}`, (error as Error).message);
    }
  }

  /**
   * Cancela una solicitud de reset eliminando el código OTP
   *
   * @param userId - ID del usuario
   */
  async cancelPasswordResetRequest(userId: string): Promise<void> {
    const otpKey = this.getOtpKey(userId);

    try {
      await this.cache.del(otpKey);
      this.logger.debug(`[REDIS] Solicitud de reset cancelada para usuario: ${userId}`);
    } catch (error) {
      this.logger.error(
        `Error al cancelar solicitud para usuario: ${userId}`,
        (error as Error).message,
      );
    }
  }

  /**
   * Genera clave de Redis para OTP
   */
  private getOtpKey(userId: string): string {
    return `${this.OTP_PREFIX}${userId}`;
  }

  /**
   * Genera clave de Redis para resetToken
   */
  private getTokenKey(resetToken: string): string {
    return `${this.TOKEN_PREFIX}${resetToken}`;
  }

  /**
   * Obtiene tiempo de expiración del token en segundos
   */
  getTokenExpirationSeconds(): number {
    return this.TOKEN_TTL_SECONDS;
  }
}
