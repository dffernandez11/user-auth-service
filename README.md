# User Auth Service

**Microservicio de Autenticación y Gestión de Usuarios**  
*EMTEL S.A. E.S.P. - Infraestructura de Telecomunicaciones*

---

## 📋 Tabla de Contenidos

- [Descripción General](#-descripción-general)
- [Arquitectura del Sistema](#-arquitectura-del-sistema)
- [Tecnologías Utilizadas](#-tecnologías-utilizadas)
- [Módulos del Sistema](#-módulos-del-sistema)
- [Flujos de Autenticación](#-flujos-de-autenticación)
- [API Endpoints](#-api-endpoints)
- [Modelos de Datos](#-modelos-de-datos)
- [Seguridad](#-seguridad)
- [Configuración](#-configuración)
- [Despliegue](#-despliegue)
- [Desarrollo](#-desarrollo)

---

## 🎯 Descripción General

El **User Auth Service** es un microservicio especializado en la autenticación y gestión de usuarios para la infraestructura de telecomunicaciones de EMTEL S.A. E.S.P. Proporciona un sistema robusto de autenticación con verificación de dos factores (2FA), gestión de sesiones, y control de acceso basado en roles.

### Características Principales

- ✅ **Autenticación con 2FA**: Verificación de dos factores mediante códigos OTP enviados por correo
- ✅ **Gestión de Tokens JWT**: Tokens firmados con RSA256 (asimétrico) con rotación automática
- ✅ **Gestión de Sesiones**: Control completo de sesiones activas por usuario
- ✅ **Reseteo de Contraseña**: Flujo seguro con códigos OTP de un solo uso
- ✅ **Control de Acceso**: Sistema de roles (SuperUsuario, Administrador, Consultor)
- ✅ **Whitelist de Tokens**: Validación de tokens mediante Redis para revocación instantánea
- ✅ **Rate Limiting**: Protección contra ataques de fuerza bruta
- ✅ **Mensajería Asíncrona**: Integración con RabbitMQ para notificaciones por correo

---

## 🏗️ Arquitectura del Sistema

El **User Auth Service** está construido con NestJS siguiendo una **arquitectura modular, orientada a microservicios y basada en eventos**. El diseño implementa patrones de seguridad robustos, separación de responsabilidades y alta escalabilidad.

### Diagrama de Arquitectura General

```mermaid
graph TB;
    subgraph "Capa de Cliente"
        CLIENT[Aplicación Web/Móvil]
    end
    
    subgraph "Capa de Seguridad"
        HELMET[Helmet<br/>Security Headers]
        CORS[CORS<br/>Origin Control]
        THROTTLE[Rate Limiter<br/>10 req/min]
    end
    
    subgraph "User Auth Service - NestJS"
        subgraph "API Layer"
            GATEWAY[API Gateway<br/>Express + Validation]
            SWAGGER[Swagger Docs<br/>/api/v1/docs]
        end
        
        subgraph "Business Logic Layer"
            AUTH[Auth Module<br/>Login, 2FA, Tokens]
            USER[User Module<br/>CRUD, Profiles]
            COMMON[Common Module<br/>Encryption, Utils]
        end
        
        subgraph "Service Layer"
            TOKEN_SVC[Token Service<br/>JWT RS256]
            SESSION_SVC[Session Service<br/>Active Sessions]
            TWOFA_SVC[2FA Service<br/>OTP Generation]
            PASS_SVC[Password Service<br/>Reset, Change]
            JWKS_SVC[JWKS Service<br/>Public Keys]
        end
        
        subgraph "Integration Layer"
            RABBITMQ_MOD[RabbitMQ Module<br/>Event Publisher]
            REDIS_MOD[Redis Module<br/>Cache Manager]
        end
        
        subgraph "Security Layer"
            JWT_GUARD[JWT Guard<br/>Token Validation]
            ROLES_GUARD[Roles Guard<br/>RBAC]
            JWT_STRATEGY[JWT Strategy<br/>Passport]
        end
        
        subgraph "Background Jobs"
            WORKERS[Workers Module<br/>Scheduled Tasks]
        end
    end
    
    subgraph "Capa de Datos"
        subgraph "Base de Datos"
            POSTGRES[(PostgreSQL<br/>Users, Contracts)]
        end
        
        subgraph "Cache Distribuida"
            REDIS[(Redis<br/>Tokens, Sessions, 2FA)]
        end
    end
    
    subgraph "Capa de Mensajería"
        RABBITMQ[RabbitMQ<br/>Message Broker]
        EMAIL_SVC[Email Service<br/>Notifications]
    end
    
    %% Flujo de Requests
    CLIENT -->|HTTPS| HELMET
    HELMET --> CORS
    CORS --> THROTTLE
    THROTTLE --> GATEWAY
    
    %% API Gateway
    GATEWAY --> SWAGGER
    GATEWAY --> AUTH
    GATEWAY --> USER
    
    %% Auth Module
    AUTH --> TOKEN_SVC
    AUTH --> SESSION_SVC
    AUTH --> TWOFA_SVC
    AUTH --> PASS_SVC
    AUTH --> JWT_GUARD
    AUTH --> ROLES_GUARD
    
    %% User Module
    USER --> COMMON
    USER --> JWT_GUARD
    USER --> ROLES_GUARD
    
    %% Guards
    JWT_GUARD --> JWT_STRATEGY
    JWT_STRATEGY --> TOKEN_SVC
    
    %% Services to Infrastructure
    TOKEN_SVC --> REDIS_MOD
    SESSION_SVC --> REDIS_MOD
    TWOFA_SVC --> REDIS_MOD
    PASS_SVC --> REDIS_MOD
    JWKS_SVC --> GATEWAY
    
    %% Modules to Infrastructure
    REDIS_MOD --> REDIS
    AUTH --> POSTGRES
    USER --> POSTGRES
    
    %% Event Publishing
    AUTH --> RABBITMQ_MOD
    USER --> RABBITMQ_MOD
    RABBITMQ_MOD --> RABBITMQ
    RABBITMQ --> EMAIL_SVC
    
    %% Workers
    WORKERS --> SESSION_SVC
    WORKERS --> REDIS_MOD
    
    %% Estilos
    style CLIENT fill:#E3F2FD,stroke:#1976D2,stroke-width:3px
    style GATEWAY fill:#C8E6C9,stroke:#388E3C,stroke-width:3px
    style AUTH fill:#BBDEFB,stroke:#1976D2,stroke-width:2px
    style USER fill:#BBDEFB,stroke:#1976D2,stroke-width:2px
    style REDIS fill:#FFCDD2,stroke:#C62828,stroke-width:3px
    style POSTGRES fill:#B2DFDB,stroke:#00796B,stroke-width:3px
    style RABBITMQ fill:#FFE0B2,stroke:#E65100,stroke-width:3px
    style EMAIL_SVC fill:#F0F4C3,stroke:#827717,stroke-width:2px
    style HELMET fill:#FFE082,stroke:#F57C00,stroke-width:2px
    style CORS fill:#FFE082,stroke:#F57C00,stroke-width:2px
    style THROTTLE fill:#FFE082,stroke:#F57C00,stroke-width:2px
    style JWT_GUARD fill:#CE93D8,stroke:#7B1FA2,stroke-width:2px
    style ROLES_GUARD fill:#CE93D8,stroke:#7B1FA2,stroke-width:2px
```

### Patrones Arquitectónicos Implementados

#### 1. **Arquitectura en Capas (Layered Architecture)**

El servicio está organizado en capas bien definidas:

- **Capa de Seguridad**: Helmet, CORS, Rate Limiting
- **Capa de API**: Gateway, validación, documentación Swagger
- **Capa de Lógica de Negocio**: Módulos Auth y User
- **Capa de Servicios**: Servicios especializados (Token, Session, 2FA)
- **Capa de Integración**: Redis, RabbitMQ
- **Capa de Datos**: PostgreSQL, Redis

#### 2. **Arquitectura Orientada a Eventos (Event-Driven)**

Utiliza RabbitMQ para comunicación asíncrona:

- **Eventos Publicados**: Usuario creado, 2FA, reseteo de contraseña
- **Desacoplamiento**: El servicio no depende del Email Service
- **Resiliencia**: Reintentos automáticos en caso de fallo
- **Escalabilidad**: Procesamiento asíncrono de notificaciones

#### 3. **Patrón Repository**

Implementado con TypeORM:

- **Abstracción de Datos**: Entidades separadas de la lógica de negocio
- **Inyección de Dependencias**: Repositorios inyectados en servicios
- **Testabilidad**: Fácil mockeo de repositorios

#### 4. **Patrón Strategy (Passport)**

Para autenticación flexible:

- **JWT Strategy**: Validación de tokens con clave pública RSA
- **Extensibilidad**: Fácil agregar nuevas estrategias (OAuth, SAML)

#### 5. **Patrón Decorator**

Guards y decoradores personalizados:

- **@Roles()**: Control de acceso basado en roles
- **@GetUser()**: Extracción de usuario del request
- **@Match()**: Validación de campos coincidentes

#### 6. **Cache-Aside Pattern**

Gestión de cache con Redis:

- **Whitelist de Tokens**: Validación rápida sin consultar BD
- **Códigos 2FA**: Almacenamiento temporal con TTL
- **Sesiones**: Información de sesión en memoria

### Componentes Principales

| Componente | Descripción | Tecnología | Puerto |
|------------|-------------|------------|--------|
| **API Gateway** | Punto de entrada HTTP con validación, CORS y rate limiting | NestJS + Express | 3031 |
| **Auth Module** | Autenticación, tokens JWT, 2FA y gestión de sesiones | Passport + JWT | - |
| **User Module** | CRUD de usuarios y gestión de perfiles | TypeORM | - |
| **Redis Module** | Cache distribuida para tokens, sesiones y códigos 2FA | Redis + IORedis | 6379 |
| **RabbitMQ Module** | Publicación de eventos para notificaciones por correo | AMQP | 5672 |
| **Workers Module** | Tareas programadas y limpieza de cache | @nestjs/schedule | - |
| **PostgreSQL** | Base de datos relacional para usuarios y contratos | PostgreSQL 16 | 5432 |

### Flujo de Datos

#### Flujo de Autenticación

1. **Cliente** → Envía credenciales
2. **Security Layer** → Valida origen, rate limit
3. **API Gateway** → Valida formato de datos
4. **Auth Module** → Valida credenciales en PostgreSQL
5. **2FA Service** → Genera código OTP
6. **Redis** → Almacena código (TTL: 5min)
7. **RabbitMQ** → Publica evento de 2FA
8. **Email Service** → Envía código por correo
9. **Cliente** → Envía código 2FA
10. **Token Service** → Genera tokens JWT (RS256)
11. **Redis** → Registra tokens en whitelist
12. **Session Service** → Crea sesión
13. **Cliente** → Recibe tokens

#### Flujo de Validación de Tokens

1. **Cliente** → Request con Authorization header
2. **JWT Guard** → Intercepta request
3. **JWT Strategy** → Verifica firma con clave pública
4. **Token Service** → Valida en whitelist de Redis
5. **Request** → Continúa si token válido

### Seguridad por Capas (Defense in Depth)

```mermaid
graph LR
    A[Cliente] -->|1. HTTPS| B[Helmet Headers]
    B -->|2. Origin Check| C[CORS]
    C -->|3. Rate Limit| D[Throttler]
    D -->|4. DTO Validation| E[ValidationPipe]
    E -->|5. JWT Signature| F[JWT Strategy]
    F -->|6. Whitelist Check| G[Redis]
    G -->|7. Role Check| H[RolesGuard]
    H -->|8. Business Logic| I[Service Layer]
    
    style A fill:#E3F2FD
    style B fill:#FFE082
    style C fill:#FFE082
    style D fill:#FFE082
    style E fill:#C8E6C9
    style F fill:#CE93D8
    style G fill:#FFCDD2
    style H fill:#CE93D8
    style I fill:#BBDEFB
```

### Escalabilidad y Alta Disponibilidad

#### Escalabilidad Horizontal

- ✅ **Stateless**: Tokens JWT permiten múltiples instancias
- ✅ **Cache Distribuida**: Redis compartido entre instancias
- ✅ **Load Balancer**: Compatible con balanceadores de carga
- ✅ **Sesiones Centralizadas**: Gestión de sesiones en Redis

#### Alta Disponibilidad

- ✅ **Health Checks**: Endpoint `/api/v1/health`
- ✅ **Graceful Shutdown**: Manejo de señales con dumb-init
- ✅ **Retry Logic**: Reintentos en RabbitMQ y Redis
- ✅ **Circuit Breaker**: Protección contra fallos en cascada

#### Monitoreo

- ✅ **Logs Estructurados**: Logger de NestJS
- ✅ **Métricas**: Rate limiting, sesiones activas
- ✅ **Trazabilidad**: Event IDs en RabbitMQ

---

## 🛠️ Tecnologías Utilizadas


### Framework y Runtime
- **Node.js** v20+ (LTS)
- **NestJS** v11 - Framework progresivo para aplicaciones Node.js
- **TypeScript** v5.7 - Tipado estático

### Base de Datos y ORM
- **PostgreSQL** v16 - Base de datos relacional
- **TypeORM** v0.3 - ORM para TypeScript/JavaScript

### Autenticación y Seguridad
- **Passport** v0.7 - Middleware de autenticación
- **passport-jwt** v4.0 - Estrategia JWT para Passport
- **@nestjs/jwt** v11 - Módulo JWT de NestJS
- **bcrypt** v6.0 - Hash de contraseñas
- **Helmet** v8.1 - Seguridad HTTP headers

### Cache y Sesiones
- **Redis** v5.8 (IORedis) - Cache distribuida
- **cache-manager** v7.2 - Gestión de cache
- **cache-manager-ioredis-yet** v2.1 - Store de Redis para cache-manager

### Mensajería
- **@golevelup/nestjs-rabbitmq** v6.0 - Cliente RabbitMQ para NestJS
- **amqplib** v0.10 - Cliente AMQP

### Validación y Documentación
- **class-validator** v0.14 - Validación de DTOs
- **class-transformer** v0.5 - Transformación de objetos
- **@nestjs/swagger** v11.2 - Documentación OpenAPI/Swagger
- **Joi** v17.13 - Validación de variables de entorno

### Utilidades
- **@nestjs/throttler** v6.4 - Rate limiting
- **@nestjs/schedule** v6.0 - Tareas programadas (cron jobs)
- **dotenv** v16.5 - Variables de entorno

---

## 📦 Módulos del Sistema

### 1. Auth Module (Autenticación)

**Ubicación**: `src/auth/`

Módulo principal de autenticación que gestiona todo el ciclo de vida de la autenticación de usuarios.

#### Responsabilidades

- Autenticación con verificación 2FA
- Generación y validación de tokens JWT (RS256)
- Gestión de sesiones de usuario
- Reseteo y cambio de contraseñas
- Publicación de claves públicas (JWKS)

#### Componentes

##### Controllers

| Controller | Ruta Base | Descripción |
|------------|-----------|-------------|
| **AuthController** | `/api/v1/auth` | Endpoints de autenticación y gestión de contraseñas |
| **JwksController** | `/api/v1/.well-known/jwks.json` | Publicación de claves públicas JWT |

##### Services

| Service | Responsabilidad |
|---------|----------------|
| **AuthService** | Lógica de negocio de autenticación |
| **TokenService** | Generación, validación y revocación de tokens JWT |
| **SessionService** | Gestión del ciclo de vida de sesiones |
| **TwoFACacheService** | Almacenamiento temporal de códigos 2FA |
| **PasswordResetService** | Gestión de tokens de reseteo de contraseña |
| **JwksService** | Generación de JSON Web Key Set |

##### Strategies

| Strategy | Descripción |
|----------|-------------|
| **JwtStrategy** | Validación de tokens JWT con clave pública RSA |

##### Guards

| Guard | Propósito |
|-------|-----------|
| **JwtAuthGuard** | Protección de rutas con autenticación JWT |
| **RolesGuard** | Control de acceso basado en roles |

##### Decorators

| Decorator | Uso |
|-----------|-----|
| **@GetUser()** | Extrae usuario autenticado del request |
| **@Roles()** | Define roles permitidos para un endpoint |
| **@Match()** | Valida que dos campos coincidan (ej: password confirmation) |

---

### 2. User Module (Gestión de Usuarios)

**Ubicación**: `src/user/`

Módulo de gestión de usuarios que proporciona operaciones CRUD y validación de credenciales.

#### Responsabilidades

- Creación de usuarios con contraseñas temporales
- Consulta y actualización de información de usuarios
- Validación de credenciales
- Gestión de contratos y estados de usuario
- Publicación de eventos de usuario creado

#### Flujos del Módulo

##### Flujo de Creación de Usuario

```mermaid
sequenceDiagram
    participant C as Cliente (SuperUsuario)
    participant API as User Controller
    participant Guard as JwtAuthGuard
    participant RG as RolesGuard
    participant US as User Service
    participant ES as EncryptionService
    participant PG as PostgreSQL
    participant MQ as RabbitMQ
    participant Email as Email Service
    
    C->>API: POST /usuarios<br/>{fullName, email, username, phone, role, contractDates}<br/>Authorization: Bearer {token}
    API->>Guard: Validar token JWT
    Guard-->>API: Usuario autenticado
    
    API->>RG: Verificar rol SuperUsuario
    
    alt Usuario no es SuperUsuario
        RG-->>API: Error: Acceso denegado
        API-->>C: 403 Forbidden
    else Usuario es SuperUsuario
        RG-->>API: Acceso permitido
        
        API->>US: create(createUserDto)
        
        Note over US: Validar datos del usuario
        US->>US: Validar email único
        US->>US: Validar username único
        US->>US: Validar fechas de contrato
        
        Note over US,ES: Generar contraseña temporal
        US->>US: Generar contraseña aleatoria<br/>(8 caracteres alfanuméricos)
        US->>ES: hash(temporaryPassword)
        ES-->>US: hashedPassword
        
        Note over US,PG: Crear usuario en base de datos
        US->>PG: INSERT INTO users<br/>(fullName, email, username, password,<br/>phone, role, contractDates, status,<br/>mustChangePassword: true)
        PG-->>US: Usuario creado
        
        Note over US,MQ: Publicar evento de usuario creado
        US->>MQ: Publicar evento user.created<br/>{fullName, email, username, temporaryPassword}
        MQ->>Email: Enviar correo de bienvenida<br/>con contraseña temporal
        
        US-->>API: Usuario creado (sin password)
        API-->>C: 201 Created<br/>{id, fullName, email, username, role, ...}
        
        Note over C: Usuario debe cambiar contraseña<br/>en el primer login
    end
```

##### Flujo de Obtención de Perfil

```mermaid
sequenceDiagram
    participant C as Cliente
    participant API as User Controller
    participant Guard as JwtAuthGuard
    participant Strategy as JwtStrategy
    participant TS as TokenService
    participant Redis as Redis Cache
    participant US as User Service
    participant PG as PostgreSQL
    
    C->>API: GET /usuarios/perfil<br/>Authorization: Bearer {accessToken}
    
    Note over API,Redis: Validación de autenticación
    API->>Guard: Validar token JWT
    Guard->>Strategy: Extraer y validar token
    Strategy->>Strategy: Verificar firma con clave pública RSA
    Strategy->>TS: isAccessTokenValid(jti)
    TS->>Redis: GET token:access:{jti}
    
    alt Token no válido o no en whitelist
        Redis-->>TS: null
        TS-->>Strategy: Token inválido
        Strategy-->>Guard: Error de autenticación
        Guard-->>API: Unauthorized
        API-->>C: 401 Unauthorized
    else Token válido
        Redis-->>TS: Token existe
        TS-->>Strategy: Token válido
        Strategy-->>Guard: Usuario autenticado + userId
        Guard-->>API: Request autorizado
        
        Note over API,PG: Obtener datos del usuario
        API->>US: findOne(userId)
        US->>PG: SELECT * FROM users<br/>WHERE id = userId<br/>(sin campo password)
        PG-->>US: Datos del usuario
        US-->>API: Usuario encontrado
        
        API-->>C: 200 OK<br/>{id, fullName, email, username,<br/>phone, role, status, contractDates}
    end
```

#### Componentes

##### Controller

| Endpoint | Método | Descripción | Roles |
|----------|--------|-------------|-------|
| `POST /usuarios` | POST | Crear nuevo usuario | SuperUsuario |
| `GET /usuarios` | GET | Listar usuarios con filtros | SuperUsuario |
| `GET /usuarios/:id` | GET | Obtener usuario por ID | SuperUsuario |
| `PATCH /usuarios/:id` | PATCH | Actualizar usuario | SuperUsuario |
| `GET /usuarios/perfil` | GET | Obtener perfil del usuario autenticado | Todos |

##### Service

**UserService** - Gestiona todas las operaciones relacionadas con usuarios:

- `create()` - Crea usuario y genera contraseña temporal
- `findOne()` - Busca usuario por ID
- `findAll()` - Lista usuarios con paginación y filtros
- `update()` - Actualiza información de usuario
- `updatePassword()` - Actualiza contraseña hasheada
- `findByIdentifier()` - Busca por email o username
- `validatePassword()` - Valida contraseña con bcrypt

##### Entity

**User Entity** - Modelo de datos de usuario:

```typescript
{
  id: string;              // UUID
  fullName: string;        // Nombre completo
  email: string;           // Email (único)
  username: string;        // Nombre de usuario (único)
  password: string;        // Contraseña hasheada (select: false)
  phone: string;           // Teléfono
  role: UserRole;          // Rol del usuario
  contractStartDate: Date; // Fecha inicio de contrato
  contractEndDate: Date;   // Fecha fin de contrato
  status: UserStatus;      // Estado (Activo/Inactivo)
  createdAt: Date;         // Fecha de creación
  mustChangePassword: boolean; // Requiere cambio de contraseña
  lastPasswordChange: Date;    // Última actualización de contraseña
}
```

##### Enums

```typescript
// Roles de usuario
enum UserRole {
  SuperUser = 'SuperUsuario',
  Administrator = 'Administrador',
  Consultant = 'Consultor'
}

// Estados de usuario
enum UserStatus {
  Active = 'Activo',
  Inactive = 'Inactivo'
}
```

---

### 3. Redis Module (Cache Distribuida)

**Ubicación**: `src/redis/`

Módulo global de cache distribuida usando Redis.

#### Responsabilidades

- Almacenamiento de códigos 2FA (TTL: 5 minutos)
- Whitelist de tokens JWT (TTL automático según expiración)
- Gestión de sesiones de usuario
- Almacenamiento de tokens de reseteo de contraseña

#### Configuración

```typescript
{
  host: process.env.REDIS_HOST,
  port: process.env.REDIS_PORT || 6379,
  username: process.env.REDIS_USERNAME,
  password: process.env.REDIS_PASSWORD,
  db: process.env.REDIS_DB || 0,
  ttl: 300, // 5 minutos por defecto
  retryStrategy: exponential backoff,
  maxRetriesPerRequest: 3
}
```

#### Estructura de Claves

| Prefijo | Propósito | TTL | Ejemplo |
|---------|-----------|-----|---------|
| `token:access:` | Access tokens válidos | Igual a JWT exp | `token:access:uuid-v4` |
| `token:refresh:` | Refresh tokens válidos | 7 días | `token:refresh:uuid-v4` |
| `session:` | Información de sesión | Igual a access token | `session:uuid-v4` |
| `user:sessions:` | Lista de sesiones por usuario | 7 días | `user:sessions:user-id` |
| `2fa:` | Códigos de verificación 2FA | 5 minutos | `2fa:user-id` |
| `password-reset:otp:` | Códigos OTP para reseteo | 10 minutos | `password-reset:otp:user-id` |
| `password-reset:token:` | Tokens de reseteo | 15 minutos | `password-reset:token:token-value` |

---

### 4. RabbitMQ Module (Mensajería)

**Ubicación**: `src/rabbitmq/`

Módulo de mensajería asíncrona para comunicación con otros microservicios.

#### Responsabilidades

- Publicación de eventos de usuario creado
- Publicación de códigos 2FA
- Publicación de tokens de reseteo de contraseña
- Publicación de notificaciones de cambio de contraseña
- Reintentos automáticos en caso de fallo

#### Eventos Publicados

| Evento | Routing Key | Payload | Consumidor |
|--------|-------------|---------|------------|
| **Usuario Creado** | `email.user.created` | fullName, email, username, password | Email Service |
| **Código 2FA** | `email.auth.2fa` | email, code | Email Service |
| **OTP Reseteo** | `email.password.reset.otp` | email, code | Email Service |
| **Token Reseteo** | `email.password.reset` | email, resetToken | Email Service |
| **Contraseña Cambiada** | `email.password.changed` | email, ipAddress, device | Email Service |

#### Configuración

```typescript
{
  uri: process.env.RABBITMQ_URI,
  exchange: process.env.RABBITMQ_EXCHANGE,
  maxRetries: process.env.RABBITMQ_PUBLISH_RETRIES || 3,
  retryDelay: process.env.RABBITMQ_RETRY_DELAY || 1000
}
```

---

### 5. Workers Module (Tareas Programadas)

**Ubicación**: `src/workers/`

Módulo para tareas programadas y mantenimiento del sistema.

#### Responsabilidades

- Limpieza de sesiones expiradas
- Monitoreo de salud de Redis
- Limpieza de códigos 2FA expirados

> **Nota**: Actualmente en desarrollo. Solo debe ejecutarse en una instancia del servicio.

---

### 6. Common Module (Servicios Comunes)

**Ubicación**: `src/common/`

Módulo de servicios compartidos entre otros módulos.

#### Services

**EncryptionService** - Servicio de encriptación y hashing:
- Hash de contraseñas con bcrypt (salt rounds: 10)
- Validación de contraseñas hasheadas

---

## 🔐 Flujos de Autenticación

### Flujo de Login con 2FA

```mermaid
sequenceDiagram
    participant C as Cliente
    participant API as Auth Controller
    participant AS as Auth Service
    participant US as User Service
    participant Redis as Redis Cache
    participant MQ as RabbitMQ
    participant Email as Email Service

    C->>API: POST /auth/login<br/>{identifier, password}
    API->>AS: login(loginDto)
    AS->>US: findByIdentifier(identifier)
    US-->>AS: Usuario encontrado
    AS->>AS: Validar estado y contrato
    AS->>US: validatePassword(userId, password)
    US-->>AS: Contraseña válida
    AS->>AS: Generar código 2FA (6 dígitos)
    AS->>Redis: Guardar código (TTL: 5min)
    Redis-->>AS: OK
    AS->>MQ: Publicar evento 2FA
    MQ->>Email: Enviar código por correo
    AS-->>API: {message, userId}
    API-->>C: 200 OK - Código enviado

    Note over C: Usuario ingresa código recibido

    C->>API: POST /auth/verify-2fa<br/>{userId, code}
    API->>AS: verifyTwoFACode(dto, metadata)
    AS->>Redis: Obtener código almacenado
    Redis-->>AS: Código válido
    AS->>AS: Validar código
    AS->>Redis: Eliminar código usado
    AS->>US: findOne(userId)
    US-->>AS: Datos actualizados del usuario
    AS->>AS: Generar par de tokens JWT
    AS->>Redis: Registrar tokens en whitelist
    AS->>AS: Crear sesión
    AS->>Redis: Guardar información de sesión
    AS-->>API: {accessToken, refreshToken, expiresIn}
    API-->>C: 200 OK - Tokens JWT
```

### Flujo de Generación de Tokens JWT

```mermaid
sequenceDiagram
    participant AS as AuthService
    participant TS as TokenService
    participant Redis as Redis Cache
    participant SS as SessionService
    
    Note over AS: Usuario autenticado exitosamente
    
    AS->>TS: generateTokenPair(user, metadata)
    
    Note over TS: Generar Access Token
    TS->>TS: Crear payload JWT<br/>(sub, jti, iat, exp,<br/>username, email, role)
    TS->>TS: Firmar con clave privada RSA<br/>(Algoritmo: RS256)
    
    Note over TS: Generar Refresh Token
    TS->>TS: Crear payload refresh<br/>(sub, jti, type, exp)
    TS->>TS: Firmar con clave privada RSA<br/>(Algoritmo: RS256)
    
    Note over TS,Redis: Registrar tokens en whitelist
    TS->>Redis: SET token:access:{jti}<br/>(TTL: 1 hora)
    Redis-->>TS: OK
    TS->>Redis: SET token:refresh:{jti}<br/>(TTL: 7 días)
    Redis-->>TS: OK
    
    TS-->>AS: {accessToken, refreshToken, expiresIn}
    
    Note over AS,SS: Crear sesión de usuario
    AS->>SS: createSession(user, tokens, metadata)
    SS->>Redis: SET session:{sessionId}<br/>Guardar info de sesión
    Redis-->>SS: OK
    SS->>Redis: SADD user:sessions:{userId}<br/>Agregar a lista de sesiones
    Redis-->>SS: OK
    SS-->>AS: Session creada
    
    AS-->>AS: Retornar tokens al cliente
```

### Flujo de Validación de Tokens

```mermaid
sequenceDiagram
    participant C as Cliente
    participant Guard as JwtAuthGuard
    participant Strategy as JwtStrategy
    participant JWT as JwtService
    participant TS as TokenService
    participant Redis as Redis

    C->>Guard: Request con Authorization Header
    Guard->>Strategy: Extraer y validar token
    Strategy->>JWT: Verificar firma con clave pública
    JWT-->>Strategy: Firma válida + Payload
    Strategy->>Strategy: Validar exp, iss, aud
    Strategy->>TS: isAccessTokenValid(jti)
    TS->>Redis: GET token:access:{jti}
    Redis-->>TS: Token existe en whitelist
    TS-->>Strategy: Token válido
    Strategy-->>Guard: Usuario autenticado
    Guard-->>C: Request procesado
```

### Flujo de Renovación de Tokens

```mermaid
sequenceDiagram
    participant C as Cliente
    participant API as Auth Controller
    participant AS as AuthService
    participant TS as TokenService
    participant US as User Service
    participant Redis as Redis Cache
    
    C->>API: POST /auth/refresh<br/>{refreshToken}
    API->>AS: refreshToken(dto)
    
    AS->>AS: Decodificar refresh token
    
    alt Token inválido o expirado
        AS-->>API: Error: Token inválido
        API-->>C: 401 Unauthorized
    else Token válido
        AS->>TS: isRefreshTokenValid(jti)
        TS->>Redis: GET token:refresh:{jti}
        
        alt Token no en whitelist
            Redis-->>TS: null
            TS-->>AS: Token revocado
            AS-->>API: Error: Token revocado
            API-->>C: 401 Unauthorized
        else Token en whitelist
            Redis-->>TS: Token existe
            TS-->>AS: Token válido
            
            AS->>US: findOne(userId)
            US-->>AS: Datos actualizados del usuario
            
            Note over AS,Redis: Revocar refresh token viejo
            AS->>TS: revokeRefreshToken(oldJti)
            TS->>Redis: DEL token:refresh:{oldJti}
            Redis-->>TS: OK
            
            Note over AS,Redis: Generar nuevo par de tokens
            AS->>TS: generateTokenPair(user, metadata)
            TS->>Redis: SET token:access:{newJti}
            TS->>Redis: SET token:refresh:{newJti}
            Redis-->>TS: OK
            TS-->>AS: {accessToken, refreshToken, expiresIn}
            
            AS-->>API: Nuevos tokens
            API-->>C: 200 OK<br/>{accessToken, refreshToken, expiresIn}
        end
    end
```

### Flujo de Reseteo de Contraseña

```mermaid
sequenceDiagram
    participant C as Cliente
    participant API as Auth Controller
    participant AS as Auth Service
    participant PRS as PasswordResetService
    participant US as User Service
    participant Redis as Redis Cache
    participant MQ as RabbitMQ
    participant Email as Email Service

    Note over C: Paso 1: Solicitar reseteo
    C->>API: POST /auth/forgot-password<br/>{email}
    API->>AS: forgotPassword(dto)
    AS->>US: findByIdentifier(email)
    US-->>AS: Usuario encontrado
    AS->>PRS: generateOtpAndToken(userId, email)
    PRS->>PRS: Generar OTP (6 dígitos)
    PRS->>PRS: Generar resetToken (UUID)
    PRS->>Redis: Guardar OTP (TTL: 10min)
    PRS->>Redis: Guardar resetToken (TTL: 15min)
    PRS-->>AS: {otp, resetToken}
    AS->>MQ: Publicar evento OTP
    MQ->>Email: Enviar OTP por correo
    AS-->>API: {message}
    API-->>C: 200 OK - Código enviado

    Note over C: Paso 2: Verificar OTP
    C->>API: POST /auth/verify-otp-reset<br/>{email, code}
    API->>AS: verifyOtpForPasswordReset(dto)
    AS->>PRS: verifyOtp(email, code)
    PRS->>Redis: Obtener OTP almacenado
    Redis-->>PRS: OTP válido
    PRS->>PRS: Validar código
    PRS->>Redis: Eliminar OTP usado
    PRS->>PRS: Activar resetToken
    PRS-->>AS: {resetToken, expiresAt}
    AS-->>API: {resetToken, expiresAt}
    API-->>C: 200 OK - Token de reseteo

    Note over C: Paso 3: Resetear contraseña
    C->>API: POST /auth/reset-password<br/>{resetToken, password, confirmPassword}
    API->>AS: resetPassword(dto, metadata)
    AS->>PRS: validateResetToken(resetToken)
    PRS->>Redis: Obtener token
    Redis-->>PRS: Token válido
    PRS-->>AS: {userId, email}
    AS->>AS: Validar contraseñas coincidan
    AS->>AS: Hashear nueva contraseña
    AS->>US: updatePassword(userId, hashedPassword)
    US-->>AS: Contraseña actualizada
    AS->>PRS: revokeResetToken(resetToken)
    PRS->>Redis: Eliminar resetToken
    AS->>AS: Revocar todas las sesiones
    AS->>MQ: Publicar evento contraseña cambiada
    MQ->>Email: Notificar cambio de contraseña
    AS-->>API: {message}
    API-->>C: 200 OK - Contraseña restablecida
```

### Flujo de Cambio de Contraseña

```mermaid
sequenceDiagram
    participant C as Cliente
    participant API as Auth Controller
    participant Guard as JwtAuthGuard
    participant AS as AuthService
    participant US as User Service
    participant ES as EncryptionService
    participant TS as TokenService
    participant SS as SessionService
    participant Redis as Redis Cache
    participant MQ as RabbitMQ
    participant Email as Email Service
    
    C->>API: POST /auth/change-password<br/>{currentPassword, newPassword, confirmPassword}<br/>Authorization: Bearer {token}
    API->>Guard: Validar token JWT
    Guard-->>API: Usuario autenticado
    
    API->>AS: changePassword(userId, dto, metadata)
    
    Note over AS,US: Validar contraseña actual
    AS->>US: findOne(userId, {select: ['password']})
    US-->>AS: Usuario con contraseña hasheada
    AS->>US: validatePassword(userId, currentPassword)
    US->>ES: compare(currentPassword, hashedPassword)
    
    alt Contraseña actual incorrecta
        ES-->>US: false
        US-->>AS: Contraseña inválida
        AS-->>API: Error: Contraseña actual incorrecta
        API-->>C: 400 Bad Request
    else Contraseña actual correcta
        ES-->>US: true
        US-->>AS: Contraseña válida
        
        Note over AS: Validar nueva contraseña
        AS->>AS: Verificar newPassword === confirmPassword
        AS->>AS: Validar requisitos de contraseña
        
        Note over AS,ES: Hashear nueva contraseña
        AS->>ES: hash(newPassword)
        ES-->>AS: hashedPassword
        
        Note over AS,US: Actualizar contraseña
        AS->>US: updatePassword(userId, hashedPassword)
        US-->>AS: Contraseña actualizada
        
        Note over AS,Redis: Revocar todas las sesiones
        AS->>SS: revokeAllUserSessions(userId)
        SS->>Redis: SMEMBERS user:sessions:{userId}
        Redis-->>SS: [sessionId1, sessionId2, ...]
        
        loop Para cada sesión
            SS->>TS: revokeAccessToken(sessionId)
            TS->>Redis: DEL token:access:{sessionId}
            SS->>Redis: DEL session:{sessionId}
        end
        
        SS->>Redis: DEL user:sessions:{userId}
        Redis-->>SS: OK
        SS-->>AS: Sesiones revocadas
        
        Note over AS,MQ: Notificar cambio de contraseña
        AS->>MQ: Publicar evento password.changed
        MQ->>Email: Enviar notificación de seguridad
        
        AS-->>API: {message}
        API-->>C: 200 OK - Contraseña actualizada<br/>(Todas las sesiones cerradas)
    end
```

### Flujo de Logout

```mermaid
sequenceDiagram
    participant C as Cliente
    participant API as Auth Controller
    participant Guard as JwtAuthGuard
    participant AS as AuthService
    participant TS as TokenService
    participant SS as SessionService
    participant Redis as Redis Cache
    
    C->>API: POST /auth/logout<br/>Authorization: Bearer {accessToken}
    API->>Guard: Validar token JWT
    Guard->>Guard: Extraer jti del token
    Guard-->>API: Usuario autenticado + jti
    
    API->>AS: logout(userId, sessionId)
    
    Note over AS,Redis: Revocar access token
    AS->>TS: revokeAccessToken(sessionId)
    TS->>Redis: DEL token:access:{sessionId}
    Redis-->>TS: OK
    TS-->>AS: Token revocado
    
    Note over AS,Redis: Eliminar sesión
    AS->>SS: revokeSession(sessionId, userId)
    SS->>Redis: DEL session:{sessionId}
    Redis-->>SS: OK
    
    SS->>Redis: SREM user:sessions:{userId} {sessionId}
    Redis-->>SS: OK
    SS-->>AS: Sesión eliminada
    
    AS-->>API: {message}
    API-->>C: 200 OK - Sesión cerrada exitosamente
    
    Note over C: El access token ya no es válido<br/>Debe autenticarse nuevamente
```

### Flujo de Gestión de Sesiones

```mermaid
sequenceDiagram
    participant C as Cliente
    participant API as Auth Controller
    participant Guard as JwtAuthGuard
    participant SS as SessionService
    participant TS as TokenService
    participant Redis as Redis Cache
    
    Note over C,Redis: Caso 1: Listar Sesiones Activas
    
    C->>API: GET /auth/sessions<br/>Authorization: Bearer {token}
    API->>Guard: Validar token JWT
    Guard-->>API: Usuario autenticado
    
    API->>SS: getUserSessions(userId, currentSessionId)
    SS->>Redis: SMEMBERS user:sessions:{userId}
    Redis-->>SS: [sessionId1, sessionId2, ...]
    
    loop Para cada sessionId
        SS->>Redis: GET session:{sessionId}
        Redis-->>SS: Session data
        SS->>SS: Marcar si es sesión actual
    end
    
    SS-->>API: Lista de sesiones con detalles
    API-->>C: 200 OK<br/>[{sessionId, deviceInfo, ipAddress, ...}]
    
    Note over C,Redis: Caso 2: Revocar Sesión Específica
    
    C->>API: DELETE /auth/sessions/{sessionId}<br/>Authorization: Bearer {token}
    API->>Guard: Validar token JWT
    Guard-->>API: Usuario autenticado
    
    API->>SS: revokeSession(sessionId, userId)
    
    Note over SS,Redis: Validar que la sesión pertenece al usuario
    SS->>Redis: SISMEMBER user:sessions:{userId} {sessionId}
    
    alt Sesión no pertenece al usuario
        Redis-->>SS: 0 (no existe)
        SS-->>API: Error: Sesión no encontrada
        API-->>C: 404 Not Found
    else Sesión válida
        Redis-->>SS: 1 (existe)
        
        SS->>TS: revokeAccessToken(sessionId)
        TS->>Redis: DEL token:access:{sessionId}
        Redis-->>TS: OK
        
        SS->>Redis: DEL session:{sessionId}
        Redis-->>SS: OK
        
        SS->>Redis: SREM user:sessions:{userId} {sessionId}
        Redis-->>SS: OK
        
        SS-->>API: {message}
        API-->>C: 200 OK - Sesión revocada
    end
    
    Note over C,Redis: Caso 3: Revocar Todas las Sesiones (excepto actual)
    
    C->>API: DELETE /auth/sessions<br/>Authorization: Bearer {token}
    API->>Guard: Validar token JWT
    Guard-->>API: Usuario autenticado + currentSessionId
    
    API->>SS: revokeAllUserSessions(userId, exceptSessionId)
    SS->>Redis: SMEMBERS user:sessions:{userId}
    Redis-->>SS: [sessionId1, sessionId2, ...]
    
    SS->>SS: Filtrar sesión actual
    
    loop Para cada sesión (excepto actual)
        SS->>TS: revokeAccessToken(sessionId)
        TS->>Redis: DEL token:access:{sessionId}
        SS->>Redis: DEL session:{sessionId}
        SS->>Redis: SREM user:sessions:{userId} {sessionId}
    end
    
    Redis-->>SS: OK
    SS-->>API: {message, revokedCount}
    API-->>C: 200 OK<br/>{message, revokedCount: 3}
```

---

## 🌐 API Endpoints

### Autenticación

#### POST `/api/v1/auth/login`
Inicia el proceso de autenticación.

**Request Body:**
```json
{
  "identifier": "usuario@ejemplo.com",
  "password": "contraseña123"
}
```

**Response:**
```json
{
  "message": "Código de verificación enviado al correo",
  "userId": "uuid-del-usuario"
}
```

---

#### POST `/api/v1/auth/verify-2fa`
Verifica el código 2FA y retorna tokens JWT.

**Request Body:**
```json
{
  "userId": "uuid-del-usuario",
  "code": "123456"
}
```

**Response:**
```json
{
  "accessToken": "eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refreshToken": "eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9...",
  "expiresIn": 3600
}
```

---

#### POST `/api/v1/auth/refresh`
Renueva el access token usando el refresh token.

**Request Body:**
```json
{
  "refreshToken": "eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Response:**
```json
{
  "accessToken": "eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refreshToken": "eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9...",
  "expiresIn": 3600
}
```

---

#### POST `/api/v1/auth/logout`
Cierra la sesión actual revocando el access token.

**Headers:**
```
Authorization: Bearer {accessToken}
```

**Response:**
```json
{
  "message": "Sesión cerrada exitosamente"
}
```

---

#### POST `/api/v1/auth/forgot-password`
Inicia el proceso de reseteo de contraseña.

**Request Body:**
```json
{
  "email": "usuario@ejemplo.com"
}
```

**Response:**
```json
{
  "message": "Código de verificación enviado al correo"
}
```

---

#### POST `/api/v1/auth/verify-otp-reset`
Verifica el código OTP y retorna el token de reseteo.

**Request Body:**
```json
{
  "email": "usuario@ejemplo.com",
  "code": "123456"
}
```

**Response:**
```json
{
  "resetToken": "uuid-token-reseteo",
  "expiresAt": "2025-11-23T20:00:00.000Z"
}
```

---

#### POST `/api/v1/auth/reset-password`
Restablece la contraseña usando el token de reseteo.

**Request Body:**
```json
{
  "resetToken": "uuid-token-reseteo",
  "password": "nuevaContraseña123",
  "confirmPassword": "nuevaContraseña123"
}
```

**Response:**
```json
{
  "message": "Contraseña restablecida exitosamente"
}
```

---

#### POST `/api/v1/auth/change-password`
Cambia la contraseña del usuario autenticado.

**Headers:**
```
Authorization: Bearer {accessToken}
```

**Request Body:**
```json
{
  "currentPassword": "contraseñaActual123",
  "newPassword": "nuevaContraseña123",
  "confirmPassword": "nuevaContraseña123"
}
```

**Response:**
```json
{
  "message": "Contraseña actualizada exitosamente"
}
```

---

### Gestión de Sesiones

#### GET `/api/v1/auth/sessions`
Obtiene todas las sesiones activas del usuario autenticado.

**Headers:**
```
Authorization: Bearer {accessToken}
```

**Response:**
```json
[
  {
    "sessionId": "uuid-sesion",
    "deviceInfo": "Chrome 120 on Windows 10",
    "ipAddress": "192.168.1.100",
    "createdAt": "2025-11-23T19:00:00.000Z",
    "lastActivity": "2025-11-23T19:30:00.000Z",
    "expiresAt": "2025-11-23T20:00:00.000Z",
    "isActive": true,
    "isCurrent": true
  }
]
```

---

#### DELETE `/api/v1/auth/sessions/:sessionId`
Revoca una sesión específica.

**Headers:**
```
Authorization: Bearer {accessToken}
```

**Response:**
```json
{
  "message": "Sesión revocada exitosamente"
}
```

---

#### DELETE `/api/v1/auth/sessions`
Revoca todas las sesiones excepto la actual.

**Headers:**
```
Authorization: Bearer {accessToken}
```

**Response:**
```json
{
  "message": "Todas las sesiones han sido revocadas",
  "revokedCount": 3
}
```

---

### Gestión de Usuarios

#### POST `/api/v1/usuarios`
Crea un nuevo usuario (solo SuperUsuario).

**Headers:**
```
Authorization: Bearer {accessToken}
```

**Request Body:**
```json
{
  "fullName": "Juan Pérez",
  "email": "juan.perez@ejemplo.com",
  "username": "jperez",
  "phone": "+57 300 123 4567",
  "role": "Administrador",
  "contractStartDate": "2025-01-01",
  "contractEndDate": "2025-12-31"
}
```

**Response:**
```json
{
  "id": "uuid-usuario",
  "fullName": "Juan Pérez",
  "email": "juan.perez@ejemplo.com",
  "username": "jperez",
  "phone": "+57 300 123 4567",
  "role": "Administrador",
  "contractStartDate": "2025-01-01",
  "contractEndDate": "2025-12-31",
  "status": "Activo",
  "createdAt": "2025-11-23T19:00:00.000Z",
  "mustChangePassword": true
}
```

---

#### GET `/api/v1/usuarios`
Lista usuarios con filtros y paginación (solo SuperUsuario).

**Headers:**
```
Authorization: Bearer {accessToken}
```

**Query Parameters:**
- `role` (opcional): Filtrar por rol
- `status` (opcional): Filtrar por estado
- `limit` (opcional, default: 10): Número de resultados
- `offset` (opcional, default: 0): Desplazamiento

**Response:**
```json
{
  "data": [
    {
      "id": "uuid-usuario",
      "fullName": "Juan Pérez",
      "email": "juan.perez@ejemplo.com",
      "username": "jperez",
      "role": "Administrador",
      "status": "Activo"
    }
  ],
  "total": 50,
  "limit": 10,
  "offset": 0
}
```

---

#### GET `/api/v1/usuarios/:id`
Obtiene un usuario por ID (solo SuperUsuario).

**Headers:**
```
Authorization: Bearer {accessToken}
```

**Response:**
```json
{
  "id": "uuid-usuario",
  "fullName": "Juan Pérez",
  "email": "juan.perez@ejemplo.com",
  "username": "jperez",
  "phone": "+57 300 123 4567",
  "role": "Administrador",
  "contractStartDate": "2025-01-01",
  "contractEndDate": "2025-12-31",
  "status": "Activo",
  "createdAt": "2025-11-23T19:00:00.000Z"
}
```

---

#### PATCH `/api/v1/usuarios/:id`
Actualiza parcialmente un usuario (solo SuperUsuario).

**Headers:**
```
Authorization: Bearer {accessToken}
```

**Request Body:**
```json
{
  "status": "Inactivo",
  "contractEndDate": "2025-06-30"
}
```

**Response:**
```json
{
  "id": "uuid-usuario",
  "fullName": "Juan Pérez",
  "status": "Inactivo",
  "contractEndDate": "2025-06-30"
}
```

---

#### GET `/api/v1/usuarios/perfil`
Obtiene el perfil del usuario autenticado.

**Headers:**
```
Authorization: Bearer {accessToken}
```

**Response:**
```json
{
  "id": "uuid-usuario",
  "fullName": "Juan Pérez",
  "email": "juan.perez@ejemplo.com",
  "username": "jperez",
  "phone": "+57 300 123 4567",
  "role": "Administrador",
  "status": "Activo"
}
```

---

### JWKS (JSON Web Key Set)

#### GET `/api/v1/.well-known/jwks.json`
Obtiene las claves públicas para validación de tokens JWT.

**Response:**
```json
{
  "keys": [
    {
      "kty": "RSA",
      "use": "sig",
      "kid": "2025-11-01-primary",
      "alg": "RS256",
      "n": "base64-encoded-modulus",
      "e": "AQAB"
    }
  ]
}
```

---

## Diccionario de Datos

### User (Usuario)

Tabla: `users`

| Campo | Tipo | Descripción | Restricciones |
|-------|------|-------------|---------------|
| `id` | UUID | Identificador único | Primary Key |
| `fullName` | VARCHAR | Nombre completo | NOT NULL |
| `email` | VARCHAR | Correo electrónico | UNIQUE, NOT NULL |
| `username` | VARCHAR | Nombre de usuario | UNIQUE, NOT NULL |
| `password` | VARCHAR(100) | Contraseña hasheada | NOT NULL, SELECT: false |
| `phone` | VARCHAR | Teléfono | NOT NULL |
| `role` | ENUM | Rol del usuario | NOT NULL |
| `contractStartDate` | DATE | Fecha inicio contrato | NOT NULL |
| `contractEndDate` | DATE | Fecha fin contrato | NOT NULL |
| `status` | ENUM | Estado del usuario | DEFAULT: 'Activo' |
| `createdAt` | TIMESTAMP | Fecha de creación | AUTO |
| `mustChangePassword` | BOOLEAN | Requiere cambio de contraseña | DEFAULT: true |
| `lastPasswordChange` | TIMESTAMP | Última actualización de contraseña | NULLABLE |

**Índices:**
- `idx_users_email` - Búsqueda por email
- `idx_users_username` - Búsqueda por username
- `idx_users_role` - Filtrado por rol
- `idx_users_status` - Filtrado por estado
- `idx_users_role_status` - Filtrado combinado

---

### JWT Payload

**Access Token:**
```typescript
{
  sub: string;      // User ID
  jti: string;      // Token ID (UUID)
  iat: number;      // Issued At (timestamp)
  exp: number;      // Expiration (timestamp)
  iss: string;      // Issuer (user-auth-service)
  aud: string;      // Audience (internal-services)
  username: string; // Username
  email: string;    // Email
  role: string;     // User Role
}
```

**Refresh Token:**
```typescript
{
  sub: string;   // User ID
  jti: string;   // Token ID (UUID)
  type: 'refresh'; // Token Type
  iat: number;   // Issued At
  exp: number;   // Expiration
}
```

---

### Session (Sesión)

Almacenado en Redis con clave `session:{sessionId}`

```typescript
{
  sessionId: string;    // ID de la sesión (jti del access token)
  userId: string;       // ID del usuario
  deviceInfo: string;   // Información del dispositivo
  ipAddress: string;    // Dirección IP
  userAgent: string;    // User-Agent completo
  createdAt: Date;      // Fecha de creación
  lastActivity: Date;   // Última actividad
  expiresAt: Date;      // Fecha de expiración
  isActive: boolean;    // Estado de la sesión
}
```

---

## 🔒 Seguridad

### Autenticación JWT con RSA256

El servicio utiliza **criptografía asimétrica RSA** para la firma de tokens JWT:

- **Clave Privada**: Solo conocida por el User Auth Service, se usa para **firmar** tokens
- **Clave Pública**: Compartida con otros microservicios vía JWKS, se usa para **verificar** tokens
- **Algoritmo**: RS256 (RSA + SHA256)

#### Ventajas de RSA sobre HMAC

| Característica | RSA (Asimétrico) | HMAC (Simétrico) |
|----------------|------------------|------------------|
| **Claves** | Pública/Privada | Una sola clave secreta |
| **Generación** | Solo con clave privada | Cualquiera con la clave |
| **Validación** | Con clave pública | Con la misma clave |
| **Distribución** | Clave pública puede ser pública | Clave debe ser secreta |
| **Seguridad** | Mayor en microservicios | Requiere compartir secreto |

### Whitelist de Tokens en Redis

Todos los tokens generados se registran en Redis con su tiempo de expiración:

1. **Generación**: Token se firma y se guarda en Redis
2. **Validación**: Se verifica firma + existencia en Redis
3. **Revocación**: Se elimina de Redis (invalidación instantánea)

Esto permite:
- ✅ Revocación instantánea de tokens
- ✅ Logout efectivo
- ✅ Cierre de sesiones remotas
- ✅ Invalidación por cambio de contraseña

### Verificación de Dos Factores (2FA)

- Códigos de 6 dígitos generados aleatoriamente
- TTL de 5 minutos en Redis
- Un solo uso (se eliminan tras validación)
- Enviados por correo electrónico vía RabbitMQ

### Gestión de Contraseñas

- **Hashing**: bcrypt con 10 salt rounds
- **Validación**: Comparación segura con bcrypt.compare()
- **Contraseñas Temporales**: Generadas aleatoriamente al crear usuario
- **Cambio Obligatorio**: Flag `mustChangePassword` en primer login
- **Reseteo Seguro**: Flujo de 3 pasos con OTP + resetToken

### Rate Limiting

Protección contra ataques de fuerza bruta:

- **Global**: 10 peticiones por minuto por IP
- **Login**: Límite específico en endpoint de autenticación
- **Listado de Usuarios**: 10 peticiones por minuto
- **Consulta Individual**: 20 peticiones por minuto

### Seguridad HTTP

Implementado con **Helmet**:

- ✅ Content Security Policy (CSP)
- ✅ HTTP Strict Transport Security (HSTS)
- ✅ X-Frame-Options (clickjacking protection)
- ✅ X-Content-Type-Options (MIME sniffing protection)
- ✅ XSS Filter
- ✅ Referrer Policy

### CORS

Configuración restrictiva:
- Orígenes permitidos definidos en variable de entorno
- Métodos: GET, HEAD, PUT, PATCH, POST, DELETE
- Headers permitidos: Content-Type, Authorization, x-api-key

### Control de Acceso Basado en Roles (RBAC)

| Rol | Permisos |
|-----|----------|
| **SuperUsuario** | Acceso completo a todos los endpoints |
| **Administrador** | Gestión de usuarios (sin crear SuperUsuarios) |
| **Consultor** | Solo lectura de su propio perfil |

Implementado con:
- `@Roles()` decorator
- `RolesGuard` guard
- Validación en cada endpoint protegido

---

## ⚙️ Configuración

### Variables de Entorno

Archivo: `.env`

#### PostgreSQL
```bash
DB_HOST=localhost
DB_PORT=5432
DB_USER=app_user
DB_PASSWORD=contraseña_segura
DB_NAME=user_auth_db
DB_SSL=false
```

#### JWT
```bash
# Clave privada RSA (PEM format)
JWT_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----
...
-----END PRIVATE KEY-----"

# Clave pública RSA (PEM format)
JWT_PUBLIC_KEY="-----BEGIN PUBLIC KEY-----
...
-----END PUBLIC KEY-----"

JWT_ALGORITHM=RS256
JWT_EXPIRATION=1h
JWT_REFRESH_EXPIRATION=7d
JWT_ISSUER=user-auth-service
JWT_AUDIENCE=internal-services
JWT_KEY_ID=2025-11-01-primary
```

#### Redis
```bash
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_USERNAME=app_user
REDIS_PASSWORD=contraseña_segura
REDIS_DB=0
```

#### RabbitMQ
```bash
RABBITMQ_URI=amqp://user:password@localhost:5672
RABBITMQ_EXCHANGE=users_auth_exchange
RABBITMQ_PUBLISH_RETRIES=3
RABBITMQ_RETRY_DELAY=1000
```

#### CORS
```bash
ALLOWED_ORIGINS=http://localhost:3000,https://app.ejemplo.com
```

#### Rate Limiting
```bash
RATE_LIMIT_TTL=60
RATE_LIMIT_MAX=10
```

#### Aplicación
```bash
NODE_ENV=development
PORT=3031
API_PREFIX=api/v1
```

### Generación de Claves RSA

Para generar un par de claves RSA para JWT:

```bash
# Generar clave privada (4096 bits)
openssl genrsa -out private.pem 4096

# Extraer clave pública
openssl rsa -in private.pem -pubout -out public.pem

# Ver clave privada (copiar al .env)
cat private.pem

# Ver clave pública (copiar al .env)
cat public.pem
```

---

## 🚀 Despliegue

### Docker

#### Build de Imagen

```bash
docker build -t user-auth-service:latest .
```

#### Ejecutar Contenedor

```bash
docker run -d \\
  --name user-auth-service \\
  -p 3000:3000 \\
  --env-file .env \\
  user-auth-service:latest
```

### Docker Compose

```bash
# Levantar servicio
docker-compose up -d

# Ver logs
docker-compose logs -f user-auth-service

# Detener servicio
docker-compose down
```

### Dockerfile Multi-Stage

El proyecto utiliza un Dockerfile optimizado de 3 etapas:

1. **Dependencias**: Instalación de node_modules
2. **Build**: Compilación de TypeScript
3. **Production**: Imagen final optimizada

**Características:**
- ✅ Usuario no-root (nestjs:nodejs)
- ✅ dumb-init para manejo de señales
- ✅ Health check integrado
- ✅ Dependencias de desarrollo eliminadas
- ✅ Source maps eliminados

### Health Check

Endpoint: `GET /api/v1/health`

```json
{
  "status": "ok",
  "timestamp": "2025-11-23T19:00:00.000Z"
}
```

---

## 💻 Desarrollo

### Requisitos

- Node.js v20+
- PostgreSQL v16+
- Redis v7+
- RabbitMQ v3.12+

### Instalación

```bash
# Clonar repositorio
git clone https://github.com/dffernandez11/sistema-gestion-infraestructura-telecomunicaciones.git
cd backend/user-auth-service

# Instalar dependencias
npm install

# Copiar variables de entorno
cp .env.example .env

# Editar .env con tus configuraciones
nano .env
```

### Scripts Disponibles

```bash
# Desarrollo
npm run start:dev          # Modo desarrollo con hot-reload

# Build
npm run build              # Compilar TypeScript

# Producción
npm run start:prod         # Ejecutar en producción

# Linting
npm run lint               # Ejecutar ESLint con auto-fix
npm run lint:check         # Solo verificar sin corregir

# Formateo
npm run format             # Formatear código con Prettier

# Testing
npm run test               # Ejecutar tests unitarios
npm run test:watch         # Tests en modo watch
npm run test:cov           # Tests con cobertura
npm run test:e2e           # Tests end-to-end
```

### Estructura del Proyecto

```
user-auth-service/
├── src/
│   ├── auth/                    # Módulo de autenticación
│   │   ├── controllers/         # Controladores
│   │   ├── decorators/          # Decoradores personalizados
│   │   ├── dto/                 # Data Transfer Objects
│   │   ├── guard/               # Guards de autenticación
│   │   ├── interfaces/          # Interfaces TypeScript
│   │   ├── services/            # Servicios de negocio
│   │   ├── strategies/          # Estrategias Passport
│   │   ├── utils/               # Utilidades
│   │   ├── auth.controller.ts   # Controlador principal
│   │   ├── auth.module.ts       # Módulo principal
│   │   └── auth.service.ts      # Servicio principal
│   │
│   ├── user/                    # Módulo de usuarios
│   │   ├── dto/                 # DTOs de usuario
│   │   ├── entities/            # Entidades TypeORM
│   │   ├── enums/               # Enumeraciones
│   │   ├── interfaces/          # Interfaces
│   │   ├── user.controller.ts   # Controlador
│   │   ├── user.module.ts       # Módulo
│   │   └── user.service.ts      # Servicio
│   │
│   ├── redis/                   # Módulo de Redis
│   │   ├── interfaces/          # Interfaces
│   │   └── redis.module.ts      # Configuración Redis
│   │
│   ├── rabbitmq/                # Módulo de RabbitMQ
│   │   ├── constants/           # Constantes de eventos
│   │   ├── interfaces/          # Interfaces de eventos
│   │   ├── rabbitmq.module.ts   # Módulo
│   │   └── rabbitmq.service.ts  # Servicio de publicación
│   │
│   ├── workers/                 # Módulo de workers
│   │   └── workers.module.ts    # Tareas programadas
│   │
│   ├── common/                  # Servicios comunes
│   │   └── services/            # Servicios compartidos
│   │
│   ├── config/                  # Configuraciones
│   │   ├── database.config.ts   # Config PostgreSQL
│   │   ├── rabbitmq.config.ts   # Config RabbitMQ
│   │   ├── throttler.config.ts  # Config Rate Limiting
│   │   └── validation.ts        # Validación de env vars
│   │
│   ├── app.module.ts            # Módulo raíz
│   └── main.ts                  # Punto de entrada
│
├── test/                        # Tests
├── .env.example                 # Ejemplo de variables de entorno
├── .eslintrc.js                 # Configuración ESLint
├── .prettierrc                  # Configuración Prettier
├── docker-compose.yml           # Configuración Docker Compose
├── Dockerfile                   # Dockerfile multi-stage
├── nest-cli.json                # Configuración Nest CLI
├── package.json                 # Dependencias y scripts
├── tsconfig.json                # Configuración TypeScript
└── README.md                    # Este archivo
```

### Convenciones de Código

- **Naming**: camelCase para variables/funciones, PascalCase para clases
- **Imports**: Ordenados alfabéticamente por grupos (externos, internos, relativos)
- **DTOs**: Validación con class-validator
- **Servicios**: Inyección de dependencias vía constructor
- **Documentación**: JSDoc en todos los métodos públicos
- **Commits**: Conventional Commits (feat, fix, docs, etc.)

### Testing

```bash
# Ejecutar todos los tests
npm test

# Tests con cobertura
npm run test:cov

# Umbral de cobertura requerido
- Branches: 80%
- Functions: 80%
- Lines: 80%
- Statements: 80%
```

---

## 📚 Documentación API (Swagger)

En modo desarrollo, la documentación interactiva de la API está disponible en:

**URL**: `http://localhost:3031/api/v1/docs`

Swagger UI permite:
- ✅ Explorar todos los endpoints
- ✅ Ver esquemas de request/response
- ✅ Probar endpoints directamente
- ✅ Ver códigos de estado HTTP
- ✅ Autenticación con Bearer token

---

## 🔍 Monitoreo y Logs

### Logs

El servicio utiliza el Logger de NestJS con niveles:

- `log` - Información general
- `debug` - Información de depuración (solo en desarrollo)
- `warn` - Advertencias
- `error` - Errores con stack trace

### Health Check

Endpoint de salud para monitoreo:

```bash
curl http://localhost:3000/api/v1/health
```

---

## 🤝 Contribución

### Flujo de Trabajo

1. Crear rama desde `develop`
2. Implementar cambios con tests
3. Ejecutar linter y tests
4. Crear Pull Request
5. Code review
6. Merge a `develop`

### Estándares

- ✅ Código debe pasar ESLint sin errores
- ✅ Cobertura de tests > 80%
- ✅ Documentación JSDoc actualizada
- ✅ Variables de entorno documentadas
- ✅ Commits siguiendo Conventional Commits

---

## 📄 Licencia

**UNLICENSED** - Uso exclusivo de EMTEL S.A. E.S.P.

---

## 👤 Autor

**Ing. Diego Felipe Fernández**  
EMTEL S.A. E.S.P. - Infraestructura de Telecomunicaciones

---

## 📞 Soporte

Para soporte técnico o consultas sobre el servicio, contactar al equipo de desarrollo de EMTEL.

---

**Versión**: 1.0.0  
**Última Actualización**: Noviembre 2025
