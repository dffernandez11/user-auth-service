# Documentación de API - User Auth Service

## Tabla de Contenidos

- [Información General](#información-general)
- [Autenticación](#autenticación)
- [Módulo de Usuarios](#módulo-de-usuarios)
- [Módulo de Autenticación](#módulo-de-autenticación)
- [Códigos de Estado HTTP](#códigos-de-estado-http)
- [Enumeraciones](#enumeraciones)

---

## Información General

### URL Base

```
http://localhost:3000/api/v1
```

### Formato de Datos

- **Content-Type**: `application/json`
- **Accept**: `application/json`

### Rate Limiting

El servicio implementa limitación de tasa (rate limiting) en varios endpoints para prevenir abusos:

- **Login**: 5 peticiones por minuto
- **2FA Verification**: 3 peticiones por minuto
- **Password Reset**: 3 peticiones por minuto
- **Forgot Password**: 3 peticiones por minuto
- **Change Password**: 5 peticiones por minuto
- **Refresh Token**: 10 peticiones por minuto
- **List Users**: 10 peticiones por minuto
- **Get User by ID**: 20 peticiones por minuto

---

## Autenticación

### Bearer Token (JWT)

La mayoría de los endpoints requieren autenticación mediante JWT (JSON Web Token). El token debe incluirse en el header `Authorization`:

```
Authorization: Bearer <access_token>
```

### Flujo de Autenticación

1. **Login** → Recibe `userId` temporal
2. **Verificar 2FA** → Recibe `accessToken` y `refreshToken`
3. **Usar accessToken** en endpoints protegidos
4. **Renovar tokens** cuando `accessToken` expire usando `refreshToken`

---

## Módulo de Usuarios

Base Path: `/usuarios`

### 1. Obtener Perfil del Usuario Autenticado

Obtiene la información del usuario actualmente autenticado.

**Endpoint**: `GET /usuarios/perfil`

**Autenticación**: Requerida (JWT)

**Request Headers**:

```http
Authorization: Bearer <access_token>
```

**Response** (200 OK):

```json
{
  "id": "c8c7b242-6f1f-45fd-a21d-6e4be4e6c376",
  "fullName": "Juan Pérez",
  "email": "juan.perez@email.com",
  "username": "juanperez",
  "phone": "+57 3123456789",
  "role": "Consultor",
  "contractStartDate": "2025-05-01T00:00:00.000Z",
  "contractEndDate": "2026-05-01T00:00:00.000Z",
  "status": "Activo",
  "createdAt": "2025-05-14T18:35:12.000Z",
  "mustChangePassword": true,
  "lastChangePassword": "2025-11-01T00:00:00.000Z"
}
```

**Errores**:

- `401 Unauthorized`: Token inválido o expirado

---

### 2. Crear Usuario

Crea un nuevo usuario en el sistema. Solo accesible por usuarios con rol `Superusuario`.

**Endpoint**: `POST /usuarios`

**Autenticación**: Requerida (JWT - Rol: Superusuario)

**Request Headers**:

```http
Authorization: Bearer <access_token>
Content-Type: application/json
```

**Request Body**:

```json
{
  "fullName": "Juan Pérez",
  "email": "juan.perez@empresa.com",
  "username": "juanperez",
  "password": "Temporal@123",
  "phone": "+57 300 123 4567",
  "role": "Administrador",
  "contractStartDate": "2025-01-10",
  "contractEndDate": "2026-01-10"
}
```

**Campos**:

| Campo               | Tipo   | Requerido | Descripción                                                 | Validación                                                    |
| ------------------- | ------ | --------- | ----------------------------------------------------------- | ------------------------------------------------------------- |
| `fullName`          | string | Sí        | Nombre completo del usuario                                 | No vacío                                                      |
| `email`             | string | Sí        | Correo electrónico                                          | Formato email válido                                          |
| `username`          | string | Sí        | Nombre de usuario                                           | Mínimo 4 caracteres                                           |
| `password`          | string | No        | Contraseña (se genera automáticamente si no se proporciona) | Mínimo 8 caracteres                                           |
| `phone`             | string | No        | Número de teléfono                                          | Formato libre                                                 |
| `role`              | enum   | Sí        | Rol del usuario                                             | `Superusuario`, `Administrador`, `Consultor`                  |
| `contractStartDate` | string | Sí        | Fecha de inicio del contrato                                | Formato: YYYY-MM-DD                                           |
| `contractEndDate`   | string | Sí        | Fecha de fin del contrato                                   | Formato: YYYY-MM-DD, debe ser posterior a `contractStartDate` |

**Response** (201 Created):

```json
{
  "id": "c8c7b242-6f1f-45fd-a21d-6e4be4e6c376",
  "fullName": "Juan Pérez",
  "email": "juan.perez@empresa.com",
  "username": "juanperez",
  "phone": "+57 300 123 4567",
  "role": "Administrador",
  "contractStartDate": "2025-01-10T00:00:00.000Z",
  "contractEndDate": "2026-01-10T00:00:00.000Z",
  "status": "Activo",
  "createdAt": "2025-12-10T20:30:00.000Z",
  "mustChangePassword": true,
  "lastChangePassword": null
}
```

**Errores**:

- `400 Bad Request`: Datos inválidos o conflicto de integridad (email/username duplicado)
- `401 Unauthorized`: Token inválido o expirado
- `403 Forbidden`: Usuario no tiene rol de Superusuario
- `500 Internal Server Error`: Error del servidor

---

### 3. Listar Usuarios

Lista todos los usuarios con filtros y paginación. Solo accesible por usuarios con rol `Superusuario`.

**Endpoint**: `GET /usuarios`

**Autenticación**: Requerida (JWT - Rol: Superusuario)

**Request Headers**:

```http
Authorization: Bearer <access_token>
```

**Query Parameters**:

| Parámetro | Tipo   | Requerido | Descripción                   | Valores                                      |
| --------- | ------ | --------- | ----------------------------- | -------------------------------------------- |
| `role`    | enum   | No        | Filtrar por rol               | `Superusuario`, `Administrador`, `Consultor` |
| `status`  | enum   | No        | Filtrar por estado            | `Activo`, `Inactivo`                         |
| `limit`   | number | No        | Número de usuarios a retornar | Mínimo: 1, Default: 10                       |
| `offset`  | number | No        | Desde qué usuario empezar     | Mínimo: 0, Default: 0                        |

**Ejemplo de Request**:

```http
GET /usuarios?role=Administrador&status=Activo&limit=20&offset=0
```

**Response** (200 OK):

```json
{
  "data": [
    {
      "id": "c8c7b242-6f1f-45fd-a21d-6e4be4e6c376",
      "fullName": "Juan Pérez",
      "email": "juan.perez@email.com",
      "username": "juanperez",
      "phone": "+57 3123456789",
      "role": "Administrador",
      "contractStartDate": "2025-05-01T00:00:00.000Z",
      "contractEndDate": "2026-05-01T00:00:00.000Z",
      "status": "Activo",
      "createdAt": "2025-05-14T18:35:12.000Z",
      "mustChangePassword": false,
      "lastChangePassword": "2025-11-01T00:00:00.000Z"
    }
  ],
  "total": 1,
  "limit": 20,
  "offset": 0
}
```

**Errores**:

- `401 Unauthorized`: Token inválido o expirado
- `403 Forbidden`: Usuario no tiene rol de Superusuario

---

### 4. Obtener Usuario por ID

Obtiene un usuario específico por su ID. Solo accesible por usuarios con rol `Superusuario`.

**Endpoint**: `GET /usuarios/:id`

**Autenticación**: Requerida (JWT - Rol: Superusuario)

**Request Headers**:

```http
Authorization: Bearer <access_token>
```

**Path Parameters**:

| Parámetro | Tipo | Descripción    |
| --------- | ---- | -------------- |
| `id`      | UUID | ID del usuario |

**Ejemplo de Request**:

```http
GET /usuarios/c8c7b242-6f1f-45fd-a21d-6e4be4e6c376
```

**Response** (200 OK):

```json
{
  "id": "c8c7b242-6f1f-45fd-a21d-6e4be4e6c376",
  "fullName": "Juan Pérez",
  "email": "juan.perez@email.com",
  "username": "juanperez",
  "phone": "+57 3123456789",
  "role": "Consultor",
  "contractStartDate": "2025-05-01T00:00:00.000Z",
  "contractEndDate": "2026-05-01T00:00:00.000Z",
  "status": "Activo",
  "createdAt": "2025-05-14T18:35:12.000Z",
  "mustChangePassword": true,
  "lastChangePassword": "2025-11-01T00:00:00.000Z"
}
```

**Errores**:

- `401 Unauthorized`: Token inválido o expirado
- `403 Forbidden`: Usuario no tiene rol de Superusuario
- `404 Not Found`: Usuario no encontrado

---

### 5. Actualizar Usuario

Actualiza parcialmente un usuario existente. Solo accesible por usuarios con rol `Superusuario`.

**Endpoint**: `PATCH /usuarios/:id`

**Autenticación**: Requerida (JWT - Rol: Superusuario)

**Request Headers**:

```http
Authorization: Bearer <access_token>
Content-Type: application/json
```

**Path Parameters**:

| Parámetro | Tipo | Descripción                 |
| --------- | ---- | --------------------------- |
| `id`      | UUID | ID del usuario a actualizar |

**Request Body** (todos los campos son opcionales):

```json
{
  "fullName": "Carlos García",
  "password": "NewPasswordSecure@123!",
  "phone": "+57 3101234567",
  "contractStartDate": "2025-01-01",
  "contractEndDate": "2026-01-01",
  "role": "Administrador",
  "status": "Activo",
  "mustChangePassword": false
}
```

**Campos**:

| Campo                | Tipo    | Requerido | Descripción                  | Validación                                   |
| -------------------- | ------- | --------- | ---------------------------- | -------------------------------------------- |
| `fullName`           | string  | No        | Nombre completo              | No vacío                                     |
| `password`           | string  | No        | Nueva contraseña             | Mínimo 8 caracteres                          |
| `phone`              | string  | No        | Número de teléfono           | Formato: `+[0-9 ()-]+`                       |
| `contractStartDate`  | string  | No        | Fecha de inicio del contrato | Formato ISO 8601                             |
| `contractEndDate`    | string  | No        | Fecha de fin del contrato    | Debe ser posterior a `contractStartDate`     |
| `role`               | enum    | No        | Rol del usuario              | `Superusuario`, `Administrador`, `Consultor` |
| `status`             | enum    | No        | Estado del usuario           | `Activo`, `Inactivo`                         |
| `mustChangePassword` | boolean | No        | Forzar cambio de contraseña  | true/false                                   |

**Response** (200 OK):

```json
{
  "id": "c8c7b242-6f1f-45fd-a21d-6e4be4e6c376",
  "fullName": "Carlos García",
  "email": "juan.perez@email.com",
  "username": "juanperez",
  "phone": "+57 3101234567",
  "role": "Administrador",
  "contractStartDate": "2025-01-01T00:00:00.000Z",
  "contractEndDate": "2026-01-01T00:00:00.000Z",
  "status": "Activo",
  "createdAt": "2025-05-14T18:35:12.000Z",
  "mustChangePassword": false,
  "lastChangePassword": "2025-11-01T00:00:00.000Z"
}
```

**Errores**:

- `401 Unauthorized`: Token inválido o expirado
- `403 Forbidden`: Usuario no tiene rol de Superusuario
- `404 Not Found`: Usuario no encontrado

---

## Módulo de Autenticación

Base Path: `/auth`

### 1. Iniciar Sesión (Login)

Inicia el proceso de autenticación con **email** o **username**. Envía un código 2FA al correo del usuario.

**Endpoint**: `POST /auth/login`

**Autenticación**: No requerida

**Request Headers**:

```http
Content-Type: application/json
```

**Request Body**:

```json
{
  "identifier": "usuario@empresa.com / nombre_de_usuario",
  "password": "Contraseñ@Segura123!"
}
```

**Campos**:

| Campo        | Tipo   | Requerido | Descripción               | Validación                             |
| ------------ | ------ | --------- | ------------------------- | -------------------------------------- |
| `identifier` | string | Sí        | Email o nombre de usuario | 3-100 caracteres, solo `a-zA-Z0-9@._-` |
| `password`   | string | Sí        | Contraseña del usuario    | 8-100 caracteres                       |

**Response** (201 Created):

```json
{
  "message": "Código de verificación enviado al correo",
  "userId": "c8c7b242-6f1f-45fd-a21d-6e4be4e6c376",
  "expiresIn": 300
}
```

**Errores**:

- `401 Unauthorized`: Credenciales inválidas
- `403 Forbidden`: Cuenta inactiva o contrato expirado
- `429 Too Many Requests`: Demasiados intentos (máximo 5 por minuto)

---

### 2. Verificar Código 2FA

Verifica el código 2FA y emite los tokens JWT (accessToken y refreshToken).

**Endpoint**: `POST /auth/verify-code-2fa`

**Autenticación**: No requerida

**Request Headers**:

```http
Content-Type: application/json
```

**Request Body**:

```json
{
  "userId": "c8c7b242-6f1f-45fd-a21d-6e4be4e6c376",
  "code": "123456"
}
```

**Campos**:

| Campo    | Tipo   | Requerido | Descripción                           | Validación                      |
| -------- | ------ | --------- | ------------------------------------- | ------------------------------- |
| `userId` | UUID   | Sí        | ID del usuario (obtenido del login)   | UUID válido                     |
| `code`   | string | Sí        | Código de 6 dígitos enviado por email | Exactamente 6 dígitos numéricos |

**Response** (201 Created):

```json
{
  "accessToken": "eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCIsImtpZCI6IjEyMzQ1Njc4OTAifQ...",
  "refreshToken": "eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCIsImtpZCI6IjEyMzQ1Njc4OTAifQ...",
  "expiresIn": 3600,
  "tokenType": "Bearer",
  "user": {
    "id": "c8c7b242-6f1f-45fd-a21d-6e4be4e6c376",
    "fullName": "Juan Pérez",
    "email": "juan.perez@email.com",
    "username": "juanperez",
    "role": "Consultor"
  }
}
```

**Errores**:

- `401 Unauthorized`: Código inválido o expirado
- `429 Too Many Requests`: Demasiados intentos (máximo 3 por minuto)

---

### 3. Solicitar Restablecimiento de Contraseña

Genera un código OTP y lo envía al correo del usuario. El código es válido por 5 minutos.

**Endpoint**: `POST /auth/forgot-password`

**Autenticación**: No requerida

**Request Headers**:

```http
Content-Type: application/json
```

**Request Body**:

```json
{
  "email": "usuario@empresa.com"
}
```

**Campos**:

| Campo   | Tipo   | Requerido | Descripción                    | Validación           |
| ------- | ------ | --------- | ------------------------------ | -------------------- |
| `email` | string | Sí        | Correo electrónico del usuario | Formato email válido |

**Response** (201 Created):

```json
{
  "message": "Si el correo está registrado, recibirás un código de verificación"
}
```

**Errores**:

- `429 Too Many Requests`: Demasiados intentos (máximo 3 por minuto)

---

### 4. Verificar Código OTP para Restablecer Contraseña

Valida el código OTP y retorna un resetToken único de 5 minutos de validez.

**Endpoint**: `POST /auth/verify-otp-reset`

**Autenticación**: No requerida

**Request Headers**:

```http
Content-Type: application/json
```

**Request Body**:

```json
{
  "email": "usuario@empresa.com",
  "code": "123456"
}
```

**Campos**:

| Campo   | Tipo   | Requerido | Descripción                    | Validación                      |
| ------- | ------ | --------- | ------------------------------ | ------------------------------- |
| `email` | string | Sí        | Correo electrónico del usuario | Formato email válido            |
| `code`  | string | Sí        | Código OTP de 6 dígitos        | Exactamente 6 dígitos numéricos |

**Response** (201 Created):

```json
{
  "resetToken": "550e8400-e29b-41d4-a716-446655440000",
  "expiresIn": 300,
  "message": "Código verificado correctamente. Puedes restablecer tu contraseña."
}
```

**Errores**:

- `401 Unauthorized`: Código incorrecto o expirado
- `429 Too Many Requests`: Demasiados intentos (máximo 3 por minuto)

---

### 5. Restablecer Contraseña

Cambia la contraseña del usuario usando el resetToken obtenido tras verificar el OTP. El token solo puede ser usado una vez.

**Endpoint**: `POST /auth/reset-password`

**Autenticación**: No requerida

**Request Headers**:

```http
Content-Type: application/json
```

**Request Body**:

```json
{
  "resetToken": "550e8400-e29b-41d4-a716-446655440000",
  "newPassword": "NuevaContraseña@2025!",
  "confirmPassword": "NuevaContraseña@2025!"
}
```

**Campos**:

| Campo             | Tipo   | Requerido | Descripción                         | Validación                                                                               |
| ----------------- | ------ | --------- | ----------------------------------- | ---------------------------------------------------------------------------------------- |
| `resetToken`      | UUID   | Sí        | Token de restablecimiento           | UUID v4 válido                                                                           |
| `newPassword`     | string | Sí        | Nueva contraseña                    | 8-100 caracteres, debe contener: 1 mayúscula, 1 minúscula, 1 número, 1 carácter especial |
| `confirmPassword` | string | Sí        | Confirmación de la nueva contraseña | Debe coincidir con `newPassword`                                                         |

**Response** (201 Created):

```json
{
  "message": "Contraseña restablecida correctamente. Puedes iniciar sesión con tu nueva contraseña."
}
```

**Errores**:

- `400 Bad Request`: Las contraseñas no coinciden o formato inválido
- `401 Unauthorized`: Token de restablecimiento inválido o expirado
- `429 Too Many Requests`: Demasiados intentos (máximo 3 por minuto)

---

### 6. Cambiar Contraseña (Usuario Autenticado)

Permite a un usuario autenticado cambiar su contraseña proporcionando la contraseña actual.

**Endpoint**: `POST /auth/change-password`

**Autenticación**: Requerida (JWT)

**Request Headers**:

```http
Authorization: Bearer <access_token>
Content-Type: application/json
```

**Request Body**:

```json
{
  "currentPassword": "ContraseñaActual@2025!",
  "newPassword": "NuevaContraseña@2025!",
  "confirmPassword": "NuevaContraseña@2025!"
}
```

**Campos**:

| Campo             | Tipo   | Requerido | Descripción                         | Validación                                                                               |
| ----------------- | ------ | --------- | ----------------------------------- | ---------------------------------------------------------------------------------------- |
| `currentPassword` | string | Sí        | Contraseña actual del usuario       | No vacío                                                                                 |
| `newPassword`     | string | Sí        | Nueva contraseña                    | 8-100 caracteres, debe contener: 1 mayúscula, 1 minúscula, 1 número, 1 carácter especial |
| `confirmPassword` | string | Sí        | Confirmación de la nueva contraseña | Debe coincidir con `newPassword`                                                         |

**Response** (201 Created):

```json
{
  "message": "Contraseña actualizada correctamente"
}
```

**Errores**:

- `400 Bad Request`: Las contraseñas no coinciden o la nueva contraseña es igual a la actual
- `401 Unauthorized`: No autenticado o contraseña actual incorrecta
- `429 Too Many Requests`: Demasiados intentos (máximo 5 por minuto)

---

### 7. Renovar Token (Refresh Token)

Renueva el accessToken usando el refreshToken. Implementa rotación automática de tokens.

**Endpoint**: `POST /auth/refresh-token`

**Autenticación**: No requerida (usa refreshToken)

**Request Headers**:

```http
Content-Type: application/json
```

**Request Body**:

```json
{
  "refreshToken": "eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCIsImtpZCI6IjEyMzQ1Njc4OTAifQ..."
}
```

**Campos**:

| Campo          | Tipo   | Requerido | Descripción                                    | Validación |
| -------------- | ------ | --------- | ---------------------------------------------- | ---------- |
| `refreshToken` | string | Sí        | RefreshToken para obtener un nuevo AccessToken | JWT válido |

**Response** (201 Created):

```json
{
  "accessToken": "eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCIsImtpZCI6IjEyMzQ1Njc4OTAifQ...",
  "refreshToken": "eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCIsImtpZCI6IjEyMzQ1Njc4OTAifQ...",
  "expiresIn": 3600,
  "tokenType": "Bearer"
}
```

**Errores**:

- `401 Unauthorized`: RefreshToken inválido, expirado o ya usado
- `429 Too Many Requests`: Demasiados intentos (máximo 10 por minuto)

---

### 8. Cerrar Sesión (Logout)

Cierra la sesión actual revocando el token y la sesión en Redis.

**Endpoint**: `POST /auth/logout`

**Autenticación**: Requerida (JWT)

**Request Headers**:

```http
Authorization: Bearer <access_token>
```

**Response** (201 Created):

```json
{
  "message": "Sesión cerrada exitosamente"
}
```

**Errores**:

- `401 Unauthorized`: No autenticado

---

### 9. Listar Sesiones Activas

Lista todas las sesiones activas del usuario con indicador de sesión actual.

**Endpoint**: `GET /auth/sessions`

**Autenticación**: Requerida (JWT)

**Request Headers**:

```http
Authorization: Bearer <access_token>
```

**Response** (200 OK):

```json
[
  {
    "sessionId": "abc123-def456-ghi789",
    "deviceInfo": "Chrome on Windows",
    "ipAddress": "192.168.1.100",
    "createdAt": "2025-01-10T12:30:00.000Z",
    "lastActivity": "2025-01-10T13:30:00.000Z",
    "expiresAt": "2025-01-10T14:30:00.000Z",
    "isActive": true,
    "isCurrent": true
  },
  {
    "sessionId": "xyz789-uvw456-rst123",
    "deviceInfo": "Firefox on macOS",
    "ipAddress": "192.168.1.101",
    "createdAt": "2025-01-09T10:00:00.000Z",
    "lastActivity": "2025-01-09T11:00:00.000Z",
    "expiresAt": "2025-01-09T12:00:00.000Z",
    "isActive": true,
    "isCurrent": false
  }
]
```

**Errores**:

- `401 Unauthorized`: No autenticado

---

### 10. Revocar Sesión Específica

Revoca una sesión específica del usuario.

**Endpoint**: `DELETE /auth/sessions/:sessionId`

**Autenticación**: Requerida (JWT)

**Request Headers**:

```http
Authorization: Bearer <access_token>
```

**Path Parameters**:

| Parámetro   | Tipo   | Descripción               |
| ----------- | ------ | ------------------------- |
| `sessionId` | string | ID de la sesión a revocar |

**Ejemplo de Request**:

```http
DELETE /auth/sessions/abc123-def456-ghi789
```

**Response** (200 OK):

```json
{
  "message": "Sesión revocada exitosamente"
}
```

**Errores**:

- `401 Unauthorized`: No autenticado
- `404 Not Found`: Sesión no encontrada

---

### 11. Revocar Todas las Sesiones

Revoca todas las sesiones del usuario excepto la sesión actual.

**Endpoint**: `DELETE /auth/sessions`

**Autenticación**: Requerida (JWT)

**Request Headers**:

```http
Authorization: Bearer <access_token>
```

**Response** (200 OK):

```json
{
  "message": "2 sesión(es) revocada(s) exitosamente",
  "revokedCount": 2
}
```

**Errores**:

- `401 Unauthorized`: No autenticado

---

## Códigos de Estado HTTP

| Código                      | Descripción                             | Uso                                               |
| --------------------------- | --------------------------------------- | ------------------------------------------------- |
| `200 OK`                    | Solicitud exitosa                       | GET, DELETE exitosos                              |
| `201 Created`               | Recurso creado exitosamente             | POST exitosos                                     |
| `400 Bad Request`           | Datos inválidos en la solicitud         | Validación fallida                                |
| `401 Unauthorized`          | No autenticado o credenciales inválidas | Token inválido/expirado, credenciales incorrectas |
| `403 Forbidden`             | No autorizado (sin permisos)            | Rol insuficiente, cuenta inactiva                 |
| `404 Not Found`             | Recurso no encontrado                   | Usuario/sesión no existe                          |
| `429 Too Many Requests`     | Límite de tasa excedido                 | Demasiadas peticiones                             |
| `500 Internal Server Error` | Error del servidor                      | Error interno                                     |

---

## Enumeraciones

### UserRole (Rol de Usuario)

| Valor           | Descripción                |
| --------------- | -------------------------- |
| `Superusuario`  | Acceso completo al sistema |
| `Administrador` | Acceso administrativo      |
| `Consultor`     | Acceso de consulta         |

### UserStatus (Estado de Usuario)

| Valor      | Descripción                  |
| ---------- | ---------------------------- |
| `Activo`   | Usuario activo en el sistema |
| `Inactivo` | Usuario desactivado          |

---

## Ejemplos de Flujos Completos

### Flujo 1: Autenticación Completa

```javascript
// 1. Login
POST /auth/login
{
  "identifier": "usuario@empresa.com",
  "password": "MiContraseña@123"
}
// Response: { userId: "...", message: "Código enviado..." }

// 2. Verificar 2FA
POST /auth/verify-code-2fa
{
  "userId": "c8c7b242-6f1f-45fd-a21d-6e4be4e6c376",
  "code": "123456"
}
// Response: { accessToken: "...", refreshToken: "...", user: {...} }

// 3. Usar accessToken en endpoints protegidos
GET /usuarios/perfil
Headers: { Authorization: "Bearer <accessToken>" }
```

### Flujo 2: Restablecer Contraseña

```javascript
// 1. Solicitar restablecimiento
POST /auth/forgot-password
{
  "email": "usuario@empresa.com"
}
// Response: { message: "Si el correo está registrado..." }

// 2. Verificar OTP
POST /auth/verify-otp-reset
{
  "email": "usuario@empresa.com",
  "code": "123456"
}
// Response: { resetToken: "550e8400-...", expiresIn: 300 }

// 3. Restablecer contraseña
POST /auth/reset-password
{
  "resetToken": "550e8400-e29b-41d4-a716-446655440000",
  "newPassword": "NuevaContraseña@2025!",
  "confirmPassword": "NuevaContraseña@2025!"
}
// Response: { message: "Contraseña restablecida correctamente" }
```

### Flujo 3: Renovar Token

```javascript
// Cuando el accessToken expire
POST /auth/refresh-token
{
  "refreshToken": "eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9..."
}
// Response: { accessToken: "...", refreshToken: "...", expiresIn: 3600 }
```

---

## Notas Importantes

### Seguridad

1. **Tokens JWT**: Los tokens son firmados con RS256 (RSA + SHA256)
2. **Whitelist en Redis**: Todos los tokens válidos se almacenan en Redis con prefijos específicos
3. **Rotación de Tokens**: El refreshToken se rota automáticamente en cada renovación
4. **Expiración**:
   - AccessToken: 1 hora
   - RefreshToken: 7 días
   - Códigos 2FA: 5 minutos
   - Códigos OTP: 5 minutos
   - ResetToken: 5 minutos

### Validaciones de Contraseña

Las contraseñas deben cumplir con los siguientes requisitos:

- Mínimo 8 caracteres
- Al menos 1 letra mayúscula
- Al menos 1 letra minúscula
- Al menos 1 número
- Al menos 1 carácter especial (@$!%\*?&#)

### Formato de Fechas

- **Request**: Formato `YYYY-MM-DD` para campos de fecha
- **Response**: Formato ISO 8601 (`YYYY-MM-DDTHH:mm:ss.sssZ`)

### Paginación

Para endpoints con paginación:

- `limit`: Número de elementos por página (default: 10)
- `offset`: Número de elementos a saltar (default: 0)
- La respuesta incluye `total`, `limit`, `offset` y `data`

---

## Contacto y Soporte

Para más información sobre la implementación técnica, consulte:

- [README.md](./README.md) - Documentación general del proyecto
- [JWKS_JWT_DOCUMENTATION.md](./JWKS_JWT_DOCUMENTATION.md) - Documentación de JWT y JWKS
