/**
 * TwoFACodeService
 *
 * Servicio de caché para códigos de verificación 2FA.
 * Almacena y valida códigos temporales en Redis con TTL automático.
 */
import { Injectable, Logger } from '@nestjs/common';
import { RedisCacheService } from '../../redis/redis-cache.service';

/**
 * Servicio de caché 2FA
 *
 * Gestiona el almacenamiento temporal de códigos de verificación
 * en Redis con expiración automática.
 */
@Injectable()
export class TwoFACodeService {
  private readonly logger = new Logger(TwoFACodeService.name);
  private readonly PREFIX = '2fa:code:';

  constructor(private readonly cache: RedisCacheService) {}

  /**
   * Guarda un código de verificación (2FA) en Redis con TTL
   * @param userId - UUID del usuario
   * @param code - Código de 6 dígitos generado
   * @param ttlMs - Timepo de vida en milisegundos (default: 5 minutos)
   */
  async saveCode(userId: string, code: string, ttlMs: number = 5 * 60 * 1000): Promise<void> {
    const key = this.getKey(userId);
    const ttlSeconds = Math.floor(ttlMs / 1000);

    try {
      /**
       * Guardar código en Redis con TTL.
       * Después de ttlSeconds, Redis eliminará automáticamente la clave
       */
      await this.cache.set(key, code, ttlSeconds * 1000);

      this.logger.debug(`[REDIS] Código guardado para usuario: ${userId} con TTL: ${ttlSeconds}s`);
    } catch (error) {
      this.logger.error(`Error al guardar código para usuario ${userId}`, error);
      throw new Error('Error al guardar código de verificación');
    }
  }

  /**
   * Valida un código de verificación (2FA) contra Redis
   *
   * @param userId - UUID del usuario
   * @param inputCode - Código ingresado por el usuario (6 dígitos)
   * @returns - True si el código es válido y no ha expirado, False en caso contrario
   */
  async validateCode(userId: string, inputCode: string): Promise<boolean> {
    const key = this.getKey(userId);

    try {
      // Obtener código guardado en Redis
      const storedCode = await this.cache.get<string>(key);

      // Si no existe en Redis, el código expiró o nunca existió
      if (!storedCode) {
        this.logger.debug(`[REDIS] Código no encontrado o expirado para usuario: ${userId}`);
        return false;
      }

      // Comparación exacta de strings
      const isValid = storedCode === inputCode;

      if (!isValid) {
        this.logger.debug(`[REDIS] Código inválido para usuario: ${userId}`);
      }

      return isValid;
    } catch (error) {
      this.logger.error(`Error al validar código para usuario: ${userId}`, error);
      return false;
    }
  }

  /**
   * Elimina un código de verificación (2FA) de Redis
   * Se llama después de la validación exitosa para que el código no pueda reutilizarse.
   *
   * @param userId - UUID del usuario
   */
  async deleteCode(userId: string): Promise<void> {
    const key = this.getKey(userId);

    try {
      await this.cache.del(key);
      this.logger.debug(`[REDIS] Código eliminado para usuario: ${userId}`);
    } catch (error) {
      // Si falla la eliminación, solo logueamos
      // No afecta el flujo de autenticación (el código ya fue validado)
      this.logger.error(`Error al eliminar código para usuario: ${userId}`, error);
    }
  }

  /**
   * Genera la clave de Redis para un usuario.
   *
   * @param userId - UUID del usuario
   * @returns - Clave con prefijo ("2fa:code:id_del_usuario")
   */
  private getKey(userId: string): string {
    return `${this.PREFIX}${userId}`;
  }
}
