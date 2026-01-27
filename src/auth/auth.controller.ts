/**
 * auth.controller.ts
 *
 * Controlador REST para autenticación y gestión de sesiones.
 *
 * Endpoints:
 * - Login con 2FA
 * - Gestión de contraseñas (cambio, reseteo)
 * - Renovación de tokens
 * - Gestión de sesiones activas
 */
import { Body, Post, Controller, UseGuards, Req, Get, Delete, Param } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request } from 'express';

import { JwtAuthGuard } from './guard/jwt-auth.guard';

import { LoginDto } from './dto/login.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { TwoFADto } from './dto/two-fa.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { VerifyOtpResetDto } from './dto/verify-otp-reset.dto';

import { RequestUser } from './interfaces/request-user.interface';
import { DeviceInfoExtractor } from './utils/device-info.extractor';

import { AuthService } from './auth.service';
import { SessionService } from './services/session.service';

/**
 * Controlador de autenticación
 *
 * Gestiona todos los endpoints relacionados con autenticación,
 * gestión de contraseñas y sesiones de usuario.
 */
@ApiTags('Autenticación')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly sessionService: SessionService,
  ) {}

  @Post('login')
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @ApiOperation({ summary: 'Iniciar sesión con email o username' })
  @ApiResponse({ status: 201, description: 'Credenciales válidas, código 2FA enviado' })
  @ApiResponse({ status: 401, description: 'Credenciales inválidas' })
  @ApiResponse({ status: 403, description: 'Cuenta inactiva o contrato expirado' })
  @ApiResponse({ status: 429, description: 'Demasiados intentos' })
  async login(@Body() loginDto: LoginDto) {
    return this.authService.login(loginDto);
  }

  @Post('forgot-password')
  @Throttle({ default: { limit: 3, ttl: 60000 } })
  @ApiOperation({
    summary: 'Solicitar restablecimiento de contraseña',
    description:
      'Genera un código OTP y lo envía al correo del usuario. El código es válido por 5 minutos',
  })
  @ApiResponse({
    status: 201,
    description: 'Código OTP enviado al correo (si existe)',
    schema: {
      example: {
        message: 'Si el correo está registrado, recibirás un código de verificación',
      },
    },
  })
  @ApiResponse({ status: 429, description: 'Demasiado intentos' })
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto);
  }

  @Post('reset-password')
  @Throttle({ default: { limit: 3, ttl: 60000 } })
  @ApiOperation({
    summary: 'Restablecer contraseña con resetToken',
    description:
      'Combia la contraseña del usuario usando el resetToken obtenido tras verificar el OTP. El token solo puede ser usado una vez.',
  })
  @ApiResponse({
    status: 201,
    description: 'Contraseña restablecida correctamente',
    schema: {
      example: {
        message:
          'Contraseña restablecida correctamente. Puedes iniciar sesión con tu nueva contraseña.',
      },
    },
  })
  @ApiResponse({ status: 400, description: 'La contraseñas no coinciden o formato inválido' })
  @ApiResponse({ status: 401, description: 'Token de restablecimiento inválido o expirado' })
  @ApiResponse({ status: 429, description: 'Demasiado intentos' })
  async resetPassword(@Req() req: Request, @Body() dto: ResetPasswordDto) {
    // Extraer información del dispositivo e IP
    const sessionMetadata = {
      deviceInfo: DeviceInfoExtractor.extractDeviceInfo(req.headers['user-agent'] || ''),
      ipAddress: DeviceInfoExtractor.extractIpAddress(req),
      userAgent: req.headers['user-agent'] || 'Unknown',
    };
    return this.authService.resetPassword(dto, sessionMetadata);
  }

  @Post('change-password')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @ApiOperation({
    summary: 'Cambiar contraseña (usuario autenticado)',
    description:
      'Permite a un usuario autenticado cambiar su contraseña proporcionando la contraseña actual.',
  })
  @ApiResponse({
    status: 201,
    description: 'Contrasela actualizada correctamente',
    schema: {
      example: {
        message: 'Contraseña actualizada correctamente',
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'Las contraseñas no coinciden o la nueva contraseña es igual a la actual',
  })
  @ApiResponse({
    status: 401,
    description: 'No autenticado o contraseña actual incorrecta',
  })
  @ApiResponse({ status: 429, description: 'Demasiados intentos' })
  async changePassword(@Req() req: Request, @Body() dto: ChangePasswordDto) {
    const user = req.user as RequestUser;
    // Extraer información del dispositivo e IP
    const sessionMetadata = {
      deviceInfo: DeviceInfoExtractor.extractDeviceInfo(req.headers['user-agent'] || ''),
      ipAddress: DeviceInfoExtractor.extractIpAddress(req),
      userAgent: req.headers['user-agent'] || 'Unknown',
    };
    return this.authService.changePassword(user.sub, dto, sessionMetadata);
  }

  @Post('logout')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Cerrar sesión (revocar token y sesión)' })
  @ApiResponse({ status: 201, description: 'Sesión cerrada' })
  @ApiResponse({ status: 401, description: 'No autenticado' })
  async logout(@Req() req: Request) {
    const user = req.user as RequestUser;
    return this.authService.logout(user.jti, user.sub);
  }

  @Post('verify-code-2fa')
  @Throttle({ default: { limit: 3, ttl: 60000 } })
  @ApiOperation({ summary: 'Verificar código 2FA y emitir tokens JWT' })
  @ApiResponse({
    status: 201,
    description: 'Tokens emitidos + sesión creada',
  })
  @ApiResponse({ status: 401, description: 'Código inválido o expirado' })
  @ApiResponse({ status: 429, description: 'Demasiados intentos' })
  async verifyCode(@Body() dto: TwoFADto, @Req() req: Request) {
    // Extraer información del dispositivo e IP
    const sessionMetadata = {
      deviceInfo: DeviceInfoExtractor.extractDeviceInfo(req.headers['user-agent'] || ''),
      ipAddress: DeviceInfoExtractor.extractIpAddress(req),
      userAgent: req.headers['user-agent'] || 'Unknown',
    };

    return this.authService.verifyTwoFACode(dto, sessionMetadata);
  }

  @Post('verify-otp-reset')
  @Throttle({ default: { limit: 3, ttl: 60000 } })
  @ApiOperation({
    summary: 'Verificar código OTP para restablecer contraseña',
    description: 'Valida el código OTP y retorna un resetToken único de 5 minutos de validez.',
  })
  @ApiResponse({
    status: 201,
    description: 'OTP verificado correctamente. ResetToken generado.',
    schema: {
      example: {
        resetToken: '550e8400-e29b-41d4-a716-446655440000',
        expiresIn: 900,
        message: 'Código verificado correctamente. Puedes restablecer tu contraseña.',
      },
    },
  })
  @ApiResponse({ status: 401, description: 'Cödigo incorrecto o expirado' })
  @ApiResponse({ status: 429, description: 'Demasiados intentos' })
  async verifyOtpForPasswordReset(@Body() dto: VerifyOtpResetDto) {
    return this.authService.verifyOtpForPasswordReset(dto);
  }

  @Post('refresh-token')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ApiOperation({ summary: 'Renovar AccessToken usando RefreshToken' })
  @ApiResponse({
    status: 201,
    description: 'Nuevo par de tokens emitidos (rotación automática)',
  })
  @ApiResponse({ status: 401, description: 'RefreshToken inválido, expirado o ya usado' })
  @ApiResponse({ status: 429, description: 'Demasiados intentos' })
  async refreshToken(@Body() dto: RefreshTokenDto, @Req() req: Request) {
    // Extraer información del dispositivo e IP para crear la sesión
    const sessionMetadata = {
      deviceInfo: DeviceInfoExtractor.extractDeviceInfo(req.headers['user-agent'] || ''),
      ipAddress: DeviceInfoExtractor.extractIpAddress(req),
      userAgent: req.headers['user-agent'] || 'Unknown',
    };

    return this.authService.refreshToken(dto, sessionMetadata);
  }

  @Get('sessions')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Listar todas las sesiones activas del usuario' })
  @ApiResponse({
    status: 200,
    description: 'Lista de sesiones activas con indicador de sesión actual',
  })
  @ApiResponse({ status: 401, description: 'No autenticado' })
  async getSessions(@Req() req: Request) {
    const user = req.user as RequestUser;
    const sessions = await this.sessionService.getUserSessions(user.sub);

    // Marcar la sesión actual
    return sessions.map((session) => ({
      ...session,
      isCurrent: session.sessionId === user.jti,
    }));
  }

  @Delete('sessions/:sessionId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Revocar una sesión específica' })
  @ApiResponse({ status: 200, description: 'Sesión revocada exitosamente' })
  @ApiResponse({ status: 401, description: 'No autenticado' })
  @ApiResponse({ status: 404, description: 'Sesión no encontrada' })
  async revokeSession(@Req() req: Request, @Param('sessionId') sessionId: string) {
    const user = req.user as RequestUser;
    await this.sessionService.revokeSession(user.sub, sessionId);

    return {
      message: 'Sesión revocada exitosamente',
    };
  }

  @Delete('sessions')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Revocar todas las sesiones excepto la actual' })
  @ApiResponse({
    status: 200,
    description: 'Sesiones revocadas (excepto la actual)',
  })
  @ApiResponse({ status: 401, description: 'No autenticado' })
  async revokeAllSessions(@Req() req: Request) {
    const user = req.user as RequestUser;
    const count = await this.sessionService.revokeAllUserSessions(user.sub, user.jti);

    return {
      message: `${count} sesión(es) revocada(s) exitosamente`,
      revokedCount: count,
    };
  }
}
