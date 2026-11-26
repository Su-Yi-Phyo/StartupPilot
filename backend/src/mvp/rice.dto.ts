import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsInt, IsNumber, Max, Min } from 'class-validator';
export class RiceDto {
  @ApiProperty({ description: 'Estimated customers reached per quarter.', minimum: 0, maximum: 1000000000 })
  @IsInt() @Min(0) @Max(1000000000) reach!: number;
  @ApiProperty({ enum: [0.25, 0.5, 1, 2, 3] }) @IsIn([0.25, 0.5, 1, 2, 3]) impact!: number;
  @ApiProperty({ description: 'Confidence percentage, 0–100.', minimum: 0, maximum: 100 })
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(100) confidence!: number;
  @ApiProperty({ description: 'Total team effort in person-months.', minimum: 0.01, maximum: 10000 })
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0.01) @Max(10000) effort!: number;
}
export function riceScore(rice: RiceDto | null | undefined): number | null {
  return rice ? Math.round(rice.reach * rice.impact * (rice.confidence / 100) / rice.effort * 100) / 100 : null;
}
