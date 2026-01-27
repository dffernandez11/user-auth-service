/**
 * AuthService
 *
 * Servicio de autenticación y gestión de sesiones.
 *
 * Responsabilidades:
 * - Autenticación con 2FA
 * - Gestión de contraseñas (cambio, reseteo)
 * - Generación y renovación de tokens JWT
 * - Control de sesiones activas
 */
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';

import { TwoFADto } from './dto/two-fa.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { VerifyOtpResetDto } from './dto/verify-otp-reset.dto';
import { LoginDto } from './dto/login.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { ChangePasswordDto } from './dto/change-password.dto';

import { UserStatus } from '../user/enums/user-status.enum';
import { AuthResponse } from './interfaces/auth-response.interface';
import { SessionMetadata } from './interfaces/session.interface';
import { VerifyOtpResetResponse } from './interfaces/password-reset.interface';
import { RefreshTokenPayload } from './interfaces/refresh-token-payload.interface';

import { TwoFAGenerator } from './utils/two-fa-generator';

import { UserService } from '../user/user.service';
import { TokenService } from './services/token.service';
import { PasswordResetService } from './services/password-reset.service';
import { TwoFACodeService } from './services/two-fa-code.service';
import { SessionService } from './services/session.service';
import { RabbitMQService } from '../rabbitmq/rabbitmq.service';

/**
 * Servicio de autenticación
 *
 * Gestiona el flujo completo de autenticación con 2FA,
 * gestión de contraseñas y control de sesiones.
 */
@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly userService: UserService,
    private readonly passwordResetService: PasswordResetService,
    private readonly twoFACode: TwoFACodeService,
    private readonly tokenService: TokenService,
    private readonly sessionService: SessionService,
    private readonly rabbitmqService: RabbitMQService,
  ) {}

  /**
   * Inicia el proceso de autenticación:
   * - Verifica si existe el usuario por email o username
   * - Valida que el usuario esté activo
   * - Valida que el contrato esté vigente
   * - Valida la contraseña.
   * - Genera y almacena un código de verificació 2FA.
   *
   * @param loginDto - Credenciales del usuario (identificador y contraseña)
   * @returns - Mensaje + userId para el siguiente paso (verificación 2FA)
   */
  async login(loginDto: LoginDto): Promise<{ message: string; userId: string }> {
    const { identifier, password } = loginDto;

    const user = await this.userService.findByIdentifier(identifier);

    if (!user) {
      throw new UnauthorizedException('Credenciales inválidas');
    }

    // Validar estado del usuario
    if (user.status !== UserStatus.Active) {
      this.logger.warn(`Intento de login de usuario inactivo: ${user.id}`);
      throw new ForbiddenException('Cuenta inactiva. Contacta al administrador.');
    }

    // Validar vigencia del contrato
    const now = new Date();
    const contractStar = new Date(user.contractStartDate);
    const contractEnd = new Date(user.contractEndDate);

    if (now < contractStar) {
      this.logger.warn(`Intento de login antes de inicio de contrato: ${user.id}`);
      throw new ForbiddenException('Tu contrato aún no ha iniciado.');
    }

    if (now > contractEnd) {
      this.logger.warn(`Intento de login con contrato expirado: ${user.id}`);
      throw new ForbiddenException('Tu contrato ha expirado. Contacta al administrador.');
    }

    // Validar contraseña
    const isValid = await this.userService.validatePassword(user.id, password);

    if (!isValid) {
      this.logger.warn(`Intento de login con contraseña incorrecta: ${user.id}`);
      throw new UnauthorizedException('Credenciales inválidas');
    }

    // Generar código 2FA (6 dígitos aleatorios)
    const twoFACode = TwoFAGenerator.generateCode();

    // Guardar en Redis con TTL de 5 minutos
    await this.twoFACode.saveCode(user.id, twoFACode);
    this.logger.log(`[2FA] Código generado para usuario: ${user.id}`);

    // TODO: Integrar con servicio de mensajería (correo)
    await this.rabbitmqService.publishTwoFACode(user.email, twoFACode);

    return {
      message: 'Código de verificación enviado al correo',
      userId: user.id,
    };
  }

  /**
   * Inicia el proceso de restablecimiento de contraseña
   * - Valida que el email existe
   * - Genera OTP + resetToken vinculados
   * - Publica evento en RabbitMQ para envío de correo
   *
   * @param dto - Email del usuario
   * @returns - Mensaje de confirmación
   */
  async forgotPassword(dto: ForgotPasswordDto): Promise<{ message: string }> {
    const { email } = dto;

    // Bucar usuario por email
    const user = await this.userService.findByIdentifier(email);

    if (!user) {
      /**
       * Por seguridad, no revelar si el email existe o no
       * Retornar el mismo mensaje en ambos casos
       */
      this.logger.warn(`[PASSWORD RESET] Email no encontrado: ${email}`);
      return {
        message: 'Si el correo está registrado, recibirás un código de verificación',
      };
    }

    // Generar código OTP de 6 dígitos
    const otpCode = TwoFAGenerator.generateCode(6);

    // Crear solicitud de reset en Redis (OTP + resetToken vinculados)
    await this.passwordResetService.createPasswordResetRequest(user.id, user.email, otpCode);
    this.logger.log(`[OTP] Código generado para usuario: ${user.id}`);

    // Publicar evento en RabbitMQ para envío de correo
    // NOTA: El email contendrá el código OTP visible
    await this.rabbitmqService.publishPasswordResetOtp(user.email, otpCode);

    return {
      message: 'Si el correo está registrado, recibirás un código de verificación',
    };
  }

  /**
   * Restablece la contraseña usando resetToken
   * - Valida que las contraseñas coincidan
   * - Valida el resetToken (un solo uso)
   * - Actualiza la contraseña en la BD
   * - Revoca el resetToken
   * - Revoca todas las sesiones activas del usuario
   *
   * @param dto - resetToken + nueva contraseña
   * @returns - Mensaje de confirmación
   */
  async resetPassword(
    dto: ResetPasswordDto,
    sessionMetadata: SessionMetadata,
  ): Promise<{ message: string }> {
    const { resetToken, newPassword, confirmPassword } = dto;

    // Validar coincidencia entre las contraseñas
    if (newPassword !== confirmPassword) {
      throw new BadRequestException('Las contraseñas no coinciden');
    }

    try {
      // Validar y consumir resetToken (marcar como usado)
      const tokenData = await this.passwordResetService.validateAndConsumeResetToken(resetToken);

      if (!tokenData) {
        this.logger.warn(`[PASSWORD RESET] Intento de usar resetToken inválido: ${resetToken}`);
        throw new UnauthorizedException('Token de restablecimiento inválido o expirado');
      }

      // Obtener usuario
      const user = await this.userService.findOne(tokenData.userId);

      if (!user) {
        throw new NotFoundException('Usuario no encontrado');
      }

      // Hashear nueva contraseña
      const hashedPassword = await this.userService.hashPassword(newPassword);

      // Actualiza contraseña en BD
      await this.userService.updatePassword(user.id, hashedPassword);

      this.logger.log(`[PASSWORD RESET] Contraseña restablecida para usuario: ${user.id}`);

      // Revocar todas las sesiones activas del usuario
      // Forzar al usuario a iniciar sesión nuevamente con la nueva contraseña
      try {
        const revokedCount = await this.sessionService.forceRevokeAllUserSessions(user.id);
        this.logger.log(
          `[PASSWORD RESET] ${revokedCount} sesión(es) revocada(s) para usuario: ${user.id}`,
        );
      } catch (error) {
        // Di falla la revocación de sesiones, solo logueamos
        // No afecta el éxito del cambio de contraseña
        this.logger.error(
          `[PASSWORD RESET] Error al revocar sesiones para usuario: ${user.id}`,
          (error as Error).message,
        );
      }

      // Publicar evento en RabbitMQ - Notificar cambio de contraseña
      await this.rabbitmqService.publishPasswordChanged(
        user.email,
        sessionMetadata.ipAddress,
        sessionMetadata.userAgent && sessionMetadata.deviceInfo,
      );

      return {
        message:
          'Contraseña restablecida correctamente. Puede iniciar sesión con tu nueva contraseña.',
      };
    } catch (error) {
      this.logger.error(
        `[PASSWORD RESET] Error al restablecer la contraseña`,
        (error as Error).message,
      );

      // Re-lanzar si es un error controlado
      if (error instanceof UnauthorizedException || error instanceof BadRequestException) {
        throw error;
      }

      // Error inesperado
      throw new InternalServerErrorException('Error al restablecer la contraseña');
    }
  }

  /**
   * Cambia la contraseña de un usuario autenticado
   *
   * Requiere re-autenticación con contraseña actual.
   * Revoca todas las sesiones excepto la actual.
   *
   * @param userId - ID del usuario autenticado
   * @param dto - Contraseñas actual, nueva y confirmación
   * @param sessionMetadata - Información de la sesión para notificación
   * @returns - Mensaje de confirmación
   */
  async changePassword(
    userId: string,
    dto: ChangePasswordDto,
    sessionMetadata: SessionMetadata,
  ): Promise<{ message: string }> {
    const { currentPassword, newPassword, confirmPassword } = dto;

    // Validar que las contraseñas nuevas coincidan
    if (newPassword !== confirmPassword) {
      throw new BadRequestException('Las contraseña no coinciden');
    }

    // Validar que la nueva contraseña sea diferente de la actual
    if (currentPassword === newPassword) {
      throw new BadRequestException('La nueva contraseña debe ser diferente de la actual');
    }

    // Obtener usuario
    const user = await this.userService.findOne(userId);

    if (!user) {
      throw new NotFoundException('Usuario no encontrado');
    }

    // Validar contraseña actual (re-autenticación)
    const isValidPassword = await this.userService.validatePassword(userId, currentPassword);

    if (!isValidPassword) {
      this.logger.warn(`[CHANGE PASSWORD] Contraseña actual incorrecta para usuario: ${userId}`);
      throw new UnauthorizedException('Contraseña actual incorrecta');
    }

    // Hashea nueva contraseña
    const hashedPassword = await this.userService.hashPassword(newPassword);

    // Actualiza contraseña en BD
    await this.userService.updatePassword(userId, hashedPassword);

    this.logger.log(`[CHANGE PASSWORD] Contraseña actualizada para usuario: ${userId}`);

    // Revocar otras sesiones (excepto la actual)
    // Forzando al usuario a iniciar sesión nuevamente en otros dispositivos
    try {
      const revokedCount = await this.sessionService.revokeAllUserSessions(userId);
      this.logger.log(
        `[CHANGE PASSWORD] ${revokedCount} sesión(es) revocada(s) para usuario: ${userId}`,
      );
    } catch (error) {
      this.logger.error(
        `[CHANGE PASSWORD] Error al revocar sesiones para usuario: ${userId}`,
        (error as Error).message,
      );
    }

    // Publicar evento en RabbitMQ - Notificar cambio de contraseña
    await this.rabbitmqService.publishPasswordChanged(
      user.email,
      sessionMetadata.ipAddress,
      sessionMetadata.userAgent && sessionMetadata.deviceInfo,
    );

    return {
      message: 'Contraseña actualizada correctamente',
    };
  }

  /**
   * Cierra sesión revocando el accessToken
   * - Elimina accessToken de whitelist en Redis
   * - Elimina la sesión actual
   * - El token deja de ser valido en próximas validaciones
   * - No revoca refreshToken, ya que se elimina automáticamente en rotación
   *
   * @param jti - ID del accessToken
   */
  async logout(jti: string, userId: string): Promise<{ message: string }> {
    // Revocar accessToken de whitelist
    await this.tokenService.revokeAccessToken(jti);

    // Revocar sesión
    await this.sessionService.revokeSession(userId, jti);

    this.logger.log(`Sesión cerrada para usuario: ${userId} (token: ${jti})`);

    return {
      message: 'Sesión cerrada exitosamente',
    };
  }

  /**
   * Verifica el código 2FA:
   * - Válida si el código es correcto y no ha expirado.
   * - Elimina el código una vez validado.
   * - Genera un JWT que contiene ID, email, username y rol del usuario.
   *
   * @param dto - userId + código 2FA.
   * @param sessionMetadata - Datos para crear la sesión.
   * @returns - AccessToken + RefreshToken + Tiempo de Expiración.
   */
  async verifyTwoFACode(dto: TwoFADto, sessionMetadata: SessionMetadata): Promise<AuthResponse> {
    const { userId, code } = dto;

    // Verificar que el usuario existe
    const user = await this.userService.findOne(userId);
    if (!user) {
      throw new UnauthorizedException('Usuario no válido');
    }

    // Validar código contra Redis
    const isValid = await this.twoFACode.validateCode(userId, code);
    if (!isValid) {
      this.logger.warn(`[2FA] Intento fallido de verificación para usuario: ${userId}`);
      throw new UnauthorizedException('Código incorrecto o expirado');
    }

    // Eliminar código de Redis (un solo uso)
    await this.twoFACode.deleteCode(userId);

    this.logger.log(`Usuario ${userId} autenticado exitosamente`);

    // Generar par de tokens (access + refresh) y registrar en Redis
    const { accessToken, refreshToken, expiresIn, jti } = await this.tokenService.generateTokenPair(
      {
        userId: user.id,
        username: user.username,
        role: user.role || '',
      },
    );

    // Crear sesión en Redis
    await this.sessionService.createSession(user.id, jti, sessionMetadata, expiresIn);

    // Retornar AccessToken + RefreshToken
    return {
      accessToken,
      refreshToken,
      expiresIn,
      tokenType: 'Bearer',
    };
  }

  /**
   * Verifica el código OTP para reseteo de contraseña
   *
   * Valida el código OTP enviado por correo y activa el resetToken
   * que permite restablecer la contraseña.
   *
   * @param dto - Email y código OTP
   * @returns - resetToken válido y tiempo de expiración
   */
  async verifyOtpForPasswordReset(dto: VerifyOtpResetDto): Promise<VerifyOtpResetResponse> {
    const { email, code } = dto;

    // Buscar usuario por email
    const user = await this.userService.findByIdentifier(email);

    if (!user) {
      this.logger.warn(`[PASSWORD RESET] Intento de verificación con email inexistente: ${email}`);
      throw new UnauthorizedException('Código incorrecto o expirado');
    }

    // Verificar OTP y activar resetToken
    const resetToken = await this.passwordResetService.verifyOtpAndActivateToken(
      user.id,
      user.email,
      code,
    );

    if (!resetToken) {
      this.logger.warn(`[PASSWORD RESET] OTP inválido para usuario: ${user.id}`);
      throw new UnauthorizedException('Cödigo incorrecto o expirado');
    }

    this.logger.log(`[PASSWORD RESET] OTP verificado para usuario: ${user.id}`);

    // Retornar resetToken al cliente
    return {
      resetToken,
      expiresIn: this.passwordResetService.getTokenExpirationSeconds(),
      message: 'Código verificado correctamente. Puees restablecer tu contraseña',
    };
  }

  /**
   * Renueva tokens usando refresh token
   * - Decodifica refresToken para obtener 'userId'
   * - Obtiene datos ACTUALIZADOS del usuario
   * - Valida y renueva tokens (con rotación)
   * - Crea sesión para el nuevo token
   * - Retorna nuevo par de tokens
   *
   * @param dto - DTO con refresh tokens
   * @param sessionMetadata - Información del dispositivo/IP para crear la sesión
   * @returns - Nuevo par de tokens
   */
  async refreshToken(
    dto: RefreshTokenDto,
    sessionMetadata: SessionMetadata,
  ): Promise<AuthResponse> {
    const { refreshToken } = dto;

    try {
      // Decodificar token para obtener userId
      const decoded = this.tokenService['jwtService'].decode<RefreshTokenPayload>(refreshToken);

      if (!decoded || !decoded.sub) {
        throw new UnauthorizedException('RefreshToken inválido');
      }

      // Obtener datos ACTUALIZADOS del usuario
      const user = await this.userService.findOne(decoded.sub);

      if (!user) {
        throw new UnauthorizedException('Usuario no encontrado');
      }

      // Validar refreshToken y generar nuevo par de tokens
      const {
        accessToken,
        refreshToken: newRefreshToken,
        expiresIn,
        jti,
      } = await this.tokenService.refreshAccessToken(refreshToken, {
        userId: user.id,
        username: user.username,
        role: user.role || '',
      });

      // Crear sesión para el nuevo token
      await this.sessionService.createSession(user.id, jti, sessionMetadata, expiresIn);

      this.logger.log(`Tokens renovados y sesión creada para usuario: ${user.id}`);

      return {
        accessToken,
        refreshToken: newRefreshToken,
        expiresIn,
        tokenType: 'Bearer',
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
      this.logger.error(`Intento de RefreshToken fallido`, errorMessage);
      throw error;
    }
  }
}
