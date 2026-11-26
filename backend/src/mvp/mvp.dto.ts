import { ApiProperty, ApiPropertyOptional, PartialType, PickType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsIn, IsObject, IsOptional, IsString, Length, MaxLength, ValidateIf, ValidateNested } from 'class-validator';
import { RiceDto } from './rice.dto';
import { ListProjectsDto } from '../projects/project.dto';
export const priorities = ['must_have', 'should_have', 'could_have'] as const;
export const statuses = ['todo', 'in_progress', 'done'] as const;
const trim = ({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value;
export class CreateFeatureDto {
  @ApiPropertyOptional({ type: RiceDto, nullable: true, description: 'User estimates. Null clears scoring; priority remains a manual decision.' })
  @IsOptional() @IsObject() @ValidateNested() @Type(() => RiceDto) rice?: RiceDto | null;
  @ApiProperty({ maxLength: 150, example: 'Vendor meal listings' }) @Transform(trim) @IsString() @Length(1, 150) title!: string;
  @ApiPropertyOptional({ type: String, maxLength: 2000, nullable: true }) @Transform(trim) @IsOptional() @IsString() @MaxLength(2000) description?: string | null;
  @ApiPropertyOptional({ enum: priorities, default: 'must_have' }) @ValidateIf((_object, value) => value !== undefined) @IsIn(priorities) priority?: typeof priorities[number];
  @ApiPropertyOptional({ enum: statuses, default: 'todo' }) @ValidateIf((_object, value) => value !== undefined) @IsIn(statuses) status?: typeof statuses[number];
}
export class UpdateFeatureDto extends PartialType(CreateFeatureDto, { skipNullProperties: false }) {}
export class ListFeaturesDto extends PickType(ListProjectsDto, ['page', 'pageSize'] as const) {
  @ApiPropertyOptional({ enum: ['created', 'rice'], default: 'created' })
  @ValidateIf((_o, value) => value !== undefined) @IsIn(['created', 'rice']) sort?: 'created' | 'rice';
}
export class FeatureDto {
  @ApiProperty({ type: RiceDto, nullable: true }) rice!: RiceDto | null;
  @ApiProperty({ type: Number, nullable: true, description: 'Reach × impact × (confidence / 100) ÷ effort; not an objective quality score.' }) riceScore!: number | null;
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) projectId!: string;
  @ApiProperty() title!: string;
  @ApiProperty({ type: String, nullable: true }) description!: string | null;
  @ApiProperty({ enum: priorities }) priority!: typeof priorities[number];
  @ApiProperty({ enum: statuses }) status!: typeof statuses[number];
  @ApiProperty({ type: String, format: 'date-time' }) createdAt!: Date;
  @ApiProperty({ type: String, format: 'date-time' }) updatedAt!: Date;
}
export class FeatureListDto {
  @ApiProperty({ type: [FeatureDto] }) items!: FeatureDto[];
  @ApiProperty() total!: number;
  @ApiProperty() completed!: number;
  @ApiProperty({ description: 'Rounded percentage of all features marked Done. Zero for an empty plan.' }) progressPercent!: number;
  @ApiProperty() page!: number;
  @ApiProperty() pageSize!: number;
}
