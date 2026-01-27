/**
 * SessionResponseDto
 *
 * DTO de respuesta para información de sesión.
 *
 * Uso en:
 * - GET /auth/sessions → Listar sesiones del usuario
 */
import { ApiProperty } from '@nestjs/swagger';

export class SessionResponseDto {
  @ApiProperty({
    example: 'abc123-def456-ghi789',
    description: 'ID de la sesión (jti del token)',
  })
  sessionId: string;

  @ApiProperty({
    example: 'Chrome on Windows',
    description: 'Información del dispositivo',
  })
  deviceInfo: string;

  @ApiProperty({
    example: '192.168.1.100',
    description: 'Dirección IP del cliente',
  })
  ipAddress: string;

  @ApiProperty({
    example: '2025-01-10T12:30:00Z',
    description: 'Fecha de creación de la sesión',
  })
  createdAt: string;

  @ApiProperty({
    example: '2025-01-10T01:30:00Z',
    description: 'Fecha de la última actividad',
  })
  lastActivity: string;

  @ApiProperty({
    example: '2025-01-10T02:30:00Z',
    description: 'Fecha de expiración',
  })
  expiresAt: string;

  @ApiProperty({
    example: true,
    description: 'Estado de la sesión',
  })
  isActive: boolean;

  @ApiProperty({
    example: false,
    description: 'Estado de la sesión actual (desde donde hace consultas)',
  })
  isCurrent: boolean;
}
