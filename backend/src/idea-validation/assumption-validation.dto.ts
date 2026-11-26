import { IsIn, IsInt, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { assumptionStatuses, AssumptionStatus } from './assumption-validation.entity';
export class CreateAssumptionValidationDto {
  @IsUUID() sourceEvaluationId!: string;
  @IsInt() @Min(0) @Max(1000) sourceAssumptionIndex!: number;
}
export class UpdateAssumptionValidationDto {
  @IsString() @MaxLength(2000) testingMethod!: string;
  @IsIn(assumptionStatuses) status!: AssumptionStatus;
  @IsString() @MaxLength(10000) evidenceFindings!: string;
  @IsInt() @Min(1) @Max(2147483646) version!: number;
}
