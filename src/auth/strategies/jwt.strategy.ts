/**
 * JwtStrategy
 *
 * Estrategia JWT de Passport con RSA.
 * Verifica con secretOrKeyProvider (RSA asimétrico)
 *
 * PROCESO DE VALIDACIÓN:
 * 1. Passport extrae token del header 'Authorization'
 * 2. Passport verifica firma del token con clave pública RSA
 * 3. Passport valida exp, iss, aud automáticamente
 * 4. Llama validate() con payload decodificado
 * 5. validate() consulta whitelist en Redis
 * 6. Si todo OK, retorna datos para reques.user
 *
 * SEGURIDAD:
 * - Clave pública no permite generar tokens
 * - Solo valida tokens firmados con clave privada
 * - Whitelist previene uso de tokens revocados
 */
import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';

import { JwtPayload } from '../interfaces/jwt-payload.interface';
import { TokenService } from '../services/token.service';

/**
 * Estrategia de autenticación JWT
 *
 * Implementa la validación de tokens JWT usando RSA256 y whitelist en Redis.
 * Extiende PassportStrategy para integración con NestJS Guards.
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  private readonly logger = new Logger(JwtStrategy.name);

  constructor(
    configService: ConfigService,
    private readonly tokenService: TokenService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKeyProvider: (_requet, _rawJwtToken, done) => {
        try {
          const publicKey = configService.getOrThrow<string>('JWT_PUBLIC_KEY');
          done(null, publicKey);
        } catch (error) {
          done(error, undefined);
        }
      },
      algorithms: ['RS256'], // Solo aceptar RS256
      issuer: configService.get<string>('JWT_ISSUER', 'user-auth-service'),
      audience: configService.get<string>('JWT_AUDIENCE', 'internal-services'),
    });
  }

  /**
   * Valida el contenido del JWT después de verificar firma.
   *
   * FLUJO:
   * 1. Passport ya verificó la firma con clave pública
   * 2. Passport ya validó 'exp', 'iss', 'aud'
   * 3. Ahora valida whitelist en Redis
   * 4. Si está en whitelist → usuario autenticado
   * 5. Si NO está en whitelist → token revocado/inválido
   *
   * @param payload - Payload del JWT ya verificado
   * @returns - Datos del usuario para request.user
   */
  async validate(payload: JwtPayload): Promise<{
    sub: string;
    username: string;
    role: string;
    jti: string;
    exp: number;
  }> {
    // Validación Crítica: Consultar whitelist en Redis
    const isValid = await this.tokenService.isAccessTokenValid(payload.jti);

    if (!isValid) {
      this.logger.warn(`Token no válido (no está en whitelist): ${payload.jti}`);
      throw new UnauthorizedException('Token inválido o expirado');
    }
    // Log solo en desarrollo para no revelar información sensible
    //this.logger.debug(`Token validado para usuario: ${payload.sub}`);

    // Retornar datos del usuario que se adjuntarán a request.user
    return {
      sub: payload.sub,
      username: payload.username,
      role: payload.role || '',
      jti: payload.jti,
      exp: payload.exp,
    };
  }
}
