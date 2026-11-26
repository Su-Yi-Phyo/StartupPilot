import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Length, Max, MaxLength, Min, ValidateIf } from 'class-validator';

export const PROJECT_STATUSES = ['draft', 'in_progress', 'completed'] as const;
export type ProjectStatus = typeof PROJECT_STATUSES[number];

const trim = ({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value;

export class CreateProjectDto {
  @ApiProperty({ example: 'Campus Food Marketplace', minLength: 1, maxLength: 150 })
  @Transform(trim)
  @IsString()
  @Length(1, 150)
  title!: string;

  @ApiProperty({ example: 'Help students buy affordable meals from campus vendors.', minLength: 1, maxLength: 5000 })
  @Transform(trim)
  @IsString()
  @Length(1, 5000)
  ideaDescription!: string;

  @ApiPropertyOptional({ maxLength: 3000, nullable: true })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(3000)
  problemStatement?: string | null;

  @ApiPropertyOptional({ maxLength: 2000, nullable: true })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  targetCustomers?: string | null;

  @ApiPropertyOptional({ type: String, maxLength: 100, nullable: true, example: 'FoodTech' })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(100)
  industry?: string | null;

  @ApiPropertyOptional({ type: String, maxLength: 5000, nullable: true })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  proposedSolution?: string | null;

  @ApiPropertyOptional({ type: String, maxLength: 3000, nullable: true })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(3000)
  innovation?: string | null;
}

export class UpdateProjectDto extends PartialType(CreateProjectDto, { skipNullProperties: false }) {
  @ApiPropertyOptional({ enum: PROJECT_STATUSES })
  @ValidateIf((_object, value) => value !== undefined)
  @IsIn(PROJECT_STATUSES)
  status?: ProjectStatus;
}

export class ListProjectsDto {
  @ApiPropertyOptional({ maxLength: 150, description: 'Case-insensitive project name search.' })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(150)
  search?: string;

  @ApiPropertyOptional({ enum: PROJECT_STATUSES })
  @IsOptional()
  @IsIn(PROJECT_STATUSES)
  status?: ProjectStatus;
  @ApiPropertyOptional({ type: Number, default: 1, minimum: 1, maximum: Math.floor(Number.MAX_SAFE_INTEGER / 100) })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(Math.floor(Number.MAX_SAFE_INTEGER / 100))
  page: number = 1;

  @ApiPropertyOptional({ type: Number, default: 20, minimum: 1, maximum: 100 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize: number = 20;
}

export class ProjectDto {
  @ApiPropertyOptional({ type: Number, nullable: true, description: 'Latest saved evaluation score; included in project lists and recent cards.' }) ideaScore?: number | null;
  @ApiPropertyOptional() evaluationStale?: boolean;
  @ApiPropertyOptional() featureCount?: number;
  @ApiPropertyOptional() completedFeatures?: number;
  @ApiPropertyOptional({ description: 'Percentage of saved features marked Done.' }) progressPercent?: number;
  @ApiProperty({ enum: PROJECT_STATUSES })
  status!: ProjectStatus;
  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt!: Date;
  @ApiProperty({ format: 'uuid' })
  id!: string;
  @ApiProperty()
  title!: string;
  @ApiProperty()
  ideaDescription!: string;
  @ApiProperty({ type: String, nullable: true })
  problemStatement!: string | null;
  @ApiProperty({ type: String, nullable: true })
  targetCustomers!: string | null;
  @ApiProperty({ type: String, nullable: true })
  industry!: string | null;
  @ApiProperty({ type: String, nullable: true })
  proposedSolution!: string | null;
  @ApiProperty({ type: String, nullable: true })
  innovation!: string | null;
  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: Date;
}

export class ProjectListDto {
  @ApiProperty({ type: [ProjectDto] })
  items!: ProjectDto[];
  @ApiProperty()
  page!: number;
  @ApiProperty()
  pageSize!: number;
  @ApiProperty()
  total!: number;
}

export class DashboardEvaluationDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) projectId!: string;
  @ApiProperty() projectTitle!: string;
  @ApiProperty() score!: number;
  @ApiProperty({ type: String, format: 'date-time' }) createdAt!: Date;
  @ApiProperty() stale!: boolean;
  @ApiProperty({ type: [String] }) recommendations!: string[];
}
export class ProjectSummaryDto {
  @ApiProperty({ type: [DashboardEvaluationDto], description: 'Up to 50 most recent saved evaluations across owned, non-deleted projects; newest first.' }) evaluationHistory!: DashboardEvaluationDto[];
  @ApiProperty() total!: number;
  @ApiProperty() draft!: number;
  @ApiProperty() inProgress!: number;
  @ApiProperty() completed!: number;
  @ApiProperty({ type: [ProjectDto], description: 'Up to three most recently updated projects.' })
  recentProjects!: ProjectDto[];
}
