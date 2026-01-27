import {
  IsOptional,
  IsString,
  IsDateString,
  Matches,
  IsEnum,
  MinLength,
  IsBoolean,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { UserRole } from '../enums/user-role.enum';
import { UserStatus } from '../enums/user-status.enum';
import { IsAfterDate } from '../validators/date-range.validator';

export class UpdateUserDto {
  @ApiPropertyOptional({ example: 'Carlos Gracía' })
  @IsOptional()
  @IsString()
  fullName?: string;

  @ApiPropertyOptional({
    example: 'NewPasswordSecure@123!',
    description: 'Nueva contraseña (mínimo 8 carácteres)',
  })
  @IsOptional()
  @IsString()
  @MinLength(8, { message: 'La contraseña debe tener al menos 8 caracteres' })
  password?: string;

  @ApiPropertyOptional({ example: '+57 3101234567' })
  @IsOptional()
  @Matches(/^\+?[0-9\s()-]+$/, {
    message: 'Formato de teléfono inválido',
  })
  phone?: string;

  @ApiPropertyOptional({ example: '2025-01-01' })
  @IsOptional()
  @IsDateString()
  contractStartDate?: Date;

  @ApiPropertyOptional({ example: '2026-01-01' })
  @IsOptional()
  @IsAfterDate('contractStartDate', {
    message: 'La fecha de fin debe ser posterior a la fecha de inicio',
  })
  @IsDateString()
  contractEndDate?: Date;

  @ApiPropertyOptional({ enum: UserRole })
  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;

  @ApiPropertyOptional({ enum: UserStatus })
  @IsOptional()
  @IsEnum(UserStatus)
  status?: UserStatus;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  mustChangePassword?: boolean;
}
