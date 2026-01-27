/**
 * TokenService
 *
 * Servicio de gestión de tokens JWT.
 *
 * Responsabilidades:
 * - generar pares de token (access + refresh)
 * - Registrar tokens válidos en Redis (Whitelist)
 * - Validar refresh tokens
 * - Renovar tokens (rotación automática)
 * - Renovar tokens (eliminar de whitelist)
 */

import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'crypto';

import { JwtPayload } from '../interfaces/jwt-payload.interface';
import { RefreshTokenPayload } from '../interfaces/refresh-token-payload.interface';
import { RedisCacheService } from '../../redis/redis-cache.service';

interface dataUser {
  userId: string;
  username: string;
  role: string;
}

interface dataAccessTokenSchema extends dataUser {
  exp: number;
}

@Injectable()
export class TokenService {
  private readonly logger = new Logger(TokenService.name);
  private readonly ACCESS_TOKEN_PREFIX = 'token:access:';
  private readonly REFRESH_TOKEN_PREFIX = 'token:refresh:';
  private readonly privateKey: string;
  private readonly keyId: string;

  constructor(
    private readonly cache: RedisCacheService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {
    this.privateKey = this.configService.getOrThrow<string>('JWT_PRIVATE_KEY');
    this.keyId = this.configService.getOrThrow<string>('JWT_KEY_ID');

    this.logger.log('TokenService inicializando con firma RSA (RS256)');
  }

  /** */
  async generateTokenPair(user: dataUser): Promise<{
    accessToken: string;
    refreshToken: string;
    expiresIn: number;
    jti: string;
  }> {
    const now = Math.floor(Date.now() / 1000);

    // Obtener configuraciones de expiración
    const accessExpiration = this.configService.getOrThrow<string>('JWT_EXPIRATION');
    const refreshExpiration = this.configService.getOrThrow<string>('JWT_REFRESH_EXPIRATION');

    const accessExpiresInSeconds = this.parseExpiration(accessExpiration);
    const refreshExpiresInSeconds = this.parseExpiration(refreshExpiration);

    // Generar Access Token
    const accessJti = randomUUID();
    const accessPayload: JwtPayload = {
      sub: user.userId,
      jti: accessJti,
      iat: now,
      exp: now + accessExpiresInSeconds,
      iss: this.configService.getOrThrow<string>('JWT_ISSUER'),
      aud: this.configService.getOrThrow<string>('JWT_AUDIENCE'),
      username: user.username,
      role: user.role,
    };

    // Firmar AccessToken con RSA (RS256) usando clave privada
    const accessToken = this.jwtService.sign(accessPayload, {
      privateKey: this.privateKey,
      algorithm: 'RS256',
      keyid: this.keyId, // Se incluye en el header del JWT
    });

    // Generar Refresh Token
    const refreshJti = randomUUID();
    const refreshPayload: RefreshTokenPayload = {
      sub: user.userId,
      jti: refreshJti,
      type: 'refresh',
      iat: now,
      exp: now + refreshExpiresInSeconds,
    };

    // Firmar RefreshToken con RS256
    const refreshToken = this.jwtService.sign(refreshPayload, {
      privateKey: this.privateKey,
      algorithm: 'RS256',
      keyid: this.keyId,
    });

    // Registrar Access Token en Redis
    await this.registerAccessToken(
      accessJti,
      {
        userId: user.userId,
        username: user.username,
        role: user.role,
        exp: now + accessExpiresInSeconds,
      },
      accessExpiresInSeconds,
    );

    // Registrar Refresh Token en Redis
    await this.registerRefreshToken(
      refreshJti,
      {
        userId: user.userId,
        exp: now + refreshExpiresInSeconds,
      },
      refreshExpiresInSeconds,
    );

    this.logger.log(`Par de tokens generados (RS256) para usuario: ${user.userId}`);

    return {
      accessToken,
      refreshToken,
      expiresIn: accessExpiresInSeconds,
      jti: accessJti,
    };
  }

  /**
   * Valida y renueva tokens usando refreshToken con clave pública
   *
   * @param refreshToken - Refresh Token a validar
   * @param user - Datos ACTUALIZADOS del usuario de la BD
   * @returns - Nuevo par de tokens con jti del accessToken
   */
  async refreshAccessToken(
    refreshToken: string,
    user: dataUser,
  ): Promise<{
    accessToken: string;
    refreshToken: string;
    expiresIn: number;
    jti: string;
  }> {
    try {
      // Verificar con clave pública (RS256)
      const publicKey = this.configService.getOrThrow<string>('JWT_PUBLIC_KEY');

      // Verificar firma del refresh token
      const payload = this.jwtService.verify<RefreshTokenPayload>(refreshToken, {
        publicKey: publicKey,
        algorithms: ['RS256'],
      });

      // Validar que sea un refresh token (campo type)
      if (payload.type !== 'refresh') {
        throw new UnauthorizedException('Token inválido');
      }

      // Validar que el refresh token esté en Whitelist de Redis
      const isValid = await this.isRefreshTokenValid(payload.jti);
      if (!isValid) {
        this.logger.warn(`Intento de usar RefreshToken no válido: ${payload.jti}`);
        throw new UnauthorizedException('RefreshToken inválido o expirado');
      }

      // Eliminar Refresh Token viejo de Redis
      await this.revokeRefreshToken(payload.jti);

      // Generar NUEVO par de tokens con datos actualizados del usuario
      const newTokens = await this.generateTokenPair(user);

      this.logger.log(`Tokens renovados para usuario: ${user.userId}`);

      return newTokens;
    } catch (error) {
      if ((error as Error).name === 'TokenExpiredError') {
        throw new UnauthorizedException('RefreshToken expirado');
      }
      if ((error as Error).name === 'JsonWebTokenError') {
        throw new UnauthorizedException('RefreshToken inválido');
      }
      throw error;
    }
  }

  /**
   * Revoca un accessToken eliminandolo de la Whitelist
   *
   * @param jti - ID del Access Token
   */
  async revokeAccessToken(jti: string): Promise<void> {
    const key = this.getAccessTokenKey(jti);

    try {
      await this.cache.del(key);
      this.logger.log(`[REDIS] AccessToken revocado: ${jti}`);
    } catch (error) {
      this.logger.log(`Error al revocar AccessToken: ${jti}`, error);
      throw error;
    }
  }

  /**
   * Valida si un accessToken está en la Whitelist
   *
   * @param jti - ID del Access Token
   * @returns - True si está en Whitelist (es válido)
   */
  async isAccessTokenValid(jti: string): Promise<boolean> {
    const key = this.getAccessTokenKey(jti);

    try {
      const value = await this.cache.get(key);
      const isValid = value !== undefined && value !== null;

      this.logger.debug(
        `[REDIS]: Validación AccessToken: ${jti}: ${isValid ? 'VÁLIDO' : 'INVÁLIDO'}`,
      );

      return isValid;
    } catch (error) {
      this.logger.error(`Error al validar AccessToken: ${jti}`, error);
      return false; // Rechazar en caso de error
    }
  }

  /**
   * Obtiene información de un accessToken desde Redis
   *
   * @param jti - ID único del accessToken
   * @returns - Información almacenada o null si no existe
   */
  async getAccessTokenInfo(jti: string): Promise<dataAccessTokenSchema | null> {
    const key = this.getAccessTokenKey(jti);

    try {
      const data = await this.cache.get<string>(key);
      if (!data) {
        this.logger.debug(`[REDIS] AccessToken no encontrado: ${jti}`);
        return null;
      }

      try {
        const parsed = JSON.parse(data) as dataAccessTokenSchema;
        this.logger.debug(`[REDIS] AccessToken info obtenida para userId: ${parsed.userId}`);

        return parsed;
      } catch (parseError) {
        this.logger.error(
          `Error al parsear información del AccessToken: ${jti}`,
          (parseError as Error).message,
        );
        return null;
      }
    } catch (error) {
      this.logger.error(`Error al obtener información del AccessToken: ${jti}`, error);
      return null;
    }
  }

  /* ======================
   * MÉTODOS PRIVADOS
   * ======================
   */
  /**
   * Registra un accessToken en Redis (Whitelist)
   *
   * @param jti - ID único del token
   * @param data - Información a guardar
   * @param ttlSeconds - TTL en segundos (debe coincidir con 'exp' del token)
   */
  private async registerAccessToken(
    jti: string,
    data: dataAccessTokenSchema,
    ttlSeconds: number,
  ): Promise<void> {
    const key = this.getAccessTokenKey(jti);
    const ttlMiliseconds = ttlSeconds * 1000; // Convertir a ms
    const dataString = JSON.stringify(data);

    this.logger.debug(`Guardando AccessToken: ${key}`);
    this.logger.debug(`TTL: ${ttlSeconds}s = ${ttlMiliseconds}ms`);
    try {
      // Guardar en Redis
      await this.cache.set(key, dataString, ttlMiliseconds);
      this.logger.debug(`AccessToken registrado en Whitelist: ${jti}`);

      // Verificación
      const verification = await this.cache.get<string>(key);
      if (verification) {
        this.logger.log(`[REDIS] AccessToken guardado y VERIFICADO: ${jti}`);
      } else {
        this.logger.error(`[FALLO CRÍTICO]: AccessToken NO está en Redis`);
        throw new Error('AccessToken no se guardó en Redis');
      }
    } catch (error) {
      this.logger.error(`Error al registrar AccessToken: ${jti}`, error);
      throw new Error('Error al registrar AccessToken en Whitelist');
    }
  }

  /**
   * Registra un refreshToken en Redis (Whitelist)
   *
   * @param jti - ID único del refreshToken
   * @param data - Información a guardar (menos datos de accessToken)
   * @param ttlSeconds - TTL en segundos (7 días por defecto)
   */
  private async registerRefreshToken(
    jti: string,
    data: { userId: string; exp: number },
    ttlSeconds: number,
  ): Promise<void> {
    const key = this.getRefreshTokenKey(jti);
    const ttlMiliseconds = ttlSeconds * 1000;
    const dataString = JSON.stringify(data);

    try {
      // Guardamos en Redis
      await this.cache.set(key, dataString, ttlMiliseconds);
      this.logger.debug(`RefreshToken registrado en Whitelist: ${jti} (TTL: ${ttlSeconds})`);

      // Verificación
      const verification = await this.cache.get<string>(key);
      if (verification) {
        this.logger.log(`[REDIS] RefreshToken guardado y VERIFICADO: ${jti}`);
      } else {
        this.logger.error(`[FALLO CRÍTICO]: RefreshToken NO está en Redis`);
        throw new Error('RefreshToken no se guardó en Redis');
      }
    } catch (error) {
      this.logger.error(`Error al registrar RefreshToken: ${jti}`, error);
      throw new Error('Error al registrar RefreshToken en Whitelist');
    }
  }

  /**
   * Valida si un refreshToken está en Whitelist
   *
   * @param jti - ID único del refreshToken
   * @returns - True si está en Whitelist (es válido)
   */
  private async isRefreshTokenValid(jti: string): Promise<boolean> {
    const key = this.getRefreshTokenKey(jti);

    try {
      const value = await this.cache.get(key);
      return value !== undefined && value !== null;
    } catch (error) {
      this.logger.error(`Error al validar RefreshToken: ${jti}`, (error as Error).message);
      return false;
    }
  }

  /**
   * Revoca un refreshToken eliminandolo de Whitelist
   *
   * @param jti - ID único del refreshToken
   */
  private async revokeRefreshToken(jti: string): Promise<void> {
    const key = this.getRefreshTokenKey(jti);

    try {
      await this.cache.del(key);
      this.logger.debug(`[REDIS] RefreshToken revocado: ${jti}`);
    } catch (error) {
      this.logger.error(`Error al revocar RefreshToken: ${jti}`, (error as Error).message);
    }
  }

  /**
   * Genera clave de Redis para accessToken
   *
   * @param jti - ID único del accessToken
   * @returns accessToken prefijo + accessToken ID
   */
  private getAccessTokenKey(jti: string): string {
    return `${this.ACCESS_TOKEN_PREFIX}${jti}`;
  }

  /**
   * Genera clave de Redis para refreshToken
   *
   * @param jti - ID único del refreshToken
   * @returns refreshToken prefijo + refreshToken ID
   */
  private getRefreshTokenKey(jti: string): string {
    return `${this.REFRESH_TOKEN_PREFIX}${jti}`;
  }

  /**
   * Convierte formato de tiempo a segundos
   */
  private parseExpiration(expiration: string): number {
    const units: Record<string, number> = {
      s: 1,
      m: 60,
      h: 3600,
      d: 86400,
    };

    const match = expiration.match(/^(\d+)([smhd])$/);
    if (!match) {
      return 3600; // Default: 1 hora
    }

    const [, value, unit] = match;
    return parseInt(value, 10) * units[unit];
  }
}
