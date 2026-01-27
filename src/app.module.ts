/**
 * AppModule
 *
 * Módulo principal de la aplicación.
 *
 * Configura:
 * - Variables de entorno y validación
 * - Rate limiting global
 * - Conexión a PostgreSQL
 * - Redis para caché
 * - Módulos de negocio (Auth, User, Workers)
 */
import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';

import { validationSchema } from './config/validation';
import { databaseConfig } from './config/database.config';
import { throttlerConfig } from './config/throttler.config';

import { AuthModule } from './auth/auth.module';
import { UserModule } from './user/user.module';
import { RedisCacheModule } from './redis/redis-cache.module';

/**
 * AppModule
 *
 * Orquesta todos los módulos y configuraciones globales
 * del servicio de autenticación y gestión de usuarios.
 */
@Module({
  imports: [
    // Configuración global
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema,
    }),

    // Rate Limiting
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: throttlerConfig,
    }),

    // PostgreSQL
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: databaseConfig,
    }),

    // Módulo de Redis
    RedisCacheModule,
    // Módulo de Usuarios
    UserModule,
    // Módulo de Autenticación
    AuthModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
