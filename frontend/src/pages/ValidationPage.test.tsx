import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ValidationPage } from './ValidationPage';

import { getProject, listProjects, SessionExpiredError } from '@/lib/projects';

import { analyzeProject, getEvaluation, getEvaluationHistory, dimensions, EvaluationRequestError, listEvaluations, type Evaluation } from '@/lib/validation';

vi.mock('@/lib/projects', async original => ({ ...await original<typeof import('@/lib/projects')>(), getProject: vi.fn(), listProjects: vi.fn() }));

vi.mock('@/lib/validation', async original => ({ ...await original<typeof import('@/lib/validation')>(), analyzeProject: vi.fn(), getEvaluation: vi.fn(), getEvaluationHistory: vi.fn(), listEvaluations: vi.fn() }));

const session = { accessToken: 'token', expiresAt: Date.now() + 3600000, user: { id: 'user', name: 'Alex', email: 'alex@example.com', createdAt: '2026-11-23' } };

const project = { id: 'project', title: 'Campus Meals', ideaDescription: 'Affordable meals', createdAt: '2026-11-23' };

const evaluation: Evaluation = { id: 'evaluation', projectId: project.id, submittedBrief: project, overallScore: 50, model: 'test-model', createdAt: '2026-11-25T00:00:00Z', result: { summary: 'A test assessment', scores: Object.fromEntries(Object.keys(dimensions).map(key => [key, { score: 10, reasoning: `Reasoning for ${key}` }])) as Evaluation['result']['scores'], strengths: ['Clear brief'], weaknesses: ['Limited evidence'], risks: ['Unknown demand'], recommendations: ['Interview students'], assumptions: ['Demand is untested'] } };

const empty = { items: [], total: 0, page: 1, pageSize: 5 };

beforeEach(() => { vi.resetAllMocks(); vi.mocked(getEvaluationHistory).mockResolvedValue({ items: [], total: 0, initial: null, latest: null }); vi.mocked(getProject).mockResolvedValue(project); vi.mocked(listEvaluations).mockResolvedValue(empty); });

afterEach(cleanup);

function start() { const expired = vi.fn(); render(<ValidationPage id="project" session={session} onLogout={vi.fn()} onExpired={expired} />); return expired; }

describe('AI Validation', () => {
  it('navigates tabs by keyboard and preserves saved content without new requests', async () => {
    vi.mocked(listEvaluations).mockResolvedValue({ ...empty, total: 1, items: [evaluation] }); start();
    await screen.findByRole('region', { name: 'Saved AI evaluation' });
    const overview = screen.getByRole('tab', { name: 'Overview' });
    expect(overview).toHaveAttribute('aria-selected', 'true');
    fireEvent.keyDown(overview, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'Detailed Analysis' })).toHaveFocus();
    expect(screen.getByRole('heading', { name: 'SWOT analysis' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Action Plan' }));
    expect(screen.getByText('Interview students')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'SWOT analysis' })).not.toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Action Plan' }), { key: 'End' });
    expect(screen.getByRole('tab', { name: 'Evaluation History' })).toHaveFocus();
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Evaluation History' }), { key: 'Home' });
    expect(screen.getByRole('tab', { name: 'Overview' })).toHaveFocus();
    expect(screen.getByRole('img', { name: /Radar chart/ })).toBeInTheDocument();
    expect(listEvaluations).toHaveBeenCalledTimes(1); expect(getEvaluationHistory).toHaveBeenCalledTimes(1); expect(analyzeProject).not.toHaveBeenCalled();
  });
  it('keeps an in-flight analysis visible and prevents duplicate requests across tabs', async () => {
    vi.mocked(analyzeProject).mockImplementation(() => new Promise(() => {})); start();
    fireEvent.click(await screen.findByRole('button', { name: 'Analyze My Idea' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Action Plan' }));
    expect(screen.getByRole('heading', { name: 'Analyzing your startup idea' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Analyzing your idea…' })).toBeDisabled();
    expect(analyzeProject).toHaveBeenCalledTimes(1);
  });
  it('opens a historical chart point and compares saved scores and reasoning with the actual latest evaluation', async () => {
    const latest = { ...evaluation, id: 'latest', createdAt: '2026-11-26T00:00:00Z', overallScore: 60, result: { ...evaluation.result, scores: { ...evaluation.result.scores, problemClarity: { score: 20, reasoning: 'Clearer problem statement' } }, opportunities: ['Potential partnerships'], threats: ['Alternative services'] } };
    vi.mocked(listEvaluations).mockResolvedValue({ ...empty, total: 2, items: [latest] });
    vi.mocked(getEvaluationHistory).mockResolvedValue({ items: [{ id: evaluation.id, score: 50, createdAt: evaluation.createdAt }, { id: latest.id, score: 60, createdAt: latest.createdAt }], total: 2, initial: { id: evaluation.id, score: 50, createdAt: evaluation.createdAt }, latest });
    vi.mocked(getEvaluation).mockResolvedValue(evaluation); start();
    await screen.findByRole('region', { name: 'Saved AI evaluation' });
    fireEvent.click(screen.getByRole('tab', { name: 'Detailed Analysis' }));
    expect(screen.getByText('Potential partnerships')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Evaluation History' }));
    fireEvent.click(screen.getByRole('button', { name: /View evaluation from .*score 50 out of 100/ }));
    expect(await screen.findByRole('region', { name: 'Compare with latest evaluation' })).toBeInTheDocument();
    expect(getEvaluation).toHaveBeenCalledWith('token', 'project', 'evaluation', expect.any(AbortSignal));
    expect(screen.queryByRole('region', { name: 'Saved AI evaluation' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'View selected evaluation in Overview' }));
    expect(screen.getByRole('img', { name: /comparing the selected evaluation with the latest/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Detailed Analysis' }));
    expect(screen.getAllByText(/Not included in this earlier evaluation/)).toHaveLength(2);
    fireEvent.click(screen.getByRole('tab', { name: 'Evaluation History' }));
    expect(analyzeProject).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'View latest evaluation' }));
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Compare with latest evaluation' })).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole('tab', { name: 'Detailed Analysis' }));
    expect(screen.getByText('Potential partnerships')).toBeInTheDocument();
  });

  it('shows a clear analyzing state while a request is pending', async () => {

    vi.mocked(analyzeProject).mockImplementation(() => new Promise(() => {})); start();

    const button = await screen.findByRole('button', { name: 'Analyze My Idea' });

    fireEvent.click(button);

    expect(await screen.findByRole('heading', { name: 'Analyzing your startup idea' })).toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'Analyzing your idea…' })).toBeDisabled();

    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();

  });

  it('never generates on load and generates only after the Analyze button is clicked', async () => {
    vi.mocked(listEvaluations).mockResolvedValueOnce(empty).mockResolvedValue({ ...empty, total: 1, items: [evaluation] });

    vi.mocked(analyzeProject).mockResolvedValue(evaluation); start();

    const button = await screen.findByRole('button', { name: 'Analyze My Idea' });

    expect(button).toBeEnabled(); expect(analyzeProject).not.toHaveBeenCalled();



    fireEvent.click(button); fireEvent.click(button);

    expect(await screen.findByRole('region', { name: 'Saved AI evaluation' })).toBeInTheDocument();

    expect(analyzeProject).toHaveBeenCalledTimes(1);

    expect(screen.getByRole('img', { name: /Radar chart/ })).toBeInTheDocument();

    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Detailed Analysis' }));
    expect(await screen.findByText('Demand is untested', { selector: 'span' })).toBeInTheDocument();

    expect(screen.queryByRole('heading', { name: 'Summary' })).not.toBeInTheDocument();

    expect(screen.queryByText('Brief used for this evaluation')).not.toBeInTheDocument();

    expect(screen.queryByText('test-model')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Evaluation History' }));
    expect(await screen.findByRole('button', { name: /50\/100/ })).toHaveTextContent('Campus Meals');
    expect(screen.queryByRole('region', { name: 'Saved AI evaluation' })).not.toBeInTheDocument();
    expect(screen.queryByText('Viewing the latest evaluation')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', {name: 'View selected evaluation in Overview'}));
    expect(screen.getByRole('region', {name: 'Saved AI evaluation'})).toBeInTheDocument();


    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();

  });

  it('loads historical results without spending credit and flags a changed brief', async () => {

    vi.mocked(listEvaluations).mockResolvedValue({ ...empty, total: 1, items: [{ ...evaluation, submittedBrief: { ...project, ideaDescription: 'Old idea' } }] }); start();

    expect(await screen.findByRole('region', { name: 'Saved AI evaluation' })).toBeInTheDocument();

    expect(screen.getByText(/current brief differs/)).toBeInTheDocument();

    expect(analyzeProject).not.toHaveBeenCalled();

  });

  it('keeps the previous result after failure and respects retry cooldown', async () => {

    vi.mocked(listEvaluations).mockResolvedValue({ ...empty, total: 1, items: [evaluation] });

    vi.mocked(analyzeProject).mockRejectedValue(new EvaluationRequestError('Please wait.', 60)); start();

    await screen.findByRole('region', { name: 'Saved AI evaluation' }); fireEvent.click(screen.getByRole('button', { name: 'Analyze My Idea' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Please wait.');

    expect(screen.getByRole('region', { name: 'Saved AI evaluation' })).toBeInTheDocument();

    expect(screen.getByRole('button', { name: /Analyze again in/ })).toBeDisabled();

  });

  it('handles expired sessions', async () => {

    vi.mocked(listEvaluations).mockRejectedValue(new SessionExpiredError()); const expired = start();

    await waitFor(() => expect(expired).toHaveBeenCalledOnce());

  });

  it('shows project selection at the sidebar entry point', async () => {

    vi.mocked(listProjects).mockResolvedValue({ items: [project], total: 1, page: 1, pageSize: 12 });

    render(<ValidationPage session={session} onLogout={vi.fn()} onExpired={vi.fn()} />);

    expect(await screen.findByRole('link', { name: /Campus Meals/ })).toHaveAttribute('href', '#/projects/project/validation');

    expect(analyzeProject).not.toHaveBeenCalled();

  });

});


it('shows every saved evaluation together without history pagination', async () => {
  const first = Array.from({length:5},(_,i)=>({...evaluation,id:`evaluation-${i}`}));
  const older = {...evaluation,id:'older-evaluation',submittedBrief:{...project,title:'Earlier brief'}};
  vi.mocked(listEvaluations).mockImplementation(async (_token,_project,page)=>({items:page===1?first:[older],total:6,page,pageSize:5}));
  start();
  await screen.findByRole('region',{name:'Saved AI evaluation'});
  fireEvent.click(screen.getByRole('tab',{name:'Evaluation History'}));
  expect(screen.getByText('Earlier brief')).toBeInTheDocument();
  expect(screen.queryByRole('navigation',{name:'Validation pagination'})).not.toBeInTheDocument();
  expect(listEvaluations).toHaveBeenCalledWith('token','project',2,expect.any(AbortSignal));
});
