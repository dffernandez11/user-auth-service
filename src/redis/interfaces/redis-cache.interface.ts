/**
 * Redis Cache Interfaces
 *
 * Interfaces y tipos para trabajar con el cache manager de Redis.
 */

/**
 * Interfaz extendida de Cache que expone los stores internos
 * Usado por workers que necesitan acceso directo al cliente de Redis
 */
export interface CacheWithStores {
  stores: Array<{
    client?: {
      ping: () => Promise<string>;
      info: (section: string) => Promise<string>;
      dbsize: () => Promise<number>;
      ttl: (key: string) => Promise<number>;
      scanStream: (options: { match: string; count: number }) => AsyncIterable<string[]>;
    };
  }>;
}

/**
 * Patrones de claves de Redis usados en la aplicación
 */
export interface RedisKeyPatterns {
  session: string;
  twoFactor: string;
  accessToken: string;
  refreshToken: string;
  userSessions: string;
  otpCode: string;
  resetToken: string;
}
