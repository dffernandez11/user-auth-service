/**
 * RedisCacheService
 *
 * Servicio wrapper para operaciones de caché con Redis.
 *
 * PROPÓSITO:
 * - Proporcionar una interfaz simplificada para operaciones de caché
 * - Encapsular la lógica de cache-manager
 * - Facilitar testing y mocking
 *
 * USO:
 * Inyectar este servicio en lugar de inyectar Cache directamente:
 * constructor(private readonly cacheService: RedisCacheService) {}
 */

import { Inject, Injectable } from '@nestjs/common';
import { Cache } from 'cache-manager';
import { REDIS_CACHE_MANAGER } from './types/redis-cache.types';

@Injectable()
export class RedisCacheService {
  constructor(@Inject(REDIS_CACHE_MANAGER) private readonly cache: Cache) {}

  /**
   * Obtiene un valor de la caché
   * @param key - Clave a buscar
   * @returns Valor almacenado o null si no existe
   */
  async get<T>(key: string): Promise<T | null> {
    return await this.cache.get<T>(key);
  }

  /**
   * Almacena un valor en la caché
   * @param key - Clave para almacenar
   * @param value - Valor a almacenar
   * @param ttl - Tiempo de vida en milisegundos (opcional)
   */
  async set<T>(key: string, value: T, ttl?: number): Promise<void> {
    await this.cache.set(key, value, ttl);
  }

  /**
   * Elimina una clave de la caché
   * @param key - Clave a eliminar
   */
  async del(key: string): Promise<void> {
    await this.cache.del(key);
  }

  /**
   * Obtiene múltiples valores de la caché
   * @param keys - Array de claves a buscar
   * @returns Array de valores (null para claves no encontradas)
   */
  async mget<T>(...keys: string[]): Promise<(T | null)[]> {
    const results = await Promise.all(keys.map((key) => this.cache.get<T>(key)));
    return results;
  }

  /**
   * Almacena múltiples valores en la caché
   * @param entries - Array de tuplas [clave, valor]
   * @param ttl - Tiempo de vida en milisegundos (opcional)
   */
  async mset(entries: [string, unknown][], ttl?: number): Promise<void> {
    await Promise.all(entries.map(([key, value]) => this.cache.set(key, value, ttl)));
  }

  /**
   * Elimina múltiples claves de la caché
   * @param keys - Array de claves a eliminar
   */
  async mdel(...keys: string[]): Promise<void> {
    await Promise.all(keys.map((key) => this.cache.del(key)));
  }

  /**
   * Wrapper para operaciones con caché automático
   * Si el valor existe en caché, lo retorna. Si no, ejecuta la función y almacena el resultado.
   * @param key - Clave de caché
   * @param fn - Función a ejecutar si no hay valor en caché
   * @param ttl - Tiempo de vida en milisegundos (opcional)
   */
  async wrap<T>(key: string, fn: () => Promise<T>, ttl?: number): Promise<T> {
    return await this.cache.wrap(key, fn, ttl);
  }
}
