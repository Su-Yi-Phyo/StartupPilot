import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { AssumptionValidationTracker } from './AssumptionValidationTracker';
import { trackerRequest } from '@/lib/assumption-validations';
import type { Evaluation } from '@/lib/validation';
vi.mock('@/lib/assumption-validations', async original => ({ ...await original<typeof import('@/lib/assumption-validations')>(), trackerRequest: vi.fn() }));
afterEach(() => { cleanup(); vi.resetAllMocks(); });
const source = { id: 'eval', createdAt: '2026-11-26T00:00:00Z', result: { assumptions: ['Students will reserve meals'] } } as Evaluation;
const empty = { items: [], total: 0, page: 1, pageSize: 10, counts: { untested: 0, testing: 0, supported: 0, contradicted: 0 }, concluded: 0 };
it('starts a record using only the selected saved assumption reference', async () => {
  vi.mocked(trackerRequest).mockResolvedValue(empty);
  render(<AssumptionValidationTracker token="token" projectId="project" evaluation={source} onExpired={vi.fn()} />);
  await screen.findByText('No assumptions tracked yet. Choose a saved assumption to begin.');
  fireEvent.change(screen.getByLabelText(/Assumption from/), { target: { value: '0' } });
  fireEvent.click(screen.getByRole('button', { name: 'Track assumption' }));
  await waitFor(() => expect(trackerRequest).toHaveBeenCalledWith('token', 'project', '', { method: 'POST', body: JSON.stringify({ sourceEvaluationId: 'eval', sourceAssumptionIndex: 0 }) }));
});
it('keeps saved records visible when a newer evaluation is selected', async () => {
  const record = { id: 'record', sourceEvaluationId: 'old-eval', assumptionText: 'Saved old assumption', testingMethod: 'Interview', status: 'supported', evidenceFindings: 'Eight agreed', version: 2 };
  vi.mocked(trackerRequest).mockResolvedValue({ ...empty, items: [record], total: 1, concluded: 1, counts: { ...empty.counts, supported: 1 } });
  const expired = vi.fn();
  const view = render(<AssumptionValidationTracker token="token" projectId="project" evaluation={source} onExpired={expired} />);
  await screen.findByText('Saved old assumption');
  view.rerender(<AssumptionValidationTracker token="token" projectId="project" evaluation={{ ...source, id: 'new-eval' }} onExpired={expired} />);
  expect(screen.getByText('Saved old assumption')).toBeInTheDocument();
  expect(screen.getByText('Recorded conclusions: 1/1 tracked assumptions')).toBeInTheDocument();
  expect(trackerRequest).toHaveBeenCalledTimes(1);
});

it('saves edited findings with the record version and preserves source ownership fields', async () => {
  const record = { id: 'record', sourceEvaluationId: 'eval', assumptionText: 'Saved assumption', testingMethod: '', status: 'untested', evidenceFindings: '', version: 1 };
  vi.mocked(trackerRequest).mockResolvedValue({ ...empty, items: [record], total: 1 });
  render(<AssumptionValidationTracker token="token" projectId="project" evaluation={source} onExpired={vi.fn()} />);
  fireEvent.click(await screen.findByText('Saved assumption'));
  fireEvent.change(screen.getByLabelText('Testing method'), { target: { value: 'Interview ten vendors' } });
  await waitFor(() => expect(screen.getByLabelText('Testing method')).toHaveValue('Interview ten vendors'));
  fireEvent.change(screen.getByLabelText('Validation status'), { target: { value: 'supported' } });
  await waitFor(() => expect(screen.getByLabelText('Validation status')).toHaveValue('supported'));
  expect(screen.getByLabelText('Testing method')).toHaveValue('Interview ten vendors');
  fireEvent.change(screen.getByLabelText('Evidence and findings'), { target: { value: 'Eight vendors confirmed daily surplus' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save validation' }));
  await waitFor(() => expect(trackerRequest).toHaveBeenCalledWith('token', 'project', '/record', { method: 'PATCH', body: JSON.stringify({ version: 1, testingMethod: 'Interview ten vendors', status: 'supported', evidenceFindings: 'Eight vendors confirmed daily surplus' }) }));
});
