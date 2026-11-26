import type { FinancialAssumptions, FinancialResults } from './financials';
export function financialChartData(input: FinancialAssumptions, results: FinancialResults) {
 const fixed = Math.round(input.monthlyFixedCost * 100), revenue = Math.round(input.revenuePerCustomer * 100), variable = Math.round(input.variableCostPerCustomer * 100);
 const intersection = results.breakEvenCustomers !== null && revenue > variable ? fixed / (revenue - variable) : null;
 const requestedMax = Math.max(10, input.monthlyCustomers * 1.5, intersection === null ? 0 : intersection * 1.25);
 const maximum = Math.min(1000000, Math.ceil(requestedMax));
 const visibleBreakEven = intersection !== null && intersection <= maximum ? intersection : null;
 const values = new Set(Array.from({ length: 31 }, (_, index) => Math.round(maximum * index / 30)));
 values.add(input.monthlyCustomers); if (visibleBreakEven !== null) values.add(visibleBreakEven);
 const points = [...values].sort((a, b) => a - b).map(customers => ({ customers, revenue: Math.round(revenue * customers) / 100, costs: Math.round(fixed + variable * customers) / 100 }));
 return { maximum, points, intersection: visibleBreakEven, breakEvenOutsideRange: intersection !== null && intersection > maximum, breakEvenRevenue: visibleBreakEven === null ? null : Math.round(revenue * visibleBreakEven) / 100 };
}
