import { expect, it } from 'vitest';
import { financialChartData } from './financial-charts';
import type { FinancialAssumptions, FinancialResults } from './financials';
const input: FinancialAssumptions = { currency: 'USD', initialInvestment: 5000, monthlyFixedCost: 1000, revenuePerCustomer: 15, variableCostPerCustomer: 3, monthlyCustomers: 150 };
const results = { breakEvenCustomers: 84 } as FinancialResults;
it('matches the backend cent formulas at the current scenario and marks the actual intersection', () => {
 const chart = financialChartData(input, results);
 expect(chart.points.find(point => point.customers === 150)).toEqual({ customers: 150, revenue: 2250, costs: 1450 });
 expect(chart.intersection).toBeCloseTo(1000 / 12);
 const crossing = chart.points.find(point => point.customers === chart.intersection)!;
 expect(crossing.revenue).toBe(crossing.costs);
 expect(chart.maximum).toBeGreaterThanOrEqual(150);
});
it('does not invent a break-even marker for zero or negative contribution', () => {
 for (const revenuePerCustomer of [3, 2]) {
  const chart = financialChartData({ ...input, revenuePerCustomer }, { ...results, breakEvenCustomers: null });
  expect(chart.intersection).toBeNull(); expect(chart.breakEvenRevenue).toBeNull();
 }
});
it('supports zero customers, zero costs and a zero-customer break-even point', () => {
 const chart = financialChartData({ ...input, monthlyCustomers: 0, monthlyFixedCost: 0, variableCostPerCustomer: 0 }, { ...results, breakEvenCustomers: 0 });
 expect(chart.maximum).toBeGreaterThan(0); expect(chart.intersection).toBe(0);
 expect(chart.points[0]).toEqual({ customers: 0, revenue: 0, costs: 0 });
});
it('caps extreme ranges and explicitly reports an off-chart break-even point', () => {
 const chart = financialChartData({ ...input, monthlyFixedCost: 10000000, revenuePerCustomer: 0.01, variableCostPerCustomer: 0, monthlyCustomers: 1000000 }, { ...results, breakEvenCustomers: 1000000000 });
 expect(chart.maximum).toBe(1000000); expect(chart.breakEvenOutsideRange).toBe(true); expect(chart.intersection).toBeNull();
 expect(chart.points.every(point => Number.isFinite(point.revenue) && Number.isFinite(point.costs))).toBe(true);
});
it('rounds cents before multiplication and tracks changed scenario inputs', () => {
 const chart = financialChartData({ ...input, monthlyCustomers: 3, revenuePerCustomer: 0.29, variableCostPerCustomer: 0.07, monthlyFixedCost: 0.01 }, { ...results, breakEvenCustomers: 1 });
 expect(chart.points.find(point => point.customers === 3)).toEqual({ customers: 3, revenue: 0.87, costs: 0.22 });
});
