/**
 * EncryptionService
 *
 * Servicio de encriptación y generación de contraseñas seguras.
 * Utiliza bcrypt para hashing de contraseñas y crypto para generación aleatoria.
 */
import { Injectable } from '@nestjs/common';
import { hash, compare } from 'bcrypt';
import { randomBytes } from 'crypto';

/**
 * Servicio de encriptación
 *
 * Proporciona métodos para hashear, comparar y generar contraseñas
 * de forma criptográficamente segura.
 */
@Injectable()
export class EncryptionService {
  // Número de rondas de salt para bcrypt
  private readonly saltRounds = 12;

  /**
   * Hashea una contraseña en texto plano usando bcrypt.
   *
   * @param plainPassword - Contraseña sin encriptar
   * @returns - Hash generado
   */
  async hashPassword(plainPassword: string): Promise<string> {
    return hash(plainPassword, this.saltRounds);
  }

  /**
   * Compara una contrasela en texto plano con un hash.
   *
   * @param plainPassword - Contraseña sin encriptar
   * @param hashedPassword - Hash almacenado en DB
   * @returns - True si coincide, false en caso contrario
   */
  async comparePassword(plainPassword: string, hashedPassword: string): Promise<boolean> {
    return compare(plainPassword, hashedPassword);
  }

  /**
   * Genera una contrasela temporal segura.
   *
   * @param length - Longitud de la contraseña (default: 12)
   * @returns - Contraseña generada aleatoriamente
   */
  generateSecurePassword(length: number = 12): string {
    const charset = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*()_+';
    const charsetLength = charset.length;

    // Generación criptográfica
    const randomValues = randomBytes(length);

    let password = '';
    for (let i = 0; i < length; i++) {
      // Usar módulo para maéar bytes aleatorios al charset
      const randomIndex = randomValues[i] % charsetLength;
      password += charset[randomIndex];
    }
    return password;
  }
}
