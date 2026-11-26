import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EvaluationHistoryChart } from './EvaluationHistoryChart';
import type { EvaluationHistory } from '@/lib/validation';
afterEach(cleanup);
describe('Evaluation history chart', () => {
  it('shows empty history without invented scores', () => {
    render(<EvaluationHistoryChart history={{ items: [], total: 0, initial: null, latest: null }} onSelect={vi.fn()} />);
    expect(screen.getAllByText('—')).toHaveLength(3);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
  it('supports keyboard selection for a single evaluation without inventing a trend', () => {
    const point = { id: 'one', score: 54, createdAt: '2026-11-20T00:00:00Z' };
    const history = { items: [point], total: 1, initial: point, latest: { id: 'one', overallScore: 54 } } as EvaluationHistory;
    const select = vi.fn(); render(<EvaluationHistoryChart history={history} selectedId="one" onSelect={select} />);
    const button = screen.getByRole('button', { name: /score 54 out of 100/ });
    expect(button).toHaveAttribute('aria-pressed', 'true'); fireEvent.keyDown(button, { key: 'Enter' });
    expect(select).toHaveBeenCalledWith('one'); expect(screen.getByText(/first evaluation is saved/)).toBeInTheDocument();
  });
});
