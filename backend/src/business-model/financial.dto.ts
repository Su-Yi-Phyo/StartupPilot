import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsInt, IsNumber, Max, Min } from 'class-validator';

export class FinancialAssumptionsDto {
  @ApiProperty({ enum: ['USD', 'VND', 'THB', 'EUR', 'GBP'] })
  @IsIn(['USD', 'VND', 'THB', 'EUR', 'GBP']) currency!: string;
  @ApiProperty({ minimum: 0, maximum: 10000000 })
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(10000000) initialInvestment!: number;
  @ApiProperty({ minimum: 0, maximum: 10000000 })
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(10000000) monthlyFixedCost!: number;
  @ApiProperty({ minimum: 0, maximum: 10000000, description: 'Monthly platform revenue per paying customer, not gross transaction value.' })
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(10000000) revenuePerCustomer!: number;
  @ApiProperty({ minimum: 0, maximum: 10000000 })
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(10000000) variableCostPerCustomer!: number;
  @ApiProperty({ minimum: 0, maximum: 1000000 })
  @IsInt() @Min(0) @Max(1000000) monthlyCustomers!: number;
}
export class SaveFinancialDto extends FinancialAssumptionsDto {
  @ApiProperty({ minimum: 0, description: 'Version from GET. Zero before the first save; stale writes return 409.' })
  @IsInt() @Min(0) @Max(2147483646) version!: number;
}
export class FinancialResultsDto {
  @ApiProperty() monthlyRevenue!: number;
  @ApiProperty() monthlyVariableCost!: number;
  @ApiProperty() monthlyOperatingCost!: number;
  @ApiProperty() monthlyOperatingProfit!: number;
  @ApiProperty() contributionPerCustomer!: number;
  @ApiProperty({ type: Number, nullable: true }) breakEvenCustomers!: number | null;
  @ApiProperty({ type: Number, nullable: true }) profitMarginPercent!: number | null;
  @ApiProperty({ type: Number, nullable: true }) simplePaybackMonths!: number | null;
}
export class FinancialScenarioDto {
  @ApiProperty() projectId!: string;
  @ApiProperty({ type: FinancialAssumptionsDto, nullable: true }) assumptions!: FinancialAssumptionsDto | null;
  @ApiProperty({ type: FinancialResultsDto, nullable: true }) results!: FinancialResultsDto | null;
  @ApiProperty() version!: number;
  @ApiProperty({ type: String, nullable: true, format: 'date-time' }) updatedAt!: Date | null;
}
