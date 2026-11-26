import { Transform } from 'class-transformer';
import { IsEmail, IsString, Length, Matches, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class RegisterDto {
  @ApiProperty({ example: 'Alex', minLength: 1, maxLength: 100 })
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @Length(1, 100)
  name!: string;

  @ApiProperty({ example: 'alex@example.com', format: 'email', maxLength: 254 })
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim().toLowerCase() : value)
  @IsString()
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @ApiProperty({ example: 'MyPassword12!', minLength: 12, maxLength: 128, pattern: '^\\S+$', writeOnly: true })
  @IsString()
  @Length(12, 128)
  @Matches(/^\S+$/u, { message: 'password must not contain whitespace' })
  password!: string;
}

export class RegisteredUserDto {
  @ApiProperty({ required: false }) verificationRequired?: boolean;
  @ApiProperty({ required: false }) verificationEmailSent?: boolean;
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ format: 'email' })
  email!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: Date;
}
