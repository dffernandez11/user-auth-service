/**
 * RedisCacheModule
 *
 * Este módulo configura Redis como caché distribuida para toda la aplicación.
 * Al usar @Global(), no es necesario importarlo en cada módulo que lo use.
 *
 * PROPÓSITO:
 * - Códigos 2FA temporales (TTL: 5 minutos)
 * - Tokens JWT válidos (Whitelist con TTL automático)
 * - Sesiones de usuario
 * - Códigos de reseteo de contraseña
 *
 * USO:
 * 1. Inyectar Cache directamente:
 *    @Inject(REDIS_CACHE_MANAGER) private cache: Cache
 *
 * 2. Inyectar RedisCacheService (recomendado):
 *    constructor(private readonly cacheService: RedisCacheService) {}
 */

import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { RedisCacheProvider } from './provider/redis-cache.provider';
import { RedisCacheService } from './redis-cache.service';

@Global()
@Module({
  imports: [ConfigModule],
  providers: [RedisCacheProvider, RedisCacheService],
  exports: [RedisCacheService],
})
export class RedisCacheModule {}
