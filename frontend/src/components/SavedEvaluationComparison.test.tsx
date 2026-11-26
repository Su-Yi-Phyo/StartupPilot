import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { SavedEvaluationComparison } from './SavedEvaluationComparison';
import { dimensions, getEvaluation, type Evaluation } from '@/lib/validation';
vi.mock('@/lib/validation', async original => ({ ...await original<typeof import('@/lib/validation')>(), getEvaluation: vi.fn() }));
afterEach(() => { cleanup(); vi.resetAllMocks(); });
function value(id: string, score: number, description = 'Original'): Evaluation { return { id, projectId: 'project', overallScore: score * 5, createdAt: `2026-11-${id === 'old' ? '24' : id === 'middle' ? '25' : '26'}T00:00:00Z`, submittedBrief: { title: 'Project', ideaDescription: description }, result: { scores: Object.fromEntries(Object.keys(dimensions).map(key => [key, { score, reasoning: id + ' reasoning' }])) } } as Evaluation; }
it('compares two chosen historical records with signed deltas, changed briefs and labelled radar', async () => {
 const old = value('old', 8), middle = value('middle', 10, 'Changed'), latest = value('latest', 15);
 vi.mocked(getEvaluation).mockResolvedValue(old);
 render(<SavedEvaluationComparison token="token" projectId="project" selected={middle} latest={latest} points={[old, middle, latest].map(item => ({ id: item.id, createdAt: item.createdAt, score: item.overallScore }))} onLatest={vi.fn()} onExpired={vi.fn()} />);
 fireEvent.change(screen.getByLabelText('Evaluation A'), { target: { value: 'old' } });
 fireEvent.change(screen.getByLabelText('Evaluation B'), { target: { value: 'middle' } });
 const table = await screen.findByRole('region', { name: 'Compare saved evaluations' });
 expect(within(table).getByText('The submitted startup briefs differ.')).toBeInTheDocument();
 const row = within(table).getByRole('row', { name: /Overall/ });
 expect(row).toHaveTextContent('40'); expect(row).toHaveTextContent('50'); expect(row).toHaveTextContent('+10');
 expect(screen.getByRole('img', { name: /saved evaluations A and B/ })).toBeInTheDocument();
 expect(getEvaluation).toHaveBeenCalledWith('token', 'project', 'old', expect.any(AbortSignal));
 fireEvent.change(screen.getByLabelText('Evaluation B'), { target: { value: 'old' } });
 await waitFor(() => expect(screen.queryByRole('region', { name: 'Compare saved evaluations' })).not.toBeInTheDocument());
 expect(screen.getByText('Choose two different evaluations to compare their scores.')).toBeInTheDocument();
});
it('reports fetch failures without displaying a stale comparison', async () => {
 const selected = value('middle', 10), latest = value('latest', 15), old = value('old', 8);
 vi.mocked(getEvaluation).mockRejectedValue(new Error('failed'));
 render(<SavedEvaluationComparison token="token" projectId="project" selected={selected} latest={latest} points={[old].map(item => ({ id: item.id, createdAt: item.createdAt, score: item.overallScore }))} onLatest={vi.fn()} onExpired={vi.fn()} />);
 fireEvent.change(screen.getByLabelText('Evaluation A'), { target: { value: 'old' } });
 expect(await screen.findByRole('alert')).toHaveTextContent('Unable to load the comparison');
 expect(screen.queryByRole('region', { name: 'Compare saved evaluations' })).not.toBeInTheDocument();
});
