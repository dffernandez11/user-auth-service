import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MinLength,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { UserRole } from '../enums/user-role.enum';
import { IsAfterDate } from '../validators/date-range.validator';

export class CreateUserDto {
  @ApiProperty({ example: 'Juan Pérez' })
  @IsNotEmpty()
  @IsString()
  fullName: string;

  @ApiProperty({ example: 'juan.perez@empresa.com' })
  @IsNotEmpty()
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'juanperez' })
  @IsNotEmpty()
  @IsString()
  @MinLength(4)
  username: string;

  // Password ya NO es requerido, se genera automáticamente
  @ApiProperty({
    required: false,
    description:
      'Contraseña opcional. Si no se proporciona, se genera una temporal automáticamente.',
  })
  @IsOptional()
  @IsString()
  @MinLength(8)
  password?: string;

  @ApiProperty({ example: '+57 300 123 4567' })
  @IsNotEmpty()
  @IsString()
  phone?: string;

  @ApiProperty({ enum: UserRole, example: UserRole.Administrator })
  @IsNotEmpty()
  @IsEnum(UserRole)
  role: UserRole;

  @ApiProperty({ example: '2025-01-10' })
  @IsNotEmpty()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'La fecha debe contener el formato YYYY-MM-DD' })
  contractStartDate: string;

  @ApiProperty({ example: '2025-01-10' })
  @IsNotEmpty()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'La fecha debe contener el formato YYYY-MM-DD' })
  @IsAfterDate('contractStartDate', {
    message: 'La fecha de fin debe ser posterior a la fecha de inicio',
  })
  contractEndDate: string;
}
