import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Length, Matches } from 'class-validator';
import { Match } from '../decorators/match.decorator';

/**
 * DTO para cambiar contraseña (usuario autenticado)
 *
 * CASO DE USO:
 * - Cambio de contraseña desde perfil/configuración
 */
export class ChangePasswordDto {
  @ApiProperty({
    example: 'ContraseñaActual@2025!',
    description: 'Contraseña actual del usuario (para re-autenticación)',
    required: true,
  })
  @IsNotEmpty({ message: 'La contraseña actual es requerida' })
  @IsString({ message: 'La contraseña debe ser un texto' })
  currentPassword: string;

  @ApiProperty({
    example: 'NuevaContraseña@2025!',
    description: 'Nueva contraseña del usuario',
    required: true,
    minLength: 8,
    maxLength: 100,
  })
  @IsNotEmpty({ message: 'La nueva contraseña es requerido' })
  @IsString({ message: 'La contraseña debe ser un texto' })
  @Length(8, 100, { message: 'La contraseña debe tener entre 8 y 16 caracteres' })
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#])[A-Za-z\d@$!%*?&#]{8,}$/, {
    message:
      'La contraseña debe contener al menos: 1 mayúscula, 1 minúscula, 1 número y 1 carácter especial',
  })
  newPassword: string;

  @ApiProperty({
    example: 'NuevaContraseña@2025!',
    description: 'Confirmación de la nueva contraseña',
    required: true,
  })
  @IsNotEmpty({ message: 'La confirmación de contraseña es requerida' })
  @IsString({ message: 'La confirmación debe ser un texto' })
  @Match('newPassword', { message: 'Las contraseñas no coinciden' })
  confirmPassword: string;
}
