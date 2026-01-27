/**
 * JwksController
 *
 * Controlador para endpoint público de JWKS
 *
 * RUTA ESTÁNDAR: /.well-known/jwks.json
 *
 * ESTÁNDARES:
 * - RFC 8414: OAuth 2.0 Authorization Server Metadata
 * - OpenID Connect Discovery
 * - Usado por Auth0, Google, Microsoft, Okta, etc.
 *
 * PROPÓSITO: Proveer clave pública para que otros
 * microservicios validen JWT sin necesidad de compartir
 * secretos.
 *
 * ACCESO:
 * - Endpoint PÚBLICO (sin autenticación)
 * - Cualquier servicio puede consultarlo
 * - Se recomienda cachear respuesta (1 hora)
 */
import { Controller, Get, Header } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwksService } from '../services/jwks.service';
import { JsonWebKeySet } from '../interfaces/jwks.interface';

@ApiTags('JWKS')
@Controller('.well-known')
export class JwksController {
  constructor(private readonly jwksService: JwksService) {}

  /**
   * Endpoint público de JWKS
   *
   * RUTA: GET /.well-known/jwks.json
   *
   * CACHÉ RECOMENDADO (lado cliente):
   * - Cache-Control: public, max-age=3600 (1 hora)
   * - Los servicios deben cachear la respuesta
   * - Solo revalidar si cambia (rotación de claves)
   *
   * @returns - JWKS con claves públicas activas
   */
  @Get('jwks.json')
  @Header('Cache-Control', 'public, max-age=3600') // Cacheable por 1 hora
  @ApiOperation({
    summary: 'Obtener JSON Web Key Set (JWKS)',
    description:
      'Retorna las claves públicas para validar tokens JWT emitidos por este servicio. Este endpoint es público y debe ser consumido por otros microservicios',
  })
  @ApiResponse({
    status: 200,
    description: 'JWKS con claves públicas activas',
    schema: {
      example: {
        keys: [
          {
            kty: 'RSA',
            use: 'sig',
            kid: '2025-11-01-primary',
            alg: 'RS256',
            n: 'XGOr_H1qjV5z...',
            e: 'AQAB',
          },
        ],
      },
    },
  })
  getJwks(): JsonWebKeySet {
    return this.jwksService.getJwks();
  }
}
