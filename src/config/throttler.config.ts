import { ConfigService } from '@nestjs/config';
import { ThrottlerModuleOptions } from '@nestjs/throttler';

/**
 * Configuración centralizada de Rate Limiting (Throttler)
 *
 * RESPONSABILIDADES:
 * - Obtener parámetros desde variables de entorno
 * - Definir el límite de peticiones y la ventana de tiempo (TTL)
 * - Permitir una configuración flexible y escalable para entornos distintos
 */
export const throttlerConfig = (configService: ConfigService): ThrottlerModuleOptions => ({
  throttlers: [
    {
      ttl: configService.get<number>('RATE_LIMIT_TTL', 60), // Tiempo en segundos
      limit: configService.get<number>('RATE_LIMIT_MAX', 10), //Máximo de peticiones
    },
  ],
});
