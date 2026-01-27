/**
 * Configuración de RabbitMQ para User-Auth-Service
 *
 * RESPONSABILIDADES:
 * - Declarar exchange principal
 * - Declarar queues donde publicará eventos
 * - Declarar bindings (routing keys → queues)
 * - Publicar eventos
 * - Reintentar publicación si falla
 *
 * IMPORTANTE:
 * User-Auth-Service declara las queues básicas de comunicación.
 * Email-Service declara las mismas + DLQ + retry queues.
 */
import { RabbitMQConfig } from '@golevelup/nestjs-rabbitmq';
import { ConfigService } from '@nestjs/config';

export const rabbitMQConfig = (configService: ConfigService): RabbitMQConfig => ({
  uri: configService.getOrThrow<string>('RABBITMQ_URI'), // URI de conexión a RabbitMQ
  /** Configuración del exchange principal */
  exchanges: [
    {
      name: configService.getOrThrow<string>('RABBITMQ_EXCHANGE'),
      type: 'topic', // Permite routing basado en patterns
      createExchangeIfNotExists: true,
      options: {
        durable: true, // Sobrevie a reinicios de RabbitMQ
        autoDelete: false, // No se elimina cuando hay bindings
        arguments: {
          /** Tiempo en el que se descartan mensajes */
          'x-message-ttl': 1800000, // 30 minutos (en ms)
        },
      },
    },
  ],
  /** Configuración de las queues (colas) */
  queues: [
    {
      name: 'email.user.created',
      exchange: configService.getOrThrow<string>('RABBITMQ_EXCHANGE'),
      routingKey: 'email.user.created',
      options: {
        durable: true,
        autoDelete: false,
      },
    },
    {
      name: 'email.2fa.code',
      exchange: configService.getOrThrow<string>('RABBITMQ_EXCHANGE'),
      routingKey: 'email.2fa.code',
      options: {
        durable: true,
        autoDelete: false,
        arguments: {
          // Alta prioridad para códigos de seguridad
          'x-max-priority': 10,
        },
      },
    },
    {
      name: 'email.password.reset.otp',
      exchange: configService.getOrThrow<string>('RABBITMQ_EXCHANGE'),
      routingKey: 'email.password.reset.otp',
      options: {
        durable: true,
        autoDelete: false,
        arguments: {
          // Alta prioridad para códigos de seguridad
          'x-max-priority': 10,
        },
      },
    },
    {
      name: 'email.password.reset',
      exchange: configService.getOrThrow<string>('RABBITMQ_EXCHANGE'),
      routingKey: 'email.password.reset',
      options: {
        durable: true,
        autoDelete: false,
      },
    },
    {
      name: 'email.password.changed',
      exchange: configService.getOrThrow<string>('RABBITMQ_EXCHANGE'),
      routingKey: 'email.password.changed',
      options: {
        durable: true,
        autoDelete: false,
      },
    },
  ],
  /** Opciones de inicialización de conexión */
  connectionInitOptions: {
    wait: true, // Espera conexión antes de publicar
    timeout: 10000, // 10 segundo de timeout
    reject: true, // Rechazar si no se puede conectar
  },
  prefetchCount: 10,
  /** Opciones de gestión de conexión */
  connectionManagerOptions: {
    heartbeatIntervalInSeconds: 15,
    reconnectTimeInSeconds: 30,
  },
});
