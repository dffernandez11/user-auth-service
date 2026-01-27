import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty } from 'class-validator';
import { Transform, TransformFnParams } from 'class-transformer';

/**
 * DTO para solicitar restablecimiento de contraseña
 */
export class ForgotPasswordDto {
  @ApiProperty({
    example: 'usuario@empresa.com',
    description: 'Correo electrónico del usuario',
    required: true,
  })
  @IsNotEmpty({ message: 'El correo electrónico es requerido' })
  @IsEmail({}, { message: 'Debes proporcionar un correo electrónico válido' })
  @Transform(({ value }: TransformFnParams): string =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  email: string;
}
