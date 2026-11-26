import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, Matches, MaxLength } from 'class-validator';
export class ResendEmailDto { @ApiProperty() @Transform(({ value }) => typeof value === 'string' ? value.trim().toLowerCase() : value) @IsEmail() @MaxLength(254) email!: string; }
export class ConfirmEmailDto extends ResendEmailDto { @ApiProperty({ description: 'Six-digit email code. Expires after 10 minutes; maximum five attempts.' }) @IsString() @Matches(/^\d{6}$/) code!: string; }
