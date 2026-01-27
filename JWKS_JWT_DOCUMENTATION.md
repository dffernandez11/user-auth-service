# Documentación: Consulta de Clave Pública y Validación de JWT en NestJS

## Tabla de Contenidos

1. [Introducción](#introducción)
2. [Endpoint JWKS](#endpoint-jwks)
3. [Estructura del Token JWT](#estructura-del-token-jwt)
4. [Proceso de Validación de JWT](#proceso-de-validación-de-jwt)
5. [Implementación en NestJS](#implementación-en-nestjs)
6. [Decoradores y Guards](#decoradores-y-guards)
7. [Manejo de Errores](#manejo-de-errores)
8. [Mejores Prácticas](#mejores-prácticas)
9. [Testing](#testing)

---

## Introducción

Este servicio de autenticación (`user-auth-service`) utiliza **criptografía asimétrica RSA** con el algoritmo **RS256** para firmar y validar tokens JWT. Esto permite que otros microservicios desarrollados en NestJS validen tokens sin necesidad de compartir secretos, utilizando únicamente la **clave pública** expuesta a través del endpoint JWKS.

### Ventajas de RS256

- **Seguridad**: La clave privada nunca sale del servicio de autenticación
- **Escalabilidad**: Múltiples servicios pueden validar tokens sin coordinación
- **Estándar**: Compatible con OAuth 2.0, OpenID Connect y otras especificaciones
- **Descentralización**: Cada microservicio valida tokens independientemente

---

## Endpoint JWKS

### Información del Endpoint

| Propiedad | Valor |
|-----------|-------|
| **URL** | `GET /.well-known/jwks.json` |
| **Autenticación** | No requiere (público) |
| **Formato** | JSON |
| **Estándar** | RFC 7517 (JSON Web Key) |
| **Cache-Control** | `public, max-age=3600` (1 hora) |

### URL Completa de Ejemplo

```
http://localhost:3031/.well-known/jwks.json
https://auth-service.example.com/.well-known/jwks.json
```

> [!TIP]
> En entornos de desarrollo local, usar `http://localhost:3031`. En producción, usar el dominio o IP del servicio de autenticación.

### Respuesta del Endpoint

```json
{
  "keys": [
    {
      "kty": "RSA",
      "use": "sig",
      "kid": "2025-11-01-primary",
      "alg": "RS256",
      "n": "xGOr_H1qjV5zPqt8F...(modulus en Base64URL)...kQ",
      "e": "AQAB"
    }
  ]
}
```

### Descripción de Campos JWKS

| Campo | Descripción | Valor Típico |
|-------|-------------|--------------|
| `kty` | Tipo de clave | `"RSA"` |
| `use` | Uso de la clave | `"sig"` (signature) |
| `kid` | Identificador único de la clave | `"2025-11-01-primary"` |
| `alg` | Algoritmo de firma | `"RS256"` |
| `n` | Módulo de la clave RSA (Base64URL) | String largo |
| `e` | Exponente público (Base64URL) | `"AQAB"` (65537) |

### Recomendaciones de Caché

> [!IMPORTANT]
> Los microservicios **DEBEN** cachear la respuesta del endpoint JWKS para evitar consultas innecesarias.

**Estrategia recomendada:**
- Cachear la respuesta por **1 hora** (según header `Cache-Control`)
- Revalidar solo si falla la validación de un token
- Implementar mecanismo de recarga manual para rotación de claves

---

## Estructura del Token JWT

### Header del Token

```json
{
  "alg": "RS256",
  "typ": "JWT",
  "kid": "2025-11-01-primary"
}
```

| Campo | Descripción |
|-------|-------------|
| `alg` | Algoritmo de firma (RS256) |
| `typ` | Tipo de token (JWT) |
| `kid` | Identificador de la clave usada para firmar |

> [!TIP]
> El campo `kid` permite identificar qué clave pública usar cuando hay múltiples claves activas (rotación de claves).

### Payload del Token (Claims)

```json
{
  "sub": "c8c7b242-6f1f-45fd-a21d-6e4be4e6c376",
  "jti": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  "iat": 1732406400,
  "exp": 1732410000,
  "iss": "user-auth-service",
  "aud": "internal-services",
  "username": "juanperez",
  "email": "juan.perez@example.com",
  "role": "consultant"
}
```

### Descripción de Claims

#### Claims Estándar (RFC 7519)

| Claim | Tipo | Descripción | Ejemplo |
|-------|------|-------------|---------|
| `sub` | string | Subject - ID único del usuario | `"c8c7b242-6f1f-45fd-a21d-6e4be4e6c376"` |
| `jti` | string | JWT ID - Identificador único del token | `"a1b2c3d4-e5f6-7890-abcd-ef1234567890"` |
| `iat` | number | Issued At - Timestamp de emisión (epoch) | `1732406400` |
| `exp` | number | Expiration - Timestamp de expiración (epoch) | `1732410000` |
| `iss` | string | Issuer - Emisor del token | `"user-auth-service"` |
| `aud` | string | Audience - Destinatario del token | `"internal-services"` |

#### Claims Personalizados

| Claim | Tipo | Descripción | Ejemplo |
|-------|------|-------------|---------|
| `username` | string | Nombre de usuario | `"juanperez"` |
| `email` | string | Correo electrónico | `"juan.perez@example.com"` |
| `role` | string | Rol del usuario | `"consultant"` |

> [!NOTE]
> El claim `jti` es **crítico** para la validación con whitelist en Redis. Cada token tiene un `jti` único.

### Tiempos de Expiración

| Tipo de Token | Duración | Variable de Entorno |
|---------------|----------|---------------------|
| Access Token | 1 hora | `JWT_EXPIRATION=1h` |
| Refresh Token | 7 días | `JWT_REFRESH_EXPIRATION=7d` |

---

## Proceso de Validación de JWT

### Flujo Completo de Validación

```mermaid
sequenceDiagram
    participant Client as Cliente
    participant MS as Microservicio NestJS
    participant Guard as JwtAuthGuard
    participant Strategy as JwtStrategy
    participant JWKS as Endpoint JWKS
    participant Redis as Redis Whitelist
    
    Client->>MS: Request con token
    MS->>Guard: @UseGuards(JwtAuthGuard)
    Guard->>Strategy: validate()
    
    Strategy->>Strategy: 1. Extraer token del header
    
    alt Caché vacío o expirado
        Strategy->>JWKS: 2. GET /.well-known/jwks.json
        JWKS-->>Strategy: Claves públicas
        Strategy->>Strategy: Cachear por 1 hora
    end
    
    Strategy->>Strategy: 3. Verificar firma con clave pública
    Strategy->>Strategy: 4. Validar exp, iss, aud
    Strategy->>Strategy: 5. Extraer jti del payload
    Strategy->>Redis: 6. Consultar whitelist
    
    alt Token válido
        Redis-->>Strategy: Token existe
        Strategy-->>Guard: Usuario autenticado
        Guard-->>MS: Request continúa
        MS-->>Client: 200 OK - Respuesta
    else Token inválido
        Redis-->>Strategy: Token no existe
        Strategy-->>Guard: UnauthorizedException
        Guard-->>Client: 401 Unauthorized
    end
```

### Pasos Detallados

1. **Extracción del Token**: Passport extrae automáticamente el token del header `Authorization: Bearer <token>`
2. **Obtención de Clave Pública**: `jwks-rsa` obtiene y cachea las claves públicas del endpoint JWKS
3. **Verificación de Firma**: Passport verifica la firma del token con la clave pública correspondiente al `kid`
4. **Validación de Claims**: Passport valida automáticamente `exp`, `iss`, y `aud`
5. **Extracción de JTI**: Se extrae el `jti` del payload decodificado
6. **Validación de Whitelist**: Se consulta Redis para verificar que el token no ha sido revocado

> [!CAUTION]
> **Paso 6 es CRÍTICO**. Incluso si la firma es válida, el token puede estar revocado (logout, cambio de contraseña, etc.).

---

## Implementación en NestJS

### 1. Instalación de Dependencias

```bash
npm install @nestjs/jwt @nestjs/passport passport passport-jwt jwks-rsa
npm install @nestjs/cache-manager cache-manager-ioredis-yet
npm install -D @types/passport-jwt
```

### 2. Configuración de Variables de Entorno

```env
# .env
# URL del servicio de autenticación
AUTH_SERVICE_URL=http://localhost:3031

# JWT Configuration
JWT_ISSUER=user-auth-service
JWT_AUDIENCE=internal-services

# Redis Configuration (para validación de whitelist)
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_USERNAME=your_username
REDIS_PASSWORD=your_password
REDIS_DB=0
```

### 3. Módulo de Redis

```typescript
// src/redis/redis.module.ts
import { CacheModule } from '@nestjs/cache-manager';
import { Module, Global } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { redisStore } from 'cache-manager-ioredis-yet';

/**
 * Módulo Global de Redis
 * 
 * Proporciona acceso a Redis para validación de whitelist de tokens.
 */
@Global()
@Module({
  imports: [
    CacheModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: async (configService: ConfigService) => ({
        store: await redisStore({
          host: configService.get<string>('REDIS_HOST'),
          port: configService.get<number>('REDIS_PORT', 6379),
          username: configService.get<string>('REDIS_USERNAME'),
          password: configService.get<string>('REDIS_PASSWORD'),
          db: configService.get<number>('REDIS_DB', 0),
          
          // TTL por defecto: 5 minutos
          ttl: 300,
          
          // Configuración de reconexión
          retryStrategy: (times: number) => {
            const delay = Math.min(times * 50, 2000);
            return delay;
          },
          
          enableReadyCheck: true,
          maxRetriesPerRequest: 3,
        }),
      }),
      isGlobal: true,
    }),
  ],
  exports: [CacheModule],
})
export class RedisModule {}
```

### 4. Servicio de Validación de Tokens

```typescript
// src/auth/services/token-validator.service.ts
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Injectable, Inject, Logger } from '@nestjs/common';
import { Cache } from 'cache-manager';

/**
 * Estructura de datos del token en Redis
 */
interface TokenData {
  userId: string;
  username: string;
  email: string;
  role: string;
  exp: number;
}

/**
 * Servicio para validar tokens contra la whitelist de Redis
 */
@Injectable()
export class TokenValidatorService {
  private readonly logger = new Logger(TokenValidatorService.name);
  private readonly ACCESS_TOKEN_PREFIX = 'token:access:';

  constructor(@Inject(CACHE_MANAGER) private cacheManager: Cache) {}

  /**
   * Verifica si un token está en la whitelist de Redis
   * 
   * @param jti - ID único del token (claim jti)
   * @returns true si el token es válido, false si está revocado o expirado
   */
  async isTokenValid(jti: string): Promise<boolean> {
    const key = this.getAccessTokenKey(jti);

    try {
      const value = await this.cacheManager.get(key);
      return value !== undefined && value !== null;
    } catch (error) {
      this.logger.error(`Error al validar token: ${jti}`, error);
      // En caso de error de Redis, rechazar por seguridad
      return false;
    }
  }

  /**
   * Obtiene información completa del token desde Redis
   * 
   * @param jti - ID único del token
   * @returns Datos del token o null si no existe
   */
  async getTokenInfo(jti: string): Promise<TokenData | null> {
    const key = this.getAccessTokenKey(jti);

    try {
      const data = await this.cacheManager.get<string>(key);
      
      if (!data) {
        return null;
      }

      return JSON.parse(data) as TokenData;
    } catch (error) {
      this.logger.error(`Error al obtener info del token: ${jti}`, error);
      return null;
    }
  }

  /**
   * Genera la clave de Redis para un access token
   */
  private getAccessTokenKey(jti: string): string {
    return `${this.ACCESS_TOKEN_PREFIX}${jti}`;
  }
}
```

### 5. Interfaz del Payload JWT

```typescript
// src/auth/interfaces/jwt-payload.interface.ts

/**
 * Estructura del payload del JWT
 */
export interface JwtPayload {
  /** ID único del usuario */
  sub: string;
  
  /** ID único del token (para whitelist) */
  jti: string;
  
  /** Timestamp de emisión */
  iat: number;
  
  /** Timestamp de expiración */
  exp: number;
  
  /** Emisor del token */
  iss: string;
  
  /** Audiencia del token */
  aud: string;
  
  /** Nombre de usuario */
  username: string;
  
  /** Email del usuario */
  email?: string;
  
  /** Rol del usuario */
  role?: string;
}
```

### 6. Interfaz del Usuario en Request

```typescript
// src/auth/interfaces/request-user.interface.ts

/**
 * Estructura del usuario adjuntado al request después de autenticación
 */
export interface RequestUser {
  /** ID del usuario */
  userId: string;
  
  /** Nombre de usuario */
  username: string;
  
  /** Email del usuario */
  email: string;
  
  /** Rol del usuario */
  role: string;
  
  /** ID del token (para operaciones como logout) */
  jti: string;
  
  /** Timestamp de expiración del token */
  exp: number;
}
```

### 7. Estrategia JWT con JWKS

```typescript
// src/auth/strategies/jwt.strategy.ts
import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { passportJwtSecret } from 'jwks-rsa';

import { JwtPayload } from '../interfaces/jwt-payload.interface';
import { RequestUser } from '../interfaces/request-user.interface';
import { TokenValidatorService } from '../services/token-validator.service';

/**
 * Estrategia de autenticación JWT con validación JWKS y whitelist
 * 
 * FLUJO:
 * 1. Passport extrae el token del header Authorization
 * 2. Obtiene la clave pública desde el endpoint JWKS (con caché)
 * 3. Verifica la firma del token con la clave pública
 * 4. Valida claims estándar (exp, iss, aud)
 * 5. Llama a validate() con el payload decodificado
 * 6. validate() consulta la whitelist en Redis
 * 7. Si todo es válido, retorna el usuario para request.user
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  private readonly logger = new Logger(JwtStrategy.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly tokenValidatorService: TokenValidatorService,
  ) {
    const authServiceUrl = configService.get<string>('AUTH_SERVICE_URL', 'http://localhost:3031');
    const jwksUri = `${authServiceUrl}/.well-known/jwks.json`;

    super({
      // Extraer token del header Authorization: Bearer <token>
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      
      // No ignorar expiración (validar automáticamente)
      ignoreExpiration: false,
      
      // Obtener clave pública dinámicamente desde JWKS
      secretOrKeyProvider: passportJwtSecret({
        cache: true, // Cachear claves públicas
        rateLimit: true, // Limitar requests al endpoint JWKS
        jwksRequestsPerMinute: 5, // Máximo 5 requests/minuto
        jwksUri, // URL del endpoint JWKS
      }),
      
      // Solo aceptar algoritmo RS256
      algorithms: ['RS256'],
      
      // Validar emisor del token
      issuer: configService.get<string>('JWT_ISSUER', 'user-auth-service'),
      
      // Validar audiencia del token
      audience: configService.get<string>('JWT_AUDIENCE', 'internal-services'),
    });

    this.logger.log(`JWT Strategy configurada con JWKS URI: ${jwksUri}`);
  }

  /**
   * Valida el payload del JWT después de verificar firma y claims
   * 
   * Este método se llama automáticamente por Passport después de:
   * - Verificar la firma del token con la clave pública
   * - Validar exp, iss, aud
   * 
   * @param payload - Payload del JWT ya verificado
   * @returns Datos del usuario para adjuntar a request.user
   * @throws UnauthorizedException si el token está revocado
   */
  async validate(payload: JwtPayload): Promise<RequestUser> {
    // CRÍTICO: Validar que el token esté en la whitelist de Redis
    const isValid = await this.tokenValidatorService.isTokenValid(payload.jti);

    if (!isValid) {
      this.logger.warn(`Token revocado o expirado usado: ${payload.jti}`);
      throw new UnauthorizedException('Token revocado o expirado');
    }

    // Token válido - retornar datos del usuario
    return {
      userId: payload.sub,
      username: payload.username,
      email: payload.email || '',
      role: payload.role || '',
      jti: payload.jti,
      exp: payload.exp,
    };
  }
}
```

### 8. Módulo de Autenticación

```typescript
// src/auth/auth.module.ts
import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule } from '@nestjs/config';

import { JwtStrategy } from './strategies/jwt.strategy';
import { TokenValidatorService } from './services/token-validator.service';
import { RedisModule } from '../redis/redis.module';

/**
 * Módulo de autenticación
 * 
 * Proporciona:
 * - Estrategia JWT con validación JWKS
 * - Servicio de validación de tokens en Redis
 * - Guards de autenticación
 */
@Module({
  imports: [
    ConfigModule,
    RedisModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.register({}), // Sin secreto - se usa JWKS
  ],
  providers: [
    JwtStrategy,
    TokenValidatorService,
  ],
  exports: [
    PassportModule,
    TokenValidatorService,
  ],
})
export class AuthModule {}
```

### 9. Importar en App Module

```typescript
// src/app.module.ts
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from './auth/auth.module';
import { RedisModule } from './redis/redis.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    RedisModule,
    AuthModule,
    // ... otros módulos
  ],
})
export class AppModule {}
```

---

## Decoradores y Guards

### 1. Decorador para Obtener Usuario

```typescript
// src/auth/decorators/get-user.decorator.ts
import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { RequestUser } from '../interfaces/request-user.interface';

/**
 * Decorador para obtener el usuario autenticado del request
 * 
 * Uso:
 * @Get('profile')
 * @UseGuards(JwtAuthGuard)
 * getProfile(@GetUser() user: RequestUser) {
 *   return user;
 * }
 */
export const GetUser = createParamDecorator(
  (data: keyof RequestUser | undefined, ctx: ExecutionContext): RequestUser | any => {
    const request = ctx.switchToHttp().getRequest();
    const user = request.user;

    // Si se especifica un campo, retornar solo ese campo
    return data ? user?.[data] : user;
  },
);
```

### 2. Guard de Autenticación JWT

```typescript
// src/auth/guards/jwt-auth.guard.ts
import { Injectable, ExecutionContext } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Observable } from 'rxjs';

/**
 * Guard de autenticación JWT
 * 
 * Usa la estrategia JWT configurada para validar tokens.
 * 
 * Uso:
 * @UseGuards(JwtAuthGuard)
 */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  canActivate(context: ExecutionContext): boolean | Promise<boolean> | Observable<boolean> {
    return super.canActivate(context);
  }
}
```

### 3. Decorador de Roles (Opcional)

```typescript
// src/auth/decorators/roles.decorator.ts
import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'roles';

/**
 * Decorador para especificar roles requeridos
 * 
 * Uso:
 * @Roles('admin', 'manager')
 * @UseGuards(JwtAuthGuard, RolesGuard)
 */
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);
```

### 4. Guard de Roles (Opcional)

```typescript
// src/auth/guards/roles.guard.ts
import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { RequestUser } from '../interfaces/request-user.interface';

/**
 * Guard para validar roles de usuario
 * 
 * Debe usarse después de JwtAuthGuard
 * 
 * Uso:
 * @Roles('admin')
 * @UseGuards(JwtAuthGuard, RolesGuard)
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles) {
      return true; // No hay roles requeridos
    }

    const request = context.switchToHttp().getRequest();
    const user: RequestUser = request.user;

    return requiredRoles.some((role) => user.role === role);
  }
}
```

### 5. Uso en Controladores

```typescript
// src/example/example.controller.ts
import { Controller, Get, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { GetUser } from '../auth/decorators/get-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { RequestUser } from '../auth/interfaces/request-user.interface';

@Controller('example')
export class ExampleController {
  
  /**
   * Endpoint protegido - requiere autenticación
   */
  @Get('protected')
  @UseGuards(JwtAuthGuard)
  getProtectedResource(@GetUser() user: RequestUser) {
    return {
      message: 'Acceso autorizado',
      user: {
        userId: user.userId,
        username: user.username,
        email: user.email,
        role: user.role,
      },
    };
  }

  /**
   * Endpoint protegido - requiere autenticación y rol específico
   */
  @Get('admin')
  @Roles('admin', 'manager')
  @UseGuards(JwtAuthGuard, RolesGuard)
  getAdminResource(@GetUser() user: RequestUser) {
    return {
      message: 'Acceso de administrador autorizado',
      user: user.username,
    };
  }

  /**
   * Obtener solo el userId del usuario autenticado
   */
  @Get('user-id')
  @UseGuards(JwtAuthGuard)
  getUserId(@GetUser('userId') userId: string) {
    return { userId };
  }
}
```

---

## Manejo de Errores

### Errores Comunes

| Error | Causa | Solución |
|-------|-------|----------|
| `invalid signature` | Firma no válida | Verificar URL del endpoint JWKS |
| `jwt expired` | Token expirado | Solicitar nuevo token con refresh token |
| `invalid token` | Token malformado | Verificar formato del token |
| `kid not found` | `kid` no existe en JWKS | Actualizar caché de JWKS o verificar rotación de claves |
| `invalid issuer` | `iss` no coincide | Verificar variable `JWT_ISSUER` |
| `invalid audience` | `aud` no coincide | Verificar variable `JWT_AUDIENCE` |
| `token revoked` | No está en whitelist | Token fue revocado (logout) |
| `JWKS endpoint unreachable` | Servicio de auth caído | Verificar conectividad con `AUTH_SERVICE_URL` |

### Exception Filter Personalizado

```typescript
// src/common/filters/auth-exception.filter.ts
import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  UnauthorizedException,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';

/**
 * Filtro para manejar excepciones de autenticación
 */
@Catch(UnauthorizedException)
export class AuthExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(AuthExceptionFilter.name);

  catch(exception: UnauthorizedException, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest();

    const status = exception.getStatus();
    const exceptionResponse = exception.getResponse();

    // Log del intento de acceso no autorizado
    this.logger.warn(`Acceso no autorizado: ${request.method} ${request.url}`, {
      ip: request.ip,
      userAgent: request.headers['user-agent'],
    });

    // Respuesta estandarizada
    response.status(status).json({
      statusCode: status,
      timestamp: new Date().toISOString(),
      path: request.url,
      error: 'Unauthorized',
      message: typeof exceptionResponse === 'string' 
        ? exceptionResponse 
        : (exceptionResponse as any).message || 'Token inválido o expirado',
    });
  }
}
```

### Uso del Exception Filter

```typescript
// src/main.ts
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { AuthExceptionFilter } from './common/filters/auth-exception.filter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  
  // Aplicar filtro globalmente
  app.useGlobalFilters(new AuthExceptionFilter());
  
  await app.listen(3000);
}
bootstrap();
```

---

## Mejores Prácticas

### 1. Caché de JWKS

> [!IMPORTANT]
> La librería `jwks-rsa` cachea automáticamente las claves públicas por 1 hora.

```typescript
// ✅ CORRECTO - Configuración con caché
secretOrKeyProvider: passportJwtSecret({
  cache: true, // Habilitar caché
  cacheMaxAge: 3600000, // 1 hora en milisegundos
  jwksRequestsPerMinute: 5, // Limitar requests
  jwksUri: 'http://auth-service:3031/.well-known/jwks.json'
}),

// ❌ INCORRECTO - Sin caché
secretOrKeyProvider: passportJwtSecret({
  cache: false, // No cachear
  jwksUri: 'http://auth-service:3031/.well-known/jwks.json'
}),
```

### 2. Validación de Whitelist

> [!CAUTION]
> **NUNCA** omitir la validación de whitelist en el método `validate()` de la estrategia.

```typescript
// ✅ CORRECTO
async validate(payload: JwtPayload): Promise<RequestUser> {
  const isValid = await this.tokenValidatorService.isTokenValid(payload.jti);
  if (!isValid) {
    throw new UnauthorizedException('Token revocado');
  }
  return { ...user };
}

// ❌ INCORRECTO
async validate(payload: JwtPayload): Promise<RequestUser> {
  // Omitir validación de whitelist
  return { ...user };
}
```

### 3. Manejo de Errores de Redis

```typescript
// ✅ CORRECTO - Rechazar en caso de error
async isTokenValid(jti: string): Promise<boolean> {
  try {
    const value = await this.cacheManager.get(key);
    return value !== undefined && value !== null;
  } catch (error) {
    this.logger.error(`Error de Redis: ${error.message}`);
    return false; // Rechazar por seguridad
  }
}

// ❌ INCORRECTO - Permitir en caso de error
async isTokenValid(jti: string): Promise<boolean> {
  try {
    const value = await this.cacheManager.get(key);
    return value !== undefined && value !== null;
  } catch (error) {
    return true; // ¡PELIGROSO!
  }
}
```

### 4. Variables de Entorno

```typescript
// ✅ CORRECTO - Usar ConfigService
constructor(private readonly configService: ConfigService) {
  const authUrl = this.configService.get<string>('AUTH_SERVICE_URL');
}

// ❌ INCORRECTO - Hardcodear valores
constructor() {
  const authUrl = 'http://localhost:3031'; // No hacer esto
}
```

### 5. Logs de Seguridad

```typescript
// ✅ CORRECTO - Log de eventos de seguridad sin exponer tokens
this.logger.warn(`Token revocado usado: ${jti} por IP: ${request.ip}`);

// ❌ INCORRECTO - Exponer token completo
this.logger.error(`Token inválido: ${token}`); // No loguear el token
```

### 6. Tipado Fuerte

```typescript
// ✅ CORRECTO - Usar interfaces tipadas
@Get('profile')
@UseGuards(JwtAuthGuard)
getProfile(@GetUser() user: RequestUser) {
  return user;
}

// ❌ INCORRECTO - Usar any
@Get('profile')
@UseGuards(JwtAuthGuard)
getProfile(@GetUser() user: any) {
  return user;
}
```

### 7. Guards en Orden Correcto

```typescript
// ✅ CORRECTO - JwtAuthGuard primero, luego RolesGuard
@UseGuards(JwtAuthGuard, RolesGuard)

// ❌ INCORRECTO - Orden invertido
@UseGuards(RolesGuard, JwtAuthGuard)
```

---

## Testing

### 1. Mock de JwtStrategy

```typescript
// test/mocks/jwt-strategy.mock.ts
import { RequestUser } from '../../src/auth/interfaces/request-user.interface';

export const mockJwtStrategy = {
  validate: jest.fn((payload): RequestUser => ({
    userId: payload.sub,
    username: payload.username,
    email: payload.email,
    role: payload.role,
    jti: payload.jti,
    exp: payload.exp,
  })),
};
```

### 2. Mock de TokenValidatorService

```typescript
// test/mocks/token-validator.mock.ts
export const mockTokenValidatorService = {
  isTokenValid: jest.fn().mockResolvedValue(true),
  getTokenInfo: jest.fn().mockResolvedValue({
    userId: 'test-user-id',
    username: 'testuser',
    email: 'test@example.com',
    role: 'user',
    exp: Math.floor(Date.now() / 1000) + 3600,
  }),
};
```

### 3. Test de Controlador con Autenticación

```typescript
// src/example/example.controller.spec.ts
import { Test, TestingModule } from '@nestjs/testing';
import { ExampleController } from './example.controller';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RequestUser } from '../auth/interfaces/request-user.interface';

describe('ExampleController', () => {
  let controller: ExampleController;

  const mockUser: RequestUser = {
    userId: 'test-user-id',
    username: 'testuser',
    email: 'test@example.com',
    role: 'user',
    jti: 'test-jti',
    exp: Math.floor(Date.now() / 1000) + 3600,
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ExampleController],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: jest.fn(() => true) })
      .compile();

    controller = module.get<ExampleController>(ExampleController);
  });

  it('should return protected resource', () => {
    const result = controller.getProtectedResource(mockUser);
    expect(result).toHaveProperty('message');
    expect(result.user.userId).toBe(mockUser.userId);
  });
});
```

### 4. Test E2E con Autenticación

```typescript
// test/app.e2e-spec.ts
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';

describe('AppController (e2e)', () => {
  let app: INestApplication;
  let validToken: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    // Obtener token válido del servicio de autenticación
    // (En pruebas reales, usar un token de prueba o mock)
    validToken = 'eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9...';
  });

  it('/example/protected (GET) - con token válido', () => {
    return request(app.getHttpServer())
      .get('/example/protected')
      .set('Authorization', `Bearer ${validToken}`)
      .expect(200)
      .expect((res) => {
        expect(res.body).toHaveProperty('message');
        expect(res.body).toHaveProperty('user');
      });
  });

  it('/example/protected (GET) - sin token', () => {
    return request(app.getHttpServer())
      .get('/example/protected')
      .expect(401);
  });

  afterAll(async () => {
    await app.close();
  });
});
```

---

## Referencias

- [RFC 7519 - JSON Web Token (JWT)](https://tools.ietf.org/html/rfc7519)
- [RFC 7517 - JSON Web Key (JWK)](https://tools.ietf.org/html/rfc7517)
- [NestJS Authentication](https://docs.nestjs.com/security/authentication)
- [Passport JWT Strategy](http://www.passportjs.org/packages/passport-jwt/)
- [jwks-rsa Documentation](https://github.com/auth0/node-jwks-rsa)

---

## Documentación Relacionada

- [REDIS_WHITELIST_DOCUMENTATION.md](./REDIS_WHITELIST_DOCUMENTATION.md) - Validación de tokens en Redis con whitelist
