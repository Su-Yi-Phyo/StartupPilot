import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { IdeaEvaluationResults } from './IdeaEvaluationResults';
import { dimensions, type Evaluation } from '@/lib/validation';
afterEach(cleanup);
function assessment(values = [14, 14, 9, 9, 8]): Evaluation {
  return { id: 'saved', projectId: 'project', createdAt: '2026-11-26T00:00:00Z', model: 'internal-model', submittedBrief: { title: 'CampusHarvest', ideaDescription: 'Campus meal marketplace' }, overallScore: values.reduce((sum, value) => sum + value, 0), result: {
    summary: 'Saved assessment', scores: Object.fromEntries(Object.keys(dimensions).map((key, i) => [key, { score: values[i], reasoning: `Saved reasoning for ${key}` }])) as Evaluation['result']['scores'], strengths: ['Focused scope'], weaknesses: ['Demand is untested'], risks: ['Uncertain demand'], recommendations: ['Interview customers'], assumptions: ['Users want this service'],
  } };
}

describe('Detailed assessment', () => {
  it('preserves all saved SWOT, risks and assumptions and expandable reasoning', () => {
    const evaluation = assessment();
    evaluation.result.opportunities = ['Campus partnerships'];
    evaluation.result.threats = ['New market entrants'];
    const original = JSON.stringify(evaluation);
    render(<IdeaEvaluationResults evaluation={evaluation} stale={false} section="detailed" />);
    for (const [label, text] of [['Strengths', 'Focused scope'], ['Weaknesses', 'Demand is untested'], ['Opportunities', 'Campus partnerships'], ['Threats', 'New market entrants']]) {
      expect(within(screen.getByRole('region', { name: label })).getByRole('listitem')).toHaveTextContent(text);
    }
    expect(screen.getByText('Uncertain demand')).toBeInTheDocument();
    expect(screen.getByText('Users want this service')).toBeInTheDocument();
    const reasoning = screen.getByText('Saved reasoning for problemClarity');
    const disclosure = reasoning.closest('details')!;
    expect(disclosure.open).toBe(false);
    fireEvent.click(within(disclosure).getByText('Problem Clarity'));
    expect(disclosure.open).toBe(true);
    fireEvent.click(within(disclosure).getByText('Problem Clarity'));
    expect(disclosure.open).toBe(false);
    expect(screen.getByText(/Market and competition conclusions have not been independently verified/)).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Assessment score and dimensions' })).not.toBeInTheDocument();
    expect(JSON.stringify(evaluation)).toBe(original);
  });
  it('keeps earlier evaluations readable without inventing missing SWOT or risks', () => {
    const evaluation = assessment();
    evaluation.result.risks = []; evaluation.result.assumptions = [];
    render(<IdeaEvaluationResults evaluation={evaluation} stale section="detailed" />);
    expect(screen.getAllByText(/Not included in this earlier evaluation/)).toHaveLength(2);
    expect(screen.getByText('No risks were listed in this assessment.')).toBeInTheDocument();
    expect(screen.getByText('No assumptions were listed in this assessment.')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('current brief differs');
  });
});
describe('Assessment overview layout', () => {
  it('shows saved values once beside the radar and selects the three lowest dimensions with stable ties', () => {
    const evaluation = assessment(), original = JSON.stringify(evaluation);
    render(<IdeaEvaluationResults evaluation={evaluation} stale={false} section="overview" />);
    const scores = screen.getByRole('region', { name: 'Assessment score and dimensions' });
    expect(within(scores).getByText('54')).toBeInTheDocument();
    expect(within(scores).getByRole('heading', { name: 'Dimension scores' })).toBeInTheDocument();
    expect(within(scores).getByRole('img', { name: /Radar chart/ })).toBeInTheDocument();
    const focus = screen.getByRole('region', { name: 'Areas to focus on' });
    const items = within(focus).getAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent('Competitive Advantage'); expect(items[0]).toHaveTextContent('8/20');
    expect(items[1]).toHaveTextContent('Innovation'); expect(items[2]).toHaveTextContent('Market Potential');
    expect(within(items[0]).getByText('Saved reasoning for competitiveAdvantage')).toBeInTheDocument();
    expect(JSON.stringify(evaluation)).toBe(original);
    expect(screen.queryByText('internal-model')).not.toBeInTheDocument();
  });
  it('uses the selected evaluation for focus areas while preserving the latest radar overlay', () => {
    const selected = assessment([0, 20, 20, 20, 20]); const latest = { ...assessment([20, 20, 20, 20, 0]), id: 'latest' };
    render(<IdeaEvaluationResults evaluation={selected} latest={latest} stale section="overview" />);
    const focus = screen.getByRole('region', { name: 'Areas to focus on' });
    expect(within(focus).getAllByRole('listitem')[0]).toHaveTextContent('Problem Clarity');
    expect(within(focus).getAllByRole('listitem')[0]).toHaveTextContent('0/20');
    expect(screen.getByRole('img', { name: /comparing the selected evaluation with the latest/ })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('current brief differs');
  });
});
