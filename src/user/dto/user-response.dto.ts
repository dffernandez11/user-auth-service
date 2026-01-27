import { ApiProperty } from '@nestjs/swagger';
import { UserRole } from '../enums/user-role.enum';
import { UserStatus } from '../enums/user-status.enum';

export class UserResponseDto {
  @ApiProperty({ example: 'c8c7b242-6f1f-45fd-a21d-6e4be4e6c376' })
  id: string;

  @ApiProperty({ example: 'Juan Pérez' })
  fullName: string;

  @ApiProperty({ example: 'juan.perez@email.com' })
  email: string;

  @ApiProperty({ example: 'juanperez' })
  username: string;

  @ApiProperty({ example: '+57 3123456789' })
  phone: string;

  @ApiProperty({ enum: UserRole, example: UserRole.Consultant })
  role: UserRole;

  @ApiProperty({ example: '2025-05-01' })
  contractStartDate: Date;

  @ApiProperty({ example: '2026-05-01' })
  contractEndDate: Date;

  @ApiProperty({ enum: UserStatus, example: UserStatus.Active })
  status: UserStatus;

  @ApiProperty({ example: '2025-05-14T18:35:12.000Z' })
  createdAt: Date;

  @ApiProperty({ example: true })
  mustChangePassword: boolean;

  @ApiProperty({ example: '2025-11-01' })
  lastChangePassword: Date;
}
