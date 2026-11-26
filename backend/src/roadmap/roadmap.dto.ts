import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { ArrayMaxSize, ArrayUnique, IsArray, IsDateString, IsIn, IsOptional, IsString, IsUUID, Length, Matches, MaxLength, ValidateIf } from 'class-validator';
import { statuses } from '../mvp/mvp.dto';
export class CreateMilestoneDto {
  @ApiProperty({ maxLength: 150 }) @Transform(({ value }) => typeof value === 'string' ? value.trim() : value) @IsString() @Length(1, 150) title!: string;
  @ApiPropertyOptional({ type: String, maxLength: 2000, nullable: true }) @Transform(({ value }) => typeof value === 'string' ? value.trim() : value) @IsOptional() @IsString() @MaxLength(2000) description?: string | null;
  @ApiPropertyOptional({ type: String, format: 'date', nullable: true, description: 'Optional milestone start. Must not be later than targetDate when both are set.' }) @IsOptional() @Matches(/^\d{4}-\d{2}-\d{2}$/) @IsDateString({ strict: true }) startDate?: string | null;
  @ApiPropertyOptional({ type: String, format: 'date', nullable: true, example: '2026-12-15' }) @IsOptional() @Matches(/^\d{4}-\d{2}-\d{2}$/) @IsDateString({ strict: true }) targetDate?: string | null;
  @ApiPropertyOptional({ enum: statuses, default: 'todo' }) @ValidateIf((_object, value) => value !== undefined) @IsIn(statuses) status?: typeof statuses[number];
  @ApiPropertyOptional({ type: [String], maxItems: 100, description: 'Existing features belonging to this project. Replaces assignments when supplied; an empty array unassigns all.' })
  @ValidateIf((_object, value) => value !== undefined) @IsArray() @ArrayMaxSize(100) @ArrayUnique() @IsUUID(undefined, { each: true }) featureIds?: string[];
}
export class UpdateMilestoneDto extends PartialType(CreateMilestoneDto, { skipNullProperties: false }) {}
export class AssignedFeatureDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() title!: string;
  @ApiProperty({ enum: statuses }) status!: typeof statuses[number];
}
export class MilestoneDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) projectId!: string;
  @ApiProperty() title!: string;
  @ApiProperty({ type: String, nullable: true }) description!: string | null;
  @ApiProperty({ type: String, format: 'date', nullable: true }) startDate!: string | null;
  @ApiProperty({ type: String, format: 'date', nullable: true }) targetDate!: string | null;
  @ApiProperty({ enum: statuses }) status!: typeof statuses[number];
  @ApiProperty({ type: [AssignedFeatureDto] }) features!: AssignedFeatureDto[];
  @ApiProperty() completedFeatures!: number;
  @ApiProperty({ description: 'Rounded completion of assigned features; zero with no assignments. Independent of manually chosen milestone status.' }) progressPercent!: number;
  @ApiProperty({ type: String, format: 'date-time' }) createdAt!: Date;
  @ApiProperty({ type: String, format: 'date-time' }) updatedAt!: Date;
}
export class MilestoneListDto {
  @ApiProperty({ type: [MilestoneDto] }) items!: MilestoneDto[];
  @ApiProperty() total!: number;
  @ApiProperty() page!: number;
  @ApiProperty() pageSize!: number;
}
