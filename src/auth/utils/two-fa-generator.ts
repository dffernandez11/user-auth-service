/**
 * two-fa-generator.ts
 *
 * Utilidad para generar códigos de verificación 2FA.
 * Genera códigos numéricos aleatorios de forma criptográficamente segura.
 */
import { randomInt } from 'crypto';

/**
 * Generador de códigos 2FA
 *
 * Utiliza crypto.randomInt para generar códigos numéricos
 * de forma criptográficamente segura.
 */
export class TwoFAGenerator {
  /**
   * Genera un código numérico aleatorio
   *
   * Utiliza randomInt de crypto para garantizar aleatoriedad segura.
   *
   * @param digits - Número de dígitos del código (mínimo 6, por defecto 6)
   * @returns - Código numérico como string
   */
  static generateCode(digits = 6): string {
    const min = 10 ** (digits - 1);
    const max = 10 ** digits - 1;
    return randomInt(min, max + 1).toString();
  }
}
