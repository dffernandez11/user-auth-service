/**
 * RequestUser
 *
 * Interfaz que define la estructura del objeto user adjuntado a request
 * por el JwtStrategy después de validar el token.
 */
export interface RequestUser {
  /** ID del usuario (claim estándar JWT 'sub') */
  sub: string;

  /** Nombre de usuario */
  username: string;

  /** Rol del usuario */
  role: string;

  /** ID único del token (para identificar sesión) */
  jti: string;

  /** Timestamp de expiración del token */
  exp: number;
}
