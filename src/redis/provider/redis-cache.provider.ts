/**
 * Redis Cache Provider
 *
 * Este provider configura el cache manager para Redis, proporcionando
 * una instancia de cache manager que puede ser inyectada en servicios
 * para gestionar tokens y caché de manera centralizada.
 *
 * PROPÓSITO:
 * - Inicializar cache-manager con store de Redis
 * - Proporcionar instancia de cache-manager inyectable en toda la aplicación
 *
 * USO:
 * Inyectar en servicios usando:
 * @Inject(REDIS_CACHE_MANAGER) private cacheManager: Cache
 */

import { Logger, Provider } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cache, createCache } from 'cache-manager';
import Keyv from 'keyv';
// eslint-disable-next-line @typescript-eslint/no-require-imports
import KeyvRedis = require('@keyv/redis');
import { REDIS_CACHE_MANAGER } from '../types/redis-cache.types';

/**
 * Proveedor de Redis Cache Manager
 *
 * Factory asíncrono que:
 * 1. Lee configuración de Redis desde variables de entorno
 * 2. Construye URI de conexión a Redis
 * 3. Crea store de KeyvRedis con la URI
 * 4. Crea instancia de Keyv con el store
 * 5. Inicializa cache-manager con Keyv
 * 6. Retorna instancia de Cache
 */
export const RedisCacheProvider: Provider = {
  provide: REDIS_CACHE_MANAGER,
  useFactory: async (configService: ConfigService): Promise<Cache> => {
    await Promise.resolve();
    const logger = new Logger('RedisCacheProvider');
    try {
      // Leer configuración de Redis
      const host = configService.getOrThrow<string>('REDIS_HOST');
      const port = configService.get<number>('REDIS_PORT', 6379);
      const username = configService.getOrThrow<string>('REDIS_USERNAME');
      const password = configService.getOrThrow<string>('REDIS_PASSWORD');
      const database = configService.get<number>('REDIS_DB', 0);

      logger.log('Inicializando conexión a Redis...');
      logger.debug(`Host: ${host}:${port}, DB: ${database}`);

      // Construir URI de conexión para KeyvRedis
      // Formato: redis://[username]:password@host:port/database
      const credentials = username ? `${username}:${password}` : `:${password}`;
      const redisUri = `redis://${credentials}@${host}:${port}/${database}`;

      // Crear store de KeyvRedis con URI
      const keyvRedisStore = new KeyvRedis(redisUri);

      // Crear instancia de Keyv con el store de Redis
      const keyv = new Keyv({ store: keyvRedisStore, namespace: '' });

      // Crear cache-manager con Keyv
      const cache = createCache({
        stores: [keyv],
      });

      logger.log('Cliente Redis conectado exitosamente vía Keyv');
      logger.log('Cache Manager inicializado con Redis store');

      return cache;
    } catch (error) {
      logger.error(
        'Error crítico al inicializar Redis Cache Manager:',
        error instanceof Error ? error.message : String(error),
      );
      throw error;
    }
  },
  inject: [ConfigService],
};
