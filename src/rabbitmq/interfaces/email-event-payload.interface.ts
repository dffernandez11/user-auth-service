/**
 * Estructura base del Evento
 */
export interface EventPayload {
  /** Identificador único del evento (UUID) */
  readonly eventId: string;

  /** Fecha y hora de emisión del evento (formato ISO 8601) */
  readonly timestamp: string;

  /** Identificador del servicio que publicó el evento */
  readonly source: string;
}

/**
 * Evento: Nuevo Usuario Creado
 *
 * FLUJO:
 * 1. SuperUsuario crea usuario en User-Auth-Service
 * 2. Se genera contraseña temporal
 * 3. Se publica este evento
 * 4. Email-Service consume y envía email de bienvenida
 */
export interface UserCreatedEvent extends EventPayload {
  /** Nombre completo del usuario */
  readonly fullName: string;

  /** Email del usuario (destinatario) */
  readonly email: string;

  /** Username para login */
  readonly username: string;

  /** Contraseña temporal generada */
  readonly password: string;
}

/**
 * Evento: Código de Verificación Generado (2FA)
 *
 * FLUJO:
 * 1. Usuario hace login con credenciales correctas
 * 2. Se genera código 2FA de 6 dígitos
 * 3. Se publica este evento
 * 4. Email-Service consume y envía email con código
 */
export interface TwoFACodeEvent extends EventPayload {
  /** Email de usuario (detinatario) */
  readonly email: string;

  /** Código de verificación generado (2FA) */
  readonly code: string;
}

/**
 * Evento: Solicitud de Restablecimiento de Contraseña
 *
 * FLUJO:
 * 1. Usuario solicita restablecer contraseña
 * 2. Se genera token temporal
 * 3. Se publica este evento
 * 4. Email-Service consume y envía email con link que contiene el resetToken
 */
export interface PasswordResetEvent extends EventPayload {
  /** Email del usuario (detinatario) */
  readonly email: string;

  /** Token temporal para validar cambio de contraseña */
  readonly resetToken: string;
}

/**
 * Evento: Código OTP para Restablecimiento de Contraseña
 *
 * FLUJO:
 * 1. Usuario solicita restablecer contraseña
 * 2. Se genera código OTP de 6 dígitos
 * 3. Se publica este evento
 * 4. Email-Service consume y envía email con código OTP visible
 * 5. Usuario verifica OTP → Obtiene resetToken
 */
export interface PasswordResetOtpEvent extends EventPayload {
  /** Email del usuario (destinatario) */
  readonly email: string;

  /** Código OTP de 6 dígitos */
  readonly code: string;
}

/**
 * Evento: Confirmación de Cambio de Contraseña
 *
 * FLUJO:
 * 1. Usuario cmabia su contraseña exitosamente
 * 2. Se publica este evento
 * 3. Email-Service consume y envía correo de notificación
 */
export interface PasswordChangedEvent extends EventPayload {
  /** Email del usuario (destinatario) */
  readonly email: string;

  /** Timestamp del cambio */
  readonly changedAt: string;

  /** IP desde donde se realizó el cambio (opcional) */
  readonly ipAddress?: string;

  /** Dispositivo/User-Agent (opcional) */
  readonly device?: string;
}

export type TypeEvent =
  | UserCreatedEvent
  | TwoFACodeEvent
  | PasswordResetEvent
  | PasswordResetOtpEvent
  | PasswordChangedEvent;
