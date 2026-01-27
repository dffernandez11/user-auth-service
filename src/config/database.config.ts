import { ConfigService } from '@nestjs/config';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';

/**
 * Factoría para la configuración de TypeORM.
 * Centraliza la conexión a PostgreSQL usando variable de entorno
 * validadas previamente en `validationSchema`.
 */
export const databaseConfig = (configService: ConfigService): TypeOrmModuleOptions => ({
  type: 'postgres',
  host: configService.get<string>('DB_HOST'),
  port: configService.get<number>('DB_PORT', 5432),
  username: configService.get<string>('DB_USER'),
  password: configService.get<string>('DB_PASSWORD'),
  database: configService.get<string>('DB_NAME'),
  entities: [__dirname + '/../**/*.entity{.ts,.js}'],
  synchronize: false,
  ssl:
    configService.get<string>('DB_SSL') === 'true'
      ? {
          rejectUnauthorized: false,
        }
      : false,
  logging: configService.get<string>('NODE_ENV') === 'development',
  migrations: [__dirname + '/../../dist/migrations/*.js'],
  migrationsRun: true,
  retryAttempts: 3,
  retryDelay: 3000,
});
