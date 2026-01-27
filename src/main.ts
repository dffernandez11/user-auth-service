/**
 * main.ts
 *
 * Punto de entrada de la aplicación User Auth Service.
 * Configura seguridad (Helmet), validación global, CORS y documentación Swagger.
 */
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import helmet from 'helmet';

/**
 * Inicializa y configura la aplicación NestJS
 *
 * Configura:
 * - Seguridad con Helmet (CSP, HSTS, XSS protection)
 * - Validación global de DTOs
 * - CORS con orígenes permitidos
 * - Documentación Swagger (solo en desarrollo)
 */
async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const logger = new Logger('Bootstrap');

  const configService = app.get(ConfigService);
  const port = configService.get<number>('PORT', 3000);
  const nodeEnv = configService.get<string>('NODE_ENV');
  const globalPrefix = configService.get<string>('API_PREFIX', 'api/v1');

  // Seguridad con Helmet
  app.use(
    helmet({
      contentSecurityPolicy:
        nodeEnv === 'production'
          ? {
              useDefaults: true,
              directives: {
                defaultSrc: ["''self"],
                scriptSrc: ["'self'", "'unsafe-inline'"],
                styleSrc: ["'self'", "'unsafe-inline'"],
                imgSrc: ["'self'", 'data:', 'https:'],
                connectSrc: ["'self'"],
              },
            }
          : false, // Deshabilitar CSP en desarrollo
      referrerPolicy: { policy: 'no-referrer' },
      crossOriginEmbedderPolicy: false, // Evita conflictos con dependencias externas
      frameguard: { action: 'deny' }, // Protege contra clickjacking
      xssFilter: true, // Mitigación XSS (Legacy, algunos navegadores)
      noSniff: true, // Evita ataques de MIME-sniffing
      hsts:
        nodeEnv === 'production'
          ? { maxAge: 31536000, includeSubDomains: true, preload: true }
          : false, // Solo habilitar en producción
    }),
  );

  // Validaciones globales para los DTOs
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // Elimina propiedades no definidas en los DTO
      transform: true, // Convierte automáticamente payloads a objetos DTO
      transformOptions: {
        enableImplicitConversion: true, // Convierte tipos automáticamente
      },
      forbidNonWhitelisted: true, // Lanza error si recibe propiedades no permitidas
    }),
  );

  // CORS con heades necesarios
  app.enableCors({
    origin: (configService.get<string>('ALLOWED_ORIGINS') ?? '*').split(','),
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
    allowedHeaders: ['Content-Type', 'Authorization', 'x-api-key'],
  });

  // Usar prefijo desde configuración
  app.setGlobalPrefix(globalPrefix);

  // Swagger
  if (nodeEnv !== 'production') {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('User Auth Service')
      .setDescription('API para la gestión de usuarios y autenticación')
      .setVersion('1.0.0')
      .addBearerAuth()
      .build();

    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup(`${globalPrefix}/docs`, app, document);

    logger.log(`[Swagger] [Acceso Local]: http://localhost:${port}/${globalPrefix}/docs`);
  }

  // Levantar servidor
  await app.listen(port);

  logger.log(`[App] Iniciada correctamente en modo: ${nodeEnv}`);
  logger.log(`[Acceso en Red] http://localhost:${port}/${globalPrefix}`);
}
bootstrap();
