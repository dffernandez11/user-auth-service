/**
 * Interfaces para JWKS (JSON Web Key Set)
 *
 * Basado en RFC 7517: JSON Web Key (JWK)
 *
 * PROPÓSITO: Definir estructura estándar para exponer calves públicas
 * que otros microsevricios usarán para validar tokens JWT.
 */

/**
 * JSON Web Key (JWK) - Clave individual
 *
 * CAMPOS OBLIGATORIOS (par RSA):
 * - kty: Tipo de clave (RSA)
 * - use: Uso de la clave (sig = signature)
 * - kid: Key ID (identificador único)
 * - alg: Algoritmo (RS256)
 * - n: Modulus (parte pública de RSA)
 * - e: Exponent (exponente público de RSA)
 *
 * Nota: "n" y "e" son en formato Base64URL sin padding
 */
export interface JsonWebKey {
  /**
   * Key Type - Tipo de clave criptográfica
   * Para RSA siempre es "RSA"
   */
  readonly kty: 'RSA';

  /**
   * Public Key Use - Para qué se usa esta clave
   * "sig" = Signature (firma de tokens)
   * "enc" = Encryption (no usado aquí)
   */
  readonly use: 'sig';

  /**
   * Key ID - Identificador único de la clave
   *
   * PROPÓSITO:
   * - Permitir rotación de claves
   * - El token JWT incluye el kid en su header
   * - Servicios pueden tener múltiples claves activas
   *
   * FORMATO: {fecha}-{propósito}
   */
  readonly kid: string;

  /**
   * Algorithm - Algoritmo de firma
   * "RS256" = RSA con SHA-256
   */
  readonly alg: 'RS256';

  /**
   * Modulus - Componente público de la clave RSA
   *
   * Formato: Base64URL sin padding
   * Representa el módulo n en la clave pública RSA
   */
  readonly n: string;

  /**
   * Exponent - Exponente público de la clave RSA
   *
   * Formato: Base64URL sin padding
   * Usualmente "AQAB" que representa 65537 en decimal
   */
  readonly e: string;
}

/**
 * JSON Web Key Set (JWKS) - Conjunto de claves
 *
 * ESTRUCTURA ESTÁNDAR:
 * {
 *   "keys":[
 *      { clave1 },
 *      { clave2 }
 *   ]
 * }
 *
 * PROPÓSITO:
 * - Soportar múltiples claves simultáneamente
 * - Facilitar rotación de claves sin downtime
 * - Formato estándar reconocido por librerías JWT
 */
export interface JsonWebKeySet {
  /**
   * Array de claves públicas disponibles
   *
   * ROTACIÓN DE CLAVES:
   * - Clave antigua sigue disponible por un período
   * - Clave nueva se agrega al array
   * - Tokens pueden firmarse con cualquiera
   * - Servicios validan usando el "kid" del token
   */
  readonly keys: readonly JsonWebKey[];
}
