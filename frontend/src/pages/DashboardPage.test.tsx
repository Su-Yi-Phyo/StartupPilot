import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DashboardPage } from './DashboardPage';
import { createProject, getProjectOverview, getProjectSummary, listProjects, SessionExpiredError, type Project, type ProjectOverview, type ProjectSummary } from '@/lib/projects';
import { getEvaluationHistory, type EvaluationHistory } from '@/lib/validation';

vi.mock('@/lib/projects', async original => ({ ...await original<typeof import('@/lib/projects')>(), getProjectSummary: vi.fn(), listProjects: vi.fn(), getProjectOverview: vi.fn(), createProject: vi.fn() }));
vi.mock('@/lib/validation', async original => ({ ...await original<typeof import('@/lib/validation')>(), getEvaluationHistory: vi.fn() }));

const session = { accessToken: 'token', expiresAt: Date.now() + 3600000, user: { id: 'user', name: 'Alex Morgan', email: 'alex@example.com', createdAt: '2026-11-23' } };
const project: Project = { id: 'project', title: 'CampusHarvest', industry: 'Food & Beverage', status: 'draft', ideaDescription: 'Affordable campus meals.', createdAt: '2026-11-23T12:00:00Z', updatedAt: '2026-11-26T12:00:00Z', featureCount: 5, completedFeatures: 0, progressPercent: 0 };
const otherProject: Project = { ...project, id: 'other', title: 'Study Planner', industry: 'Education', status: 'in_progress' };
const summary: ProjectSummary = { total: 17, draft: 10, inProgress: 5, completed: 2, recentProjects: [project] };
const emptySummary: ProjectSummary = { total: 0, draft: 0, inProgress: 0, completed: 0, recentProjects: [] };
const overview = (p: Project = project): ProjectOverview => ({ project: p, metrics: { ideaScore: 52, evaluationStale: false, canvasSections: 9, featureCount: 5, inProgressFeatures: 1, completedFeatures: 0, developmentPercent: 0, milestoneCount: 3, completedMilestones: 0 }, stages: [
  { label: 'Idea Evaluated', done: true, detail: 'Evaluation saved', route: '/validation' }, { label: 'Business Model', done: true, detail: '9 of 9 sections', route: '/business-model' }, { label: 'Financial Assumptions', done: true, detail: 'Assumptions saved', route: '/business-model' }, { label: 'MVP Prioritized', done: false, detail: '0 of 5 RICE scored', route: '/mvp' }, { label: 'Roadmap Planned', done: true, detail: '3 milestones', route: '/roadmap' },
], planningPercent: 80, history: [], nextStep: { label: 'MVP Prioritized', detail: 'Add RICE estimates to saved features.', route: '/mvp' } });
const evaluationHistory = (p: Project = project, score = 52): EvaluationHistory => ({ total: 2, initial: { id: 'old', score: 40, createdAt: '2026-11-20T12:00:00Z' }, items: [{ id: 'old', score: 40, createdAt: '2026-11-20T12:00:00Z' }, { id: 'latest', score, createdAt: '2026-11-26T12:00:00Z' }], latest: { id: 'latest', projectId: p.id, submittedBrief: { title: p.title, ideaDescription: p.ideaDescription }, overallScore: score, model: 'private-model', createdAt: '2026-11-26T12:00:00Z', result: { summary: 'Saved assessment', scores: {} as never, strengths: [], weaknesses: [], risks: [], assumptions: [], recommendations: ['Interview campus vendors. This recommendation preserves the full original guidance for the user to read and act on after reviewing its details.'] } } });
const asProjectList = (items: Project[]) => ({ items, page: 1, pageSize: 100, total: items.length });
beforeEach(() => {
  vi.resetAllMocks();
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
  vi.mocked(getProjectSummary).mockResolvedValue(summary); vi.mocked(listProjects).mockResolvedValue(asProjectList([project]));
  vi.mocked(getProjectOverview).mockImplementation(async (_token, id) => overview(id === 'other' ? otherProject : project));
  vi.mocked(getEvaluationHistory).mockImplementation(async (_token, id) => evaluationHistory(id === 'other' ? otherProject : project, id === 'other' ? 81 : 52));
});
afterEach(cleanup);
function start() { const expired = vi.fn(); render(<DashboardPage session={session} onLogout={vi.fn()} onExpired={expired} />); return expired; }

describe('Dashboard', () => {
  it('shows actual portfolio totals and selected-project metrics without combining them', async () => {
    start();
    expect(screen.getByRole('status')).toHaveTextContent('Loading your dashboard');
    const stats = await screen.findByRole('region', { name: 'Portfolio statistics' });
    expect(within(stats).getByText('17')).toBeInTheDocument(); expect(within(stats).getByText('10')).toBeInTheDocument(); expect(within(stats).getByText('5')).toBeInTheDocument(); expect(within(stats).getByText('2')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Startup planning journey' })).toBeInTheDocument();
    expect(screen.getByLabelText('Choose project')).toHaveValue('project');
    expect(screen.getAllByText('Food & Beverage · Draft')).toHaveLength(2);
    expect(screen.getByRole('link', { name: 'Open project' })).toHaveAttribute('href', '#/projects/project');
    expect(screen.getByRole('progressbar', { name: 'Idea score' })).toHaveAttribute('aria-valuenow', '52');
    expect(screen.getByRole('progressbar', { name: 'Planning completeness' })).toHaveAttribute('aria-valuenow', '80');
    expect(screen.getByRole('progressbar', { name: 'Development progress' })).toHaveAttribute('aria-valuenow', '0');
    expect(screen.getByText('4 of 5 steps complete')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /MVP Prioritized: incomplete/ })).toHaveAttribute('href', '#/projects/project/mvp');
    expect(screen.queryByText(/startup success score/i)).not.toBeInTheDocument();
    expect(getEvaluationHistory).toHaveBeenCalledWith('token', 'project', expect.any(AbortSignal));
  });

  it('uses the latest evaluation, provides expandable original recommendations, and links to validation', async () => {
    start();
    const full = evaluationHistory().latest!.result.recommendations[0];
    const preview = await screen.findByText(`${full.slice(0, 110).trimEnd()}…`, { selector: 'strong' });
    const details = preview.closest('details')!;
    expect(details).not.toHaveAttribute('open');
    fireEvent.click(preview.closest('summary')!);
    expect(details).toHaveAttribute('open');
    expect(screen.getByText(full, { exact: true })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Review full evaluation' })).toHaveAttribute('href', '#/projects/project/validation');
    expect(screen.getByRole('img', { name: 'Saved idea score trend for CampusHarvest' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View all' })).toHaveAttribute('href', '#/projects');
  });

  it('switches all project-specific data together and clears prior insights while loading', async () => {
    vi.mocked(listProjects).mockResolvedValue(asProjectList([project, otherProject]));
    let finish!: (value: ProjectOverview) => void;
    vi.mocked(getProjectOverview).mockImplementation(async (_token, id) => id === 'other' ? new Promise(resolve => { finish = resolve; }) : overview());
    const view = render(<DashboardPage session={session} onLogout={vi.fn()} onExpired={vi.fn()} />);
    await screen.findByText('Startup planning journey');
    fireEvent.change(screen.getByLabelText('Choose project'), { target: { value: 'other' } });
    expect(screen.queryByRole('progressbar', { name: 'Idea score' })).not.toBeInTheDocument();
    const workspace = screen.getByRole('region', { name: 'Selected project workspace' });
    expect(within(workspace).queryByRole('progressbar', { name: 'Planning completeness' })).not.toBeInTheDocument();
    await screen.findByText('Loading Study Planner insights…');
    finish({ ...overview(otherProject), metrics: { ...overview(otherProject).metrics, ideaScore: 81 } });
    expect(await screen.findByText('Education · In Progress')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Idea score' })).toHaveAttribute('aria-valuenow', '81');
    expect(screen.getByRole('link', { name: 'Open evaluation history' })).toHaveAttribute('href', '#/projects/other/validation');
    view.unmount();
  });

  it('distinguishes an actual zero score from missing development data', async () => {
    vi.mocked(getProjectOverview).mockResolvedValue({ ...overview(), metrics: { ...overview().metrics, ideaScore: 0, featureCount: 0, inProgressFeatures: 0, completedFeatures: 0, developmentPercent: 0 } });
    vi.mocked(getEvaluationHistory).mockResolvedValue({ ...evaluationHistory(), total: 1, initial: { id: 'zero', score: 0, createdAt: '2026-11-26T12:00:00Z' }, items: [{ id: 'zero', score: 0, createdAt: '2026-11-26T12:00:00Z' }], latest: { ...evaluationHistory().latest!, id: 'zero', overallScore: 0, createdAt: '2026-11-26T12:00:00Z' } });
    start();
    expect(await screen.findByRole('progressbar', { name: 'Idea score' })).toHaveAttribute('aria-valuenow', '0');
    expect(screen.getByRole('img', { name: 'Development progress: Not tracked' })).toBeInTheDocument();
    expect(screen.getByText('No saved MVP features yet.')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Idea score' })).toHaveAttribute('aria-valuenow', '0');
  });

  it('supports an account with no projects and keeps create-project available', async () => {
    vi.mocked(getProjectSummary).mockResolvedValue(emptySummary); vi.mocked(listProjects).mockResolvedValue(asProjectList([])); start();
    expect(await screen.findByRole('heading', { name: 'No startup projects yet.' })).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Choose project' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create your first project' })).toBeInTheDocument();
  });

  it('retries dashboard loading and handles expired sessions', async () => {
    vi.mocked(getProjectSummary).mockRejectedValueOnce(new Error('Connection failed')).mockResolvedValue(summary);
    const view = render(<DashboardPage session={session} onLogout={vi.fn()} onExpired={vi.fn()} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Connection failed');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('heading', { name: 'Startup planning journey' })).toBeInTheDocument();
    view.unmount();
    vi.mocked(getProjectSummary).mockRejectedValue(new SessionExpiredError()); const expired = vi.fn();
    render(<DashboardPage session={session} onLogout={vi.fn()} onExpired={expired} />);
    fireEvent.click(screen.getByRole('button', { name: 'Refresh dashboard' }));
    await waitFor(() => expect(expired).toHaveBeenCalledOnce());
  });

  it('loads project overview and evaluations without making AI requests on dashboard refresh', async () => {
    start(); await screen.findByText('Startup planning journey');
    fireEvent.click(screen.getByRole('button', { name: 'Refresh dashboard' }));
    await waitFor(() => { expect(getProjectSummary).toHaveBeenCalledTimes(2); expect(getProjectOverview).toHaveBeenCalledTimes(2); expect(getEvaluationHistory).toHaveBeenCalledTimes(2); });
  });
});
