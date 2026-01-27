export interface RefreshTokenPayload {
  sub: string; // userId
  jti: string; // Token ID único
  type: 'refresh'; // Identificador de tipo
  iat: number; // Issued at
  exp: number; // Expiration
}
