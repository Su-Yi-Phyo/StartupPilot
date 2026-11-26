import { ProjectNotFoundError, SessionExpiredError } from './projects';
export interface FinancialAssumptions {
  currency: string; initialInvestment: number; monthlyFixedCost: number;
  revenuePerCustomer: number; variableCostPerCustomer: number; monthlyCustomers: number;
}
export interface FinancialResults {
  monthlyRevenue: number; monthlyVariableCost: number; monthlyOperatingCost: number;
  monthlyOperatingProfit: number; contributionPerCustomer: number; breakEvenCustomers: number | null;
  profitMarginPercent: number | null; simplePaybackMonths: number | null;
}
export interface FinancialScenario {
  projectId: string; assumptions: FinancialAssumptions | null; results: FinancialResults | null;
  version: number; updatedAt: string | null;
}
export class FinancialConflictError extends Error {
  constructor() { super('These assumptions changed in another session. Your edits are still here. Reload saved assumptions before saving again.'); }
}
async function request<T>(token: string, id: string, init: RequestInit = {}, suffix = ''): Promise<T> {
  const response = await fetch(`/api/projects/${encodeURIComponent(id)}/business-model/financials${suffix}`, {
    ...init, headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', ...(init.body ? { 'Content-Type': 'application/json' } : {}) },
  });
  if (response.status === 401) throw new SessionExpiredError();
  if (response.status === 404) throw new ProjectNotFoundError();
  if (response.status === 409) throw new FinancialConflictError();
  if (response.status === 400) throw new Error('Check your inputs. Amounts must be non-negative with up to two decimals, and customers must be a whole number.');
  if (!response.ok) throw new Error('Unable to calculate or save your financial scenario. Please try again.');
  return response.json();
}
export function getFinancials(token: string, id: string, signal?: AbortSignal) { return request<FinancialScenario>(token, id, { signal }); }
export function previewFinancials(token: string, id: string, input: FinancialAssumptions, signal?: AbortSignal) { return request<FinancialResults>(token, id, { signal, method: 'POST', body: JSON.stringify(input) }, '/preview'); }
export function saveFinancials(token: string, id: string, input: FinancialAssumptions, version: number) { return request<FinancialScenario>(token, id, { method: 'PUT', body: JSON.stringify({ ...input, version }) }); }
