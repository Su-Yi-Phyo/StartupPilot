import { ApiProperty } from '@nestjs/swagger';
import { Equals, IsBoolean } from 'class-validator';
import { CreateProjectDto } from '../projects/project.dto';
import { Evaluation } from './evaluation.schema';

export class StartValidationDto {
  @ApiProperty({ enum: [true], example: true, description: 'Confirm that the project brief may be sent to Google Gemini. Do not submit personal or confidential information. Unpaid-service inputs and outputs may be used for product improvement and human review.' })
  @IsBoolean()
  @Equals(true)
  acknowledgeExternalProcessing!: boolean;
}

class DimensionScoreDto {
  @ApiProperty({ minimum: 0, maximum: 20, type: 'integer' }) score!: number;
  @ApiProperty({ maxLength: 1000 }) reasoning!: string;
}
class ScoresDto {
  @ApiProperty({ type: DimensionScoreDto }) problemClarity!: DimensionScoreDto;
  @ApiProperty({ type: DimensionScoreDto }) targetCustomerClarity!: DimensionScoreDto;
  @ApiProperty({ type: DimensionScoreDto }) innovation!: DimensionScoreDto;
  @ApiProperty({ type: DimensionScoreDto }) marketPotential!: DimensionScoreDto;
  @ApiProperty({ type: DimensionScoreDto }) competitiveAdvantage!: DimensionScoreDto;
}
class EvaluationDto {
  @ApiProperty({ maxLength: 1500 }) summary!: string;
  @ApiProperty({ type: ScoresDto }) scores!: ScoresDto;
  @ApiProperty({ type: [String], minItems: 1, maxItems: 8 }) strengths!: string[];
  @ApiProperty({ type: [String], minItems: 1, maxItems: 8 }) weaknesses!: string[];
  @ApiProperty({ type: [String], minItems: 1, maxItems: 8, required: false, description: 'External opportunities; absent in evaluations created before schema version 2.' }) opportunities?: string[];
  @ApiProperty({ type: [String], minItems: 1, maxItems: 8, required: false, description: 'External threats; absent in evaluations created before schema version 2.' }) threats?: string[];
  @ApiProperty({ type: [String], minItems: 1, maxItems: 8 }) risks!: string[];
  @ApiProperty({ type: [String], minItems: 1, maxItems: 8 }) recommendations!: string[];
  @ApiProperty({ type: [String], maxItems: 8 }) assumptions!: string[];
}
export class ValidationResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) projectId!: string;
  @ApiProperty({ type: CreateProjectDto }) submittedBrief!: CreateProjectDto;
  @ApiProperty({ type: EvaluationDto }) result!: Evaluation;
  @ApiProperty({ minimum: 0, maximum: 100, type: 'integer' }) overallScore!: number;
  @ApiProperty() model!: string;
  @ApiProperty() promptVersion!: string;
  @ApiProperty() schemaVersion!: string;
  @ApiProperty({ type: String, format: 'date-time' }) processingAcknowledgedAt!: Date;
  @ApiProperty({ type: String, format: 'date-time' }) createdAt!: Date;
  @ApiProperty({ enum: [true] }) isAiGenerated!: boolean;
  @ApiProperty({ enum: [false] }) externallyVerified!: boolean;
}
export class ValidationListDto {
  @ApiProperty({ type: [ValidationResponseDto] }) items!: ValidationResponseDto[];
  @ApiProperty() page!: number;
  @ApiProperty() pageSize!: number;
  @ApiProperty() total!: number;
}
class ValidationPointDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ minimum: 0, maximum: 100 }) score!: number;
  @ApiProperty({ type: String, format: 'date-time' }) createdAt!: Date;
}
export class ValidationHistoryDto {
  @ApiProperty({ type: [ValidationPointDto], maxItems: 200 }) items!: ValidationPointDto[];
  @ApiProperty() total!: number;
  @ApiProperty({ type: ValidationPointDto, nullable: true }) initial!: ValidationPointDto | null;
  @ApiProperty({ type: ValidationResponseDto, nullable: true }) latest!: ValidationResponseDto | null;
}
