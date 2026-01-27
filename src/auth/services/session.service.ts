/**
 * SessionService
 *
 * Servicio de gestión de sesiones del usuario
 *
 * Responsabilidades:
 * - Crear sesiones cuando se genera accesToken
 * - Listar sesiones activas de un usuario
 * - Revocar sesiones específicas
 * - Revocar todas las sesiones de un usuario
 * - Actualizar última actividad
 */
import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { SessionInfo, SessionMetadata } from '../interfaces/session.interface';
import { SessionResponseDto } from '../dto/session-info.dto';
import { CacheWithStores } from '../../redis/interfaces/redis-cache.interface';
import { RedisCacheService } from '../../redis/redis-cache.service';

/**
 * Servicio de gestión de sesiones
 *
 * Gestiona el ciclo de vida completo de las sesiones de usuario,
 * incluyendo creación, actualización, consulta y revocación.
 */
@Injectable()
export class SessionService {
  private readonly logger = new Logger(SessionService.name);
  // Prfijos para organización en Redis
  private readonly SESSION_PREFIX = 'session:';
  private readonly USER_SESSIONS_PREFIX = 'user:sessions:';
  private readonly SESSION_TTL = 3600; // TTL igual que accesToken

  constructor(private readonly cache: RedisCacheService) {}

  /**
   * Crea una nueva sesión y la registra en Redis.
   *
   * @param userId - UUID del usuario.
   * @param jti - ID del accesToken (sessionId).
   * @param metadata - Información del dispositivo/IP.
   * @param ttlSeconds - TTL de la sesión (default: 3600s).
   */
  async createSession(
    userId: string,
    jti: string,
    metadata: SessionMetadata,
    ttlSeconds: number = this.SESSION_TTL,
  ): Promise<void> {
    this.logger.debug(
      `[REDIS] Iniciando creación de sesión - userId: ${userId}, jti: ${jti}, ttl: ${ttlSeconds}`,
    );

    const now = new Date();
    const expiresAt = new Date(now.getTime() + ttlSeconds * 1000);

    // Construir información de la sesión
    const session: SessionInfo = {
      sessionId: jti,
      userId,
      deviceInfo: metadata.deviceInfo,
      ipAddress: metadata.ipAddress,
      userAgent: metadata.userAgent,
      createdAt: now,
      lastActivity: now,
      expiresAt,
      isActive: true,
    };

    // Guardar sesión individual en Redis
    const sessionKey = this.getSessionKey(jti);
    this.logger.debug(`[REDIS] Guardando sesión en Redis con clave: ${sessionKey}`);
    await this.cache.set(sessionKey, JSON.stringify(session), ttlSeconds * 1000);
    this.logger.debug(`[REDIS] Sesión guardada exitosamente en: ${sessionKey}`);

    // Agregar sessionId a la lista de sesiones del usuario
    this.logger.debug(`[REDIS] Agregando sesión a lista del usuario: ${userId}`);
    await this.addSessionToUser(userId, jti, ttlSeconds);
    this.logger.debug(`[REDIS] Sesión agregada a lista del usuario`);

    this.logger.log(`Sesión ${jti} creada para usuario ${userId}`);
  }

  /**
   * Actualiza la última actividad de una sesión.
   *
   * Uso:
   * - Llamarse en cada request para tracking preciso.
   * - Llamarse solo en operaciones importantes para reducir carga en Redis
   *
   * @param jti - ID de la sesión.
   */
  async updateSessionActivity(jti: string): Promise<void> {
    const sessionKey = this.getSessionKey(jti);
    const sessionData = await this.cache.get<string>(sessionKey);

    if (sessionData) {
      const session = this.parseSessionInfo(sessionData);

      if (!session) {
        this.logger.warn(`Datos de sesión inválidos para: ${jti}`);
        return;
      }

      session.lastActivity = new Date();

      // Obtener el TTL restante desde Redis
      const ttlSeconds = await this.getTTL(sessionKey);
      const ttlMs = ttlSeconds > 0 ? ttlSeconds * 1000 : this.SESSION_TTL * 1000;

      await this.cache.set(sessionKey, JSON.stringify(session), ttlMs);

      this.logger.debug(`Actividad actualizada para sesión: ${jti}`);
    }
  }

  /**
   * Obtiene todas las sesiones activas de un usuario.
   *
   * @param userId - UUID del usuario.
   * @returns - Lista de sesiones activas.
   */
  async getUserSessions(userId: string): Promise<SessionResponseDto[]> {
    this.logger.debug(`[REDIS] Consultando sesiones para usuario: ${userId}`);

    const userSessionsKey = this.getUserSessionsKey(userId);
    this.logger.debug(`[REDIS] Buscando lista de sesiones en clave: ${userSessionsKey}`);

    const sessionIds = await this.cache.get<string>(userSessionsKey);
    this.logger.debug(
      `[REDIS] Resultado de búsqueda: ${sessionIds ? 'ENCONTRADO' : 'NO ENCONTRADO'}`,
    );

    if (!sessionIds) {
      this.logger.warn(`[REDIS] No se encontró lista de sesiones para usuario: ${userId}`);
      return [];
    }

    const sessionIdArray = this.parseStringArray(sessionIds);
    this.logger.debug(`[REDIS] Array de sessionIds parseado: ${JSON.stringify(sessionIdArray)}`);

    if (!sessionIdArray) {
      this.logger.warn(`[REDIS] Lista de sesiones inválidas para usuario: ${userId}`);
      return [];
    }

    const sessions: SessionResponseDto[] = [];

    // Obtener información de cada sesión
    for (const jti of sessionIdArray) {
      const sessionKey = this.getSessionKey(jti);
      this.logger.debug(`[REDIS] Buscando sesión individual en clave: ${sessionKey}`);

      const sessionData = await this.cache.get<string>(sessionKey);
      this.logger.debug(`[REDIS] Sesión ${jti}: ${sessionData ? 'ENCONTRADA' : 'NO ENCONTRADA'}`);

      if (sessionData) {
        const session = this.parseSessionInfo(sessionData);

        if (session) {
          sessions.push({
            sessionId: session.sessionId,
            deviceInfo: session.deviceInfo,
            ipAddress: session.ipAddress,
            createdAt: session.createdAt.toString(),
            lastActivity: session.lastActivity.toString(),
            expiresAt: session.expiresAt.toString(),
            isActive: session.isActive,
            isCurrent: false, // Se marca en el controlador
          });
        } else {
          this.logger.warn(`[REDIS] No se pudo parsear sesión: ${jti}`);
        }
      }
    }

    this.logger.debug(`[REDIS] Total de sesiones encontradas: ${sessions.length}`);
    return sessions;
  }

  /**
   * Revoca una sesión específica de un usuario.
   *
   * @param userId - UUID del usuario (para validar que la sesión le pertenece).
   * @param sessionId - ID de la sesión a revocar (jti).
   */
  async revokeSession(userId: string, sessionId: string): Promise<void> {
    // Verificar que la sesión pertenece al usuario
    const sessionKey = this.getSessionKey(sessionId);
    const sessionData = await this.cache.get<string>(sessionKey);

    if (!sessionData) {
      throw new NotFoundException('Sesión no encontrada');
    }

    const session = this.parseSessionInfo(sessionData);

    if (!session || session.userId !== userId) {
      throw new NotFoundException('Sesión no encontrada');
    }

    // Eliminar sesión individual
    await this.cache.del(sessionKey);

    // Remover de la lisra de sesiones del usuario
    await this.removeSessionFromUser(userId, sessionId);

    this.logger.log(`Sesión ${sessionId} revocada para usuario: ${userId}`);
  }

  /**
   * Revoca todas las sesiones de un usuario (excepto la actual)
   *
   * @param userId - UUID del usuario.
   * @param currentSessionId - ID de la sesión actual.
   * @returns - Número de sesiones revocadas.
   */
  async revokeAllUserSessions(userId: string, currentSessionId?: string): Promise<number> {
    const sessions = await this.getUserSessions(userId);
    let revokedCount = 0;

    for (const session of sessions) {
      // No revocar la sesión  actual
      if (session.sessionId !== currentSessionId) {
        try {
          await this.revokeSession(userId, session.sessionId);
          revokedCount++;
        } catch (error) {
          this.logger.error(
            `Error al revocar sesión: ${session.sessionId}`,
            (error as Error).message,
          );
        }
      }
    }

    this.logger.log(`${revokedCount} sesiones revocadas para usuario: ${userId}`);
    return revokedCount;
  }

  /**
   * Revoca TODAS las sesiones de un usuario (sin excepciones)
   * Se usa después de cambios críticos de seguridad como restablecimiento de contraseña
   *
   * @param userId - ID del usuario
   * @returns - Número de sesiones revocadas
   */
  async forceRevokeAllUserSessions(userId: string): Promise<number> {
    return this.revokeAllUserSessions(userId);
  }

  /**
   * Limpia sesiones expiradas de la lista de un usuario
   *
   * Remueve referencias a sesiones que ya no existen en Redis
   * para mantener la lista actualizada.
   *
   * @param userId - ID del usuario
   * @returns - Número de sesiones limpiadas
   */
  async cleanupExpiredSessions(userId: string): Promise<number> {
    const userSessionsKey = this.getUserSessionsKey(userId);
    const sessionIds = await this.cache.get<string>(userSessionsKey);

    if (!sessionIds) {
      return 0;
    }

    const sessionIdArray = this.parseStringArray(sessionIds);

    if (!sessionIdArray) {
      this.logger.warn(`Lista de sesiones inválida para cleanup: ${userId}`);
      return 0;
    }

    const validSessions: string[] = [];
    let cleanedCount = 0;

    // Verificar cuáles sesiones aún existen
    for (const jti of sessionIdArray) {
      const sessionKey = this.getSessionKey(jti);
      const sessionData = await this.cache.get<string>(sessionKey);

      if (sessionData) {
        validSessions.push(jti);
      } else {
        cleanedCount++;
      }
    }

    // Actualizar lista con solo sesiones válidas
    if (validSessions.length > 0) {
      await this.cache.set(userSessionsKey, JSON.stringify(validSessions), 0);
    } else {
      await this.cache.del(userSessionsKey);
    }

    if (cleanedCount > 0) {
      this.logger.debug(`${cleanedCount} sesiones expiradas limpiadas para usuario: ${userId}`);
    }

    return cleanedCount;
  }

  /** MÉTODOS PRIVADOS */

  /**
   * Agrega un sessionId a la lista de sesiones del usuario
   */
  private async addSessionToUser(
    userId: string,
    sessionId: string,
    ttlSeconds: number,
  ): Promise<void> {
    const userSessionsKey = this.getUserSessionsKey(userId);
    this.logger.debug(`[REDIS] addSessionToUser - clave: ${userSessionsKey}`);

    const existingData = await this.cache.get<string>(userSessionsKey);
    this.logger.debug(`[REDIS] addSessionToUser - datos existentes: ${existingData || 'NINGUNO'}`);

    const sessions: string[] = existingData ? (this.parseStringArray(existingData) ?? []) : [];
    this.logger.debug(`[REDIS] addSessionToUser - sesiones actuales: ${JSON.stringify(sessions)}`);

    if (!sessions.includes(sessionId)) {
      sessions.push(sessionId);
      this.logger.debug(`[REDIS] addSessionToUser - agregando sessionId: ${sessionId}`);
    } else {
      this.logger.debug(`[REDIS] addSessionToUser - sessionId ya existe: ${sessionId}`);
    }

    // TTL más largo para la lista (7 días) para no perder referencias prematuramente
    const listTtl = Math.max(ttlSeconds, 7 * 24 * 3600) * 1000;
    this.logger.debug(
      `[REDIS] addSessionToUser - guardando lista con TTL: ${listTtl}ms, sesiones: ${JSON.stringify(sessions)}`,
    );

    await this.cache.set(userSessionsKey, JSON.stringify(sessions), listTtl);
    this.logger.debug(`[REDIS] addSessionToUser - lista guardada exitosamente`);
  }

  /**
   * Remueve un sessionId de la lista de sesiones del usuario
   */
  private async removeSessionFromUser(userId: string, sessionId: string): Promise<void> {
    const userSessionsKey = this.getUserSessionsKey(userId);
    const existingData = await this.cache.get<string>(userSessionsKey);

    if (!existingData) {
      return;
    }

    const sessions = this.parseStringArray(existingData);

    if (!sessions) {
      this.logger.warn(`[REDIS] Lista de sesiones inválida al remover: ${userId}`);
      return;
    }

    const updatedSessions = sessions.filter((id) => id !== sessionId);

    if (updatedSessions.length > 0) {
      await this.cache.set(userSessionsKey, JSON.stringify(updatedSessions), 0);
    } else {
      await this.cache.del(userSessionsKey);
    }
  }

  /**
   * Genera clave de Redis para sesión individual
   */
  private getSessionKey(sessionId: string): string {
    return `${this.SESSION_PREFIX}${sessionId}`;
  }

  /**
   * Genera clave de Redis para lista de sesiones del usuario
   */
  private getUserSessionsKey(userId: string): string {
    return `${this.USER_SESSIONS_PREFIX}${userId}`;
  }

  /**
   * Obtiene el TTL restante de una clave en Redis
   *
   * Accede directamente al cliente de Redis para obtener el tiempo
   * de vida restante de una clave.
   *
   * @param key - Clave de Redis
   * @returns - TTL en segundos, -1 si no se puede obtener
   */
  private async getTTL(key: string): Promise<number> {
    try {
      // Acceder al store
      const cacheWithStores = this.cache as unknown as CacheWithStores;
      const stores = cacheWithStores.stores;

      if (!stores || !Array.isArray(stores) || stores.length === 0) {
        this.logger.debug('No se puedo acceder a los stores, usando TTL por defecto');
        return -1;
      }

      const store = stores[0];

      // Exponer el cliente de Redis
      const client = store?.client;

      if (!client || typeof client.ttl !== 'function') {
        this.logger.debug('Cliente de Redis no disponible, usando TTL por defecto');
        return -1;
      }

      // Obtener TTL desde Redis (retorna segundos)
      const ttl: number = await client.ttl(key);

      /**
       * TTL retorna:
       * -2: la clave no existe
       * -1: la clave existe pero no tiene TTL
       * > 0: TTL en segundos
       */
      return ttl > 0 ? ttl : -1;
    } catch (error) {
      this.logger.error(
        `Error al obtener TTL para ${key}, usando TTL por defecto`,
        (error as Error).message,
      );
      return -1;
    }
  }

  /**
   * Type guard para validar SessionInfo
   */
  private isSessionInfo(obj: unknown): obj is SessionInfo {
    if (typeof obj !== 'object' || obj === null) {
      return false;
    }

    const session = obj as Record<string, unknown>;

    return (
      typeof session.sessionId === 'string' &&
      typeof session.userId === 'string' &&
      typeof session.deviceInfo === 'string' &&
      typeof session.ipAddress === 'string' &&
      typeof session.userAgent === 'string' &&
      typeof session.isActive === 'boolean' &&
      (session.createdAt instanceof Date || typeof session.createdAt === 'string') &&
      (session.lastActivity instanceof Date || typeof session.lastActivity === 'string') &&
      (session.expiresAt instanceof Date || typeof session.expiresAt === 'string')
    );
  }

  /**
   * Parsea y valida datos de sesión desde JSON
   */
  private parseSessionInfo(data: string): SessionInfo | null {
    try {
      const parsed: unknown = JSON.parse(data);

      if (!this.isSessionInfo(parsed)) {
        return null;
      }

      // Convertir strings de fecha a Date si es necesario
      return {
        ...parsed,
        createdAt: parsed.createdAt instanceof Date ? parsed.createdAt : new Date(parsed.createdAt),
        lastActivity:
          parsed.lastActivity instanceof Date ? parsed.lastActivity : new Date(parsed.lastActivity),
        expiresAt: parsed.expiresAt instanceof Date ? parsed.expiresAt : new Date(parsed.expiresAt),
      };
    } catch {
      return null;
    }
  }

  /**
   * Parsea y valida array de strings desde JSON
   */
  private parseStringArray(data: string): string[] | null {
    try {
      const parsed: unknown = JSON.parse(data);

      if (!Array.isArray(parsed)) {
        return null;
      }

      // Valiar que todos los elementos son string
      if (!parsed.every((item) => typeof item === 'string')) {
        return null;
      }

      return parsed;
    } catch {
      return null;
    }
  }
}
