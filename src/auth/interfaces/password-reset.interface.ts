/**
 * Interfaces para gestión de restablecimiento de contraseña en Redis
 */

/**
 * Datos del OTP almacenados en Redis
 * Clave: "code:otp:{userId}"
 */
export interface PasswordResetOtpData {
  /** Código OTP de 6 dígitos */
  code: string;

  /** Token único generado al crear el OTP (vinculado) */
  resetToken: string;

  /** Email del usuario (para validación adicional) */
  email: string;

  /** Número de intentos de verificación  */
  attempts: number;

  /** Máximo de intentos permitidos */
  maxAttempts: number;

  /** Timestamp de creación */
  createdAt: number;

  /** ID del usuario */
  userId: string;
}

/**
 * Datos del resetToken almacenados en Redis
 * Clave: "token:reset:{resetToken}"
 *
 * IMPORTANTE: Solo se crea después de verificar el OTP exitosamente
 */
export interface ResetTokenData {
  /** ID del usuario */
  userId: string;

  /** Email del usuario */
  email: string;

  /** Indica si el token ya fue usado */
  used: boolean;

  /** Timestamp de creación */
  createdAt: number;

  /** Timestamp de uso (si aplica) */
  usedAt?: number;
}

/**
 * Respuesta al verifica OTP exitosamente
 */
export interface VerifyOtpResetResponse {
  /** Token único para restablecer la contraseña */
  resetToken: string;

  /** Timepo de expiración en segundos */
  expiresIn: number;

  /** Mensaje descriptivo */
  message: string;
}
