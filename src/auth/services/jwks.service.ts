/**
 * JwksService
 *
 * Servicio para gestión de JWKS (Json Web Key Set)
 *
 * RESPONSABILIDADES:
 * - Generar JWKS desde clave pública RSA
 * - Exponer clave pública en formato estándar
 * - Extraer componente RSA (n, e) de la clave
 * - Cachear JWKS en memoria (no cambia frecuentemente)
 *
 * FORMATO JWKS: Estándar RFC-7517
 * SEGURIDAD:
 * - Solo expone clave PÚBLICA (nunca la privada)
 * - Clave pública se puede compartir libremente
 * - Imposible derivar clave privada desde la pública
 */
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JsonWebKey, JsonWebKeySet } from '../interfaces/jwks.interface';
import { createPublicKey } from 'crypto';

/**
 * Servicio JWKS
 *
 * Gestiona la generación y caché del JSON Web Key Set
 * para validación de tokens JWT por otros servicios.
 */
@Injectable()
export class JwksService {
  private readonly logger = new Logger(JwksService.name);
  private cacheJwks: JsonWebKeySet | null = null;

  constructor(private readonly configService: ConfigService) {}

  /**
   * Obtiene el JWKS (cache en memoria)
   *
   * CACHÉ:
   * - Se gener una vez al iniciar
   * - Se mantiene en memoria (no cambia)
   * - Si se rota clave, reiniciar servicio
   *
   * ALTERNATIVA:
   * - Recargar JWKS periódicamente desde archivo/BD
   * - Detectar cambios en .env
   * - Endpoint para forzar recarga
   *
   * @returns - JWKS con clave pública
   */
  getJwks(): JsonWebKeySet {
    if (!this.cacheJwks) {
      this.cacheJwks = this.generateJwks();
      this.logger.log('JWKS generado y cacheado en memoria');
    }

    return this.cacheJwks;
  }

  /**
   * Genera JWKS desde la clave pública RSA
   *
   * PROCESO:
   * 1. Obtener clave pública desde configuración
   * 2. Parsear clave crypto.createPublicKey()
   * 3. Exportar en formato JWK
   * 4. Extraer componentes n (modulus) y e (exponent)
   * 5. Construir oibjeto JWKS estándar
   *
   * @returns - JWKS con una clave pública
   */
  private generateJwks(): JsonWebKeySet {
    try {
      // Obtener clave pública desde configuración
      const publicKeyPem = this.configService.getOrThrow<string>('JWT_PUBLIC_KEY');
      const keyId = this.configService.get<string>('JWT_KEY_ID', '2025-11-01-primary');

      // Crera objeto PublicKey desde PEM
      const publicKey = createPublicKey({
        key: publicKeyPem,
        format: 'pem',
      });

      // Exportar clave en formato JWK
      const jwk = publicKey.export({ format: 'jwk' });

      // Validar que sea RSA
      if (jwk.kty !== 'RSA') {
        throw new Error('La clave debe ser de tipo RSA');
      }

      // Validar que tenga componentes necesarios
      if (!jwk.n || !jwk.e) {
        throw new Error('La clave RSA debe tener componentes n y e');
      }

      // Construir JWK estándar
      const jsonWebKey: JsonWebKey = {
        kty: 'RSA',
        use: 'sig',
        kid: keyId,
        alg: 'RS256',
        n: jwk.n,
        e: jwk.e,
      };

      // Construir JWKS
      const jwks: JsonWebKeySet = {
        keys: [jsonWebKey],
      };

      return jwks;
    } catch (error) {
      this.logger.error('Error al generar JWKS', (error as Error).message);
      throw new Error(
        'No se pudo generar JWKS. Verifica que JWT_PUBLIC_KEY esté configurada correctamente',
      );
    }
  }

  /**
   * Invalida el caché de JWKS
   *
   * USO: Llamar este método cuando se rote la clave pública
   * para forzar regeneración del JWKS.
   */
  invalidateCache(): void {
    this.cacheJwks = null;
    this.logger.log('Caché de JWKS invalidado');
  }
}
