import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { Equals, IsBoolean, IsDefined, IsInt, IsObject, IsString, MaxLength, Min, ValidateIf, ValidateNested } from 'class-validator';
const trim = ({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value;
export const canvasKeys = ['customerSegments', 'valuePropositions', 'channels', 'customerRelationships', 'revenueStreams', 'keyResources', 'keyActivities', 'keyPartnerships', 'costStructure'] as const;
export type CanvasSections = Record<typeof canvasKeys[number], string>;
export function emptySections(): CanvasSections { return Object.fromEntries(canvasKeys.map(key => [key, ''])) as CanvasSections; }
export class CanvasSectionsDto {
  @ApiPropertyOptional({ maxLength: 3000 }) @Transform(trim) @ValidateIf((_o, v) => v !== undefined) @IsString() @MaxLength(3000) customerSegments?: string;
  @ApiPropertyOptional({ maxLength: 3000 }) @Transform(trim) @ValidateIf((_o, v) => v !== undefined) @IsString() @MaxLength(3000) valuePropositions?: string;
  @ApiPropertyOptional({ maxLength: 3000 }) @Transform(trim) @ValidateIf((_o, v) => v !== undefined) @IsString() @MaxLength(3000) channels?: string;
  @ApiPropertyOptional({ maxLength: 3000 }) @Transform(trim) @ValidateIf((_o, v) => v !== undefined) @IsString() @MaxLength(3000) customerRelationships?: string;
  @ApiPropertyOptional({ maxLength: 3000 }) @Transform(trim) @ValidateIf((_o, v) => v !== undefined) @IsString() @MaxLength(3000) revenueStreams?: string;
  @ApiPropertyOptional({ maxLength: 3000 }) @Transform(trim) @ValidateIf((_o, v) => v !== undefined) @IsString() @MaxLength(3000) keyResources?: string;
  @ApiPropertyOptional({ maxLength: 3000 }) @Transform(trim) @ValidateIf((_o, v) => v !== undefined) @IsString() @MaxLength(3000) keyActivities?: string;
  @ApiPropertyOptional({ maxLength: 3000 }) @Transform(trim) @ValidateIf((_o, v) => v !== undefined) @IsString() @MaxLength(3000) keyPartnerships?: string;
  @ApiPropertyOptional({ maxLength: 3000 }) @Transform(trim) @ValidateIf((_o, v) => v !== undefined) @IsString() @MaxLength(3000) costStructure?: string;
}
export class UpdateCanvasDto {
  @ApiProperty({ type: CanvasSectionsDto, description: 'Only supplied sections change. Empty strings clear a section.' })
  @IsDefined() @IsObject() @ValidateNested() @Type(() => CanvasSectionsDto) sections!: CanvasSectionsDto;
  @ApiProperty({ minimum: 0, description: 'Version returned by GET; 0 before the first save. A stale version returns 409.' }) @IsInt() @Min(0) version!: number;
}
export class CanvasDto {
  @ApiProperty({ format: 'uuid' }) projectId!: string;
  @ApiProperty({ type: CanvasSectionsDto }) sections!: CanvasSections;
  @ApiProperty() version!: number;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) updatedAt!: Date | null;
}

export class GenerateCanvasDto {
  @ApiProperty({ enum: [true], description: 'Consent to send the saved project brief, latest evaluation when available, and current canvas notes to the configured external AI provider.' })
  @IsBoolean() @Equals(true) acknowledgeExternalProcessing!: boolean;
}
export class CanvasSuggestionsDto {
  @ApiProperty({ description: 'Snapshot of user-reported conclusions supplied as planning context.' }) assumptionEvidence?: Awaited<ReturnType<import('../idea-validation/planning-evidence.service').PlanningEvidenceService['get']>>;
  @ApiProperty({ type: CanvasSectionsDto }) sections!: CanvasSections;
  @ApiProperty({ description: 'Canvas version at generation time. Send this version when applying selected sections.' }) canvasVersion!: number;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) validationId!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) generatedAt!: Date;
}
