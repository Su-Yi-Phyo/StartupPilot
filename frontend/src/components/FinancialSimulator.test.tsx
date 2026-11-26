import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FinancialSimulator } from './FinancialSimulator';
import { FinancialConflictError, getFinancials, previewFinancials, saveFinancials, type FinancialAssumptions, type FinancialResults } from '@/lib/financials';
import { SessionExpiredError } from '@/lib/projects';
vi.mock('@/lib/financials', async original => ({ ...await original<typeof import('@/lib/financials')>(), getFinancials: vi.fn(), previewFinancials: vi.fn(), saveFinancials: vi.fn() }));
const assumptions: FinancialAssumptions = { currency: 'USD', initialInvestment: 5000, monthlyFixedCost: 1000, revenuePerCustomer: 15, variableCostPerCustomer: 3, monthlyCustomers: 150 };
const results: FinancialResults = { monthlyRevenue: 2250, monthlyVariableCost: 450, monthlyOperatingCost: 1450, monthlyOperatingProfit: 800, contributionPerCustomer: 12, breakEvenCustomers: 84, profitMarginPercent: 35.56, simplePaybackMonths: 6.25 };
const scenario = { projectId: 'project', assumptions, results, version: 1, updatedAt: '2026-11-26T01:00:00Z' };
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.mocked(getFinancials).mockResolvedValue(scenario);
  vi.mocked(previewFinancials).mockResolvedValue(results);
  vi.mocked(saveFinancials).mockResolvedValue({ ...scenario, version: 2 });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
function start() { const expired = vi.fn(); render(<FinancialSimulator token="token" projectId="project" onExpired={expired} />); return expired; }
describe('Financial simulator', () => {
  it('shows zero-cost and unavailable-break-even states without a misleading donut or marker', async () => {
    vi.mocked(getFinancials).mockResolvedValue({ ...scenario, assumptions: { ...assumptions, monthlyFixedCost: 0, variableCostPerCustomer: 0, revenuePerCustomer: 0, monthlyCustomers: 0 }, results: { ...results, monthlyRevenue: 0, monthlyVariableCost: 0, monthlyOperatingCost: 0, monthlyOperatingProfit: 0, contributionPerCustomer: 0, breakEvenCustomers: null, profitMarginPercent: null, simplePaybackMonths: null } });
    start();
    expect(await screen.findByText(/No operating costs in this scenario/, {}, { timeout: 10000 })).toBeInTheDocument();
    expect(screen.getByText(/sustainable break-even target is unavailable/)).toBeInTheDocument();
    expect(screen.queryByText('Break-even intersection')).not.toBeInTheDocument();
    expect(screen.getByText('No revenue yet')).toBeInTheDocument();
    expect(screen.getByText('Requires positive operating profit')).toBeInTheDocument();
  });

  it('shows a loss with semantic styling and does not claim a payback period', async () => {
    vi.mocked(getFinancials).mockResolvedValue({ ...scenario, results: { ...results, monthlyOperatingProfit: -400, profitMarginPercent: -17.78, simplePaybackMonths: null } });
    start();
    const loss = await screen.findByText('-$400.00');
    expect(loss.closest('div')).toHaveClass('financial-negative');
    expect(screen.getByText('-17.78%')).toBeInTheDocument();
    expect(screen.getByText('Requires positive operating profit')).toBeInTheDocument();
  });
  it('shows saved calculated results without an AI or preview request', async () => {
    start();
    expect(await screen.findByText('$800.00')).toBeInTheDocument();
    expect(screen.getByText('35.56%')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save assumptions' })).toBeDisabled();
    expect(previewFinancials).not.toHaveBeenCalled(); expect(saveFinancials).not.toHaveBeenCalled();
  });
  it('previews edits without saving, then saves using the current version', async () => {
    start(); await screen.findByText('$800.00');
    fireEvent.change(screen.getByLabelText(/Expected monthly paying customers/), { target: { value: '200' } });
    expect(screen.queryByText('$800.00')).not.toBeInTheDocument();
    await waitFor(() => expect(previewFinancials).toHaveBeenCalledWith('token', 'project', { ...assumptions, monthlyCustomers: 200 }, expect.any(AbortSignal)));
    expect(saveFinancials).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Save assumptions' }));
    await screen.findByText('Financial assumptions saved.');
    expect(saveFinancials).toHaveBeenCalledWith('token', 'project', { ...assumptions, monthlyCustomers: 200 }, 1);
  });
  it('does not interpret missing values as a zero-cost business', async () => {
    vi.mocked(getFinancials).mockResolvedValue({ projectId: 'project', assumptions: null, results: null, version: 0, updatedAt: null });
    start(); await screen.findByText('Start with your assumptions');
    expect(screen.getByRole('button', { name: 'Save assumptions' })).toBeDisabled();
    expect(previewFinancials).not.toHaveBeenCalled();
  });
  it('hides stale results and blocks invalid fractional customer counts', async () => {
    start(); await screen.findByRole('region', { name: 'Break-even analysis' }, { timeout: 10000 });
    fireEvent.change(screen.getByLabelText(/Expected monthly paying customers/), { target: { value: '1.5' } });
    expect(screen.queryByText('$800.00')).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Break-even analysis' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save assumptions' })).toBeDisabled();
    expect(previewFinancials).not.toHaveBeenCalled();
  });
  it('preserves input and blocks overwriting another session after a conflict', async () => {
    vi.mocked(saveFinancials).mockRejectedValue(new FinancialConflictError());
    start(); await screen.findByText('$800.00');
    fireEvent.change(screen.getByLabelText(/Expected monthly paying customers/), { target: { value: '200' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save assumptions' }));
    await screen.findByRole('alert');
    expect(screen.getByLabelText(/Expected monthly paying customers/)).toHaveValue(200);
    expect(screen.getByRole('button', { name: 'Save assumptions' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Reload saved assumptions' })).toBeInTheDocument();
  });
  it('handles an expired session while loading', async () => {
    vi.mocked(getFinancials).mockRejectedValue(new SessionExpiredError()); const expired = start();
    await waitFor(() => expect(expired).toHaveBeenCalledOnce());
  });
});
