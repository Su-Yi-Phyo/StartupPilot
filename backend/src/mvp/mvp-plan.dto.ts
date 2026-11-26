import { ArrayMaxSize, ArrayUnique, Equals, IsArray, IsBoolean, IsInt, IsObject, Max, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
export class GenerateMvpDto { @ApiProperty({ enum: [true] }) @IsBoolean() @Equals(true) acknowledgeExternalProcessing!: boolean; }
export class ApplyMvpDto {
  @ApiProperty({ minimum: 0 }) @IsInt() @Min(0) version!: number;
  @ApiProperty({ type: Object }) @IsObject() plan!: unknown;
  @ApiProperty({ type: [Number] }) @IsArray() @ArrayMaxSize(8) @ArrayUnique() @IsInt({ each: true }) @Min(0, { each: true }) @Max(7, { each: true }) selected!: number[];
}
