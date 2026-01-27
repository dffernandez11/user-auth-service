/**
 * Respuesta de autenticación después de verificación 2FA
 *
 * Estructura:
 * - accessToken: Token de corta duración para request (1h)
 * - refreshToken: Token de larga duración para renovación (7d)
 * - expiresIn: Segundos hasta que expire el accessToken
 * - tokenType: Tipo de token (siempre "Bearer" para JWT)
 */
export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  tokenType: string;
}
