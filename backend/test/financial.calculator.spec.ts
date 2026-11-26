import { calculateFinancials } from '../src/business-model/financial.calculator';
import { FinancialAssumptionsDto } from '../src/business-model/financial.dto';
const sample: FinancialAssumptionsDto = { currency: 'USD', initialInvestment: 5000, monthlyFixedCost: 1000, revenuePerCustomer: 15, variableCostPerCustomer: 3, monthlyCustomers: 150 };
describe('Financial scenario calculations', () => {
  it('calculates the reference business scenario', () => {
    expect(calculateFinancials(sample)).toEqual({ monthlyRevenue: 2250, monthlyVariableCost: 450, monthlyOperatingCost: 1450, monthlyOperatingProfit: 800, contributionPerCustomer: 12, breakEvenCustomers: 84, profitMarginPercent: 35.56, simplePaybackMonths: 6.25 });
  });
  it('handles fractional money without accumulated floating-point drift', () => {
    const result = calculateFinancials({ ...sample, monthlyFixedCost: 0.1, revenuePerCustomer: 0.3, variableCostPerCustomer: 0.1, monthlyCustomers: 3 });
    expect(result.monthlyRevenue).toBe(0.9); expect(result.monthlyOperatingCost).toBe(0.4); expect(result.monthlyOperatingProfit).toBe(0.5);
  });
  it('does not return invented margins or payback for no revenue', () => {
    expect(calculateFinancials({ ...sample, monthlyCustomers: 0 })).toMatchObject({ monthlyRevenue: 0, monthlyOperatingProfit: -1000, profitMarginPercent: null, simplePaybackMonths: null });
  });
  it.each([3, 2])('does not invent a break-even point for non-positive contribution: %s', revenuePerCustomer => {
    expect(calculateFinancials({ ...sample, revenuePerCustomer })).toMatchObject({ breakEvenCustomers: null, simplePaybackMonths: null });
  });
  it('allows zero fixed costs and zero investment without division errors', () => {
    expect(calculateFinancials({ ...sample, monthlyFixedCost: 0, initialInvestment: 0 })).toMatchObject({ breakEvenCustomers: 0, simplePaybackMonths: 0 });
  });
  it('keeps bounded extremes finite and rounds break-even upwards', () => {
    const results = calculateFinancials({ ...sample, monthlyFixedCost: 10000000, revenuePerCustomer: 10000000, monthlyCustomers: 1000000 });
    expect(Object.values(results).every(value => value === null || Number.isFinite(value))).toBe(true);
    expect(calculateFinancials({ ...sample, monthlyFixedCost: 1, revenuePerCustomer: 0.03, variableCostPerCustomer: 0.02 }).breakEvenCustomers).toBe(100);
  });
});
