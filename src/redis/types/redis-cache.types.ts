/**
 * Redis Cache Types
 *
 * Tipos y constantes compartidas para el módulo de Redis Cache.
 */

/**
 * Token de inyección para Redis Cache Manager
 *
 * Usar este token en servicios para inyectar el cache manager:
 * @Inject(REDIS_CACHE_MANAGER) private cacheManager: Cache
 */
export const REDIS_CACHE_MANAGER = 'REDIS_CACHE_MANAGER';

/**
 * Opciones para operaciones de cache
 */
export interface CacheSetOptions {
  ttl?: number; // ms
}
