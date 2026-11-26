import { ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayUnique, Equals, IsArray, IsBoolean, IsDateString, IsIn, IsInt, IsObject, IsOptional, Max, Min } from 'class-validator';
export class GenerateRoadmapDto {
  @ApiProperty({ enum: [true] }) @IsBoolean() @Equals(true) acknowledgeExternalProcessing!: boolean;
  @ApiProperty({ required: false, minimum: 1, maximum: 52 }) @IsOptional() @IsInt() @Min(1) @Max(52) durationWeeks?: number;
  @ApiProperty({ required: false, format: 'date' }) @IsOptional() @IsDateString({ strict: true }) startDate?: string;
  @ApiProperty({ required: false, minimum: 1, maximum: 50 }) @IsOptional() @IsInt() @Min(1) @Max(50) teamSize?: number;
  @ApiProperty({ required: false, minimum: 1, maximum: 4 }) @IsOptional() @IsInt() @Min(1) @Max(4) sprintDurationWeeks?: number;
  @ApiProperty({ required: false, minimum: 1, maximum: 100 }) @IsOptional() @IsInt() @Min(1) @Max(100) availabilityPercent?: number;
  @ApiProperty({ required: false, enum: ['balanced', 'feature-first', 'validation-first'] }) @IsOptional() @IsIn(['balanced', 'feature-first', 'validation-first']) planningApproach?: 'balanced' | 'feature-first' | 'validation-first';
}
export class ApplyRoadmapDto {
  @ApiProperty() @IsInt() @Min(0) version!: number;
  @ApiProperty({ type: Object }) @IsObject() plan!: unknown;
  @ApiProperty({ type: [Number] }) @IsArray() @ArrayMaxSize(6) @ArrayUnique() @IsInt({ each: true }) @Min(0, { each: true }) @Max(5, { each: true }) selected!: number[];
}
