import { IsNotEmpty, IsUUID, Matches } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class TwoFADto {
  @ApiProperty({ example: '1c79f3b1-47d3-4f67-87a3-eaeaad8e8bd2' })
  @IsNotEmpty()
  @IsUUID()
  userId: string;

  @ApiProperty({ example: '123456' })
  @IsNotEmpty()
  @Matches(/^\d{6}$/, { message: 'El código debe tener exactamente 6 dígitos numéricos' })
  code: string;
}
