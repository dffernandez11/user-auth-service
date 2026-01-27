import { IsNotEmpty, IsString, Length, Matches } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { Transform, TransformFnParams } from 'class-transformer';

export class LoginDto {
  @ApiProperty({
    example: 'usuario@empresa.com / nombre_de_usuario',
    description: 'Email o nombre de usuario',
    required: true,
  })
  @IsNotEmpty({ message: 'El identificador es requerido' })
  @IsString({ message: 'El identificador debe ser un texto' })
  @Length(3, 100, { message: 'El identificador debe tener entre 3 y 100 caracteres' })
  @Transform(({ value }: TransformFnParams): string =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @Matches(/^[a-zA-Z0-9@._-]+$/, {
    message: 'El identificador contiene caracteres no permitidos',
  })
  identifier: string;

  @ApiProperty({
    example: 'Contraseñ@Segura123!',
    description: 'Contraseña del usuario',
    required: true,
  })
  @IsNotEmpty({ message: 'La contraseña es requerida' })
  @IsString({ message: 'La contraseña debe ser un texto' })
  @Length(8, 100, { message: 'La contraseña debe tener entre 8 y 100 caracteres' })
  password: string;
}
