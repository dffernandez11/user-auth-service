/**
 * device-info.extractor.ts
 *
 * Utilidad para extraer información del dispositivo y dirección IP del cliente.
 * Analiza headers HTTP para identificar navegador, sistema operativo e IP real.
 */
import { Request } from 'express';

/**
 * Extractor de información de dispositivo
 *
 * Proporciona métodos estáticos para extraer y formatear información
 * del User-Agent y dirección IP del cliente.
 */
export class DeviceInfoExtractor {
  /**
   * Extrae información legible del User-Agent
   *
   * @param userAgent - String del header User-Agent
   * @returns - Descripción legible (ej: "Chrome on Windows")
   */
  static extractDeviceInfo(userAgent: string): string {
    if (!userAgent) {
      return 'Unknown Device';
    }

    let browser = 'Unknown Browser';
    let os = 'Unknown OS';

    // Detectar Navegador
    if (userAgent.includes('Chrome') && !userAgent.includes('Edg')) {
      browser = 'Chrome';
    } else if (userAgent.includes('Safari') && !userAgent.includes('Chrome')) {
      browser = 'Safari';
    } else if (userAgent.includes('Firefox')) {
      browser = 'Firefox';
    } else if (userAgent.includes('Edg')) {
      browser = 'Edge';
    } else if (userAgent.includes('Opera') || userAgent.includes('OPR')) {
      browser = 'Opera';
    }

    // Detectar Sistema Operativo
    if (userAgent.includes('Windows')) {
      os = 'Windows';
    } else if (userAgent.includes('Mac OS')) {
      os = 'macOS';
    } else if (userAgent.includes('Linux')) {
      os = 'Linux';
    } else if (userAgent.includes('Android')) {
      os = 'Android';
    } else if (
      userAgent.includes('iOS') ||
      userAgent.includes('iPhone') ||
      userAgent.includes('iPad')
    ) {
      os = 'iOS';
    }

    return `${browser} on ${os}`;
  }

  /**
   * Extrae la dirección IP real del cliente
   *
   * Considera headers de proxy/load balancer para obtener la IP original.
   * Prioridad: X-Forwarded-For > X-Real-IP > IP de conexión directa.
   *
   * @param request - Objeto Request de Express
   * @returns - Dirección IP del cliente
   */
  static extractIpAddress(request: Request): string {
    // Verificar X-Forwarded-For (load balancer/proxy)
    const forwarded = request.headers['x-forwarded-for'];
    if (forwarded) {
      // Puede ser array o string
      const forwardedIp = Array.isArray(forwarded) ? forwarded[0] : forwarded;
      // Tomar la primera IP si hay múltiples
      return forwardedIp.split(',')[0].trim();
    }

    // Verificar X-Real-IP
    const realIp = request.headers['x-real-ip'];
    if (realIp) {
      return Array.isArray(realIp) ? realIp[0] : realIp;
    }

    // Fallback a IP de la conexión
    return request.ip || request.connection?.remoteAddress || 'Unknown';
  }
}
