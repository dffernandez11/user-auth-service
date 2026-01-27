/**
 * DTO para endpoint de Refresh Token
 */
import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class RefreshTokenDto {
  @ApiProperty({
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
    description: 'RefreshToken para obtener un nuevo AccessToken',
  })
  @IsNotEmpty({ message: 'El refreshToken es requerido' })
  @IsString({ message: 'El refreshToken debe ser un string' })
  refreshToken: string;
}
