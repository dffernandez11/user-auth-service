/**
 * JwtPyload
 *
 * Interfaz que define la estructura del token JWT utilizado en el sistema.
 *
 * Incluye:
 *  - Claims estándar según RFC 7519.
 *  - Claims personalizados de autorización estática (rol, permisos)
 *
 * Nota:
 *  - NO incluye campos dinámicos
 *  - Para revocación se utiliza `jti` junto con Redis Whitelist.
 */
export interface JwtPayload {
  /** Identificador único del usuario (UUID, ObjectId, etc.) */
  sub: string;

  /** Identificador +unico del token, usado para revocación */
  jti: string;

  /** Fecha/hora de emisión (epoch) */
  iat: number;

  /** Fecha/hora de expiración (epoch) */
  exp: number;

  /** Emisor del token */
  iss: string;

  /** Destinatario del token */
  aud: string;

  // --- Claims personalizados ---
  /** Nombre de usuario */
  username: string;

  /** Rol principal del usuario (opcional) */
  role?: string;

  /** Lista de permisos (opcional) */
  permissions?: string[];
}
