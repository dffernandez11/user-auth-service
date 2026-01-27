/**
 * SessionInfo
 *
 * Información de una sesión de un usuario.
 * Redis:
 * - Key: session:{jti}
 * - Value: JSON de SessionInfo
 * - TTL: Igual que el accessToken (3600s)
 */
export interface SessionInfo {
  /** jti del accessToken */
  sessionId: string;

  /** UUID del usuario */
  userId: string;

  /** EJ: "Chrome on Windows" */
  deviceInfo: string;

  /** IP del cliente */
  ipAddress: string;

  /** User-Agent completo */
  userAgent: string;

  /** Fecha de creación de la sesión */
  createdAt: Date;

  /** Fecha de la última actividad */
  lastActivity: Date;

  /** Fecha de expiración */
  expiresAt: Date;

  /** Estado de la sesión */
  isActive: boolean;
}

/**
 * SessionMetadata
 *
 * Metadatos de sesión al momento de su creación
 */
export interface SessionMetadata {
  deviceInfo: string;
  ipAddress: string;
  userAgent: string;
}
