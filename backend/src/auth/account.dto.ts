import { ApiProperty, PickType } from '@nestjs/swagger';
import { IsString, Length, Matches } from 'class-validator';
import { RegisterDto } from '../users/register.dto';

export class UpdateProfileDto extends PickType(RegisterDto, ['name'] as const) {}

export class ChangePasswordDto {
  @ApiProperty({ minLength: 12, maxLength: 128, writeOnly: true, description: 'Your existing password. It is checked exactly as entered.' })
  @IsString()
  @Length(12, 128)
  currentPassword!: string;

  @ApiProperty({ minLength: 12, maxLength: 128, pattern: '^\\S+$', writeOnly: true, example: 'MyNewPassword12!' })
  @IsString()
  @Length(12, 128)
  @Matches(/^\S+$/u, { message: 'newPassword must not contain whitespace' })
  newPassword!: string;
}
