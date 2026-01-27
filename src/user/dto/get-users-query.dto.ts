import { IsEnum, IsNumberString, IsOptional } from 'class-validator';
import { UserRole } from '../enums/user-role.enum';
import { UserStatus } from '../enums/user-status.enum';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class GetUsersQueryDto {
  @ApiPropertyOptional({ enum: UserRole, description: 'Filtrar por rol' })
  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;

  @ApiPropertyOptional({ enum: UserStatus, description: 'Filtrar por estado' })
  @IsOptional()
  @IsEnum(UserStatus)
  status?: UserStatus;

  @ApiPropertyOptional({ default: 10, minimum: 1, description: 'Número de usuarios a retornar' })
  @IsOptional()
  @IsNumberString()
  limit?: string;

  @ApiPropertyOptional({ default: 0, minimum: 0, description: 'Desde qué usuario empezar' })
  @IsOptional()
  @IsNumberString()
  offset?: string;
}
