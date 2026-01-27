/**
 * Constantes de eventos de RabbitMQ
 *
 * PROPÓSITO:
 * Centralizar routingKey para evitar types y facilitar mantenimiento.
 *
 * CONVENCIÓN DE NAMING:
 * {dominio}.{entidad}.{acción}
 */

/**
 * Routing keys para eventos de email
 *
 * IMPORTANTE:
 * Estos routingKey deben coincidir con los que Email-Service
 * usa para bindear sus queues al exchange.
 *
 * COORDINACIÓN ENTRE SERVICIOS:
 * Si cambia un routingKey aquí, también debe cambiarse en Email-Service.
 */
export const EMAIL_ROUTING_KEYS = {
  /**
   * Evento: Usuario creado
   *
   * Trigger: Cuando se crea un nuevo usuario
   * Consumer: Email-Service
   * Acción: Enviar email de bienvenida con credenciales temporales
   * Payload: { fullName, email, username, password }
   */
  USER_CREATED: 'email.user.created',

  /**
   * Evento: Reset de contraseña solicitado
   *
   * Trigger: Usuario solicita restablecer contraseña
   * Consumer: Email-Service
   * Acción: Enviar token de reset
   * Payload: { email, resetToken }
   */
  PASSWORD_RESET: 'email.password.reset',

  /**
   * Evento: Confirmación de cambio de contraseña
   *
   * Trigger: Después de que el usuario cambia su contraseña exitosamente
   * Consumer: Email-Service
   * Acción: Enviar correo de notificación de cambio de contraseña
   * Payload: { email, timestamp }
   */
  PASSWORD_CHANGED: 'email.password.changed',

  /**
   * Evento: Código OTP para restablecimiento de contraseña
   *
   * Trigger: Usuario solicita restablecer contraseña
   * Consumer: Email-Service
   * Acción: Enviar código OTP de 6 dígitos
   * Payload: { email, code }
   */
  PASSWORD_RESET_OTP: 'email.password.reset.otp',

  /**
   * Evento: Código de verificación generado (2FA)
   *
   * Trigger: Después de login exitoso con credenciales
   * Consumer: Email-Service
   * Acción: Enviar código de 6 dígitos
   * Payload: { email, code }
   */
  TWO_FA_CODE: 'email.2fa.code',
} as const;

/**
 * Opciones de publicación
 */
export const PUBLISH_OPTIONS = {
  persistent: true,
  mandatory: true,
} as const;

/**
 * Tipo helper para routingKey
 * Garantiza type-safety al usar routingKey
 */
export type EmailRoutingKey = (typeof EMAIL_ROUTING_KEYS)[keyof typeof EMAIL_ROUTING_KEYS];
