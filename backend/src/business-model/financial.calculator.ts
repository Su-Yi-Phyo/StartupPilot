import { FinancialAssumptionsDto, FinancialResultsDto } from './financial.dto';

// Validated bounds keep every cents operation below Number.MAX_SAFE_INTEGER.
// Multiply whole cents before converting back, avoiding accumulated money rounding.
export function calculateFinancials(input: FinancialAssumptionsDto): FinancialResultsDto {
  const cents = (value: number) => Math.round(value * 100);
  const fixed = cents(input.monthlyFixedCost);
  const revenuePerCustomer = cents(input.revenuePerCustomer);
  const variablePerCustomer = cents(input.variableCostPerCustomer);
  const revenue = revenuePerCustomer * input.monthlyCustomers;
  const variable = variablePerCustomer * input.monthlyCustomers;
  const cost = fixed + variable;
  const profit = revenue - cost;
  const contribution = revenuePerCustomer - variablePerCustomer;
  const round = (value: number) => Math.round(value * 100) / 100;
  return {
    monthlyRevenue: revenue / 100, monthlyVariableCost: variable / 100,
    monthlyOperatingCost: cost / 100, monthlyOperatingProfit: profit / 100,
    contributionPerCustomer: contribution / 100,
    breakEvenCustomers: contribution > 0 ? Math.ceil(fixed / contribution) : null,
    profitMarginPercent: revenue > 0 ? round(profit / revenue * 100) : null,
    simplePaybackMonths: profit > 0 ? round(cents(input.initialInvestment) / profit) : null,
  };
}
