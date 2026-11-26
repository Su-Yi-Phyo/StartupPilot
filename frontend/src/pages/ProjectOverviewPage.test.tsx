import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProjectOverviewPage } from './ProjectOverviewPage';
import { getProjectOverview, ProjectNotFoundError, SessionExpiredError } from '@/lib/projects';
import type { Session } from '@/lib/authentication';

vi.mock('@/lib/projects', async importOriginal => ({ ...await importOriginal<typeof import('@/lib/projects')>(), getProjectOverview: vi.fn() }));
const session: Session = { accessToken: 'token', expiresAt: Date.now() + 3600000, user: { id: 'id', name: 'Alex', email: 'alex@example.com', createdAt: '2026-11-23' } };
const project = { id: 'project', title: 'Campus Meals', industry: 'Food & Beverage', ideaDescription: 'Affordable meals',
  problemStatement: 'High meal prices', targetCustomers: 'Students', proposedSolution: 'Discount marketplace', innovation: 'Live availability', createdAt: '2026-11-23T12:00:00Z' };
const empty = (p = project) => ({ project: p, metrics: { ideaScore: null, evaluationStale: false, canvasSections: 0, featureCount: 0, inProgressFeatures: 0, completedFeatures: 0, developmentPercent: 0, milestoneCount: 0, completedMilestones: 0 }, stages: [{ label: 'Project Created', done: true, detail: 'Brief saved', route: '' }], planningPercent: 20, history: [{ id: 'created', label: 'Project created', at: p.createdAt, route: '' }], nextStep: { label: 'Idea Evaluated', detail: 'No evaluation yet', route: '/validation' } });
beforeEach(() => { vi.mocked(getProjectOverview).mockReset(); });

afterEach(cleanup);
function start(props: Partial<Parameters<typeof ProjectOverviewPage>[0]> = {}) {
  return render(<ProjectOverviewPage id="project" session={session} onLogout={vi.fn()} onExpired={vi.fn()} {...props} />);
}
describe('Project overview', () => {
  it('loads the saved brief and creation history without invented metrics', async () => {
    vi.mocked(getProjectOverview).mockResolvedValue(empty()); start();
    expect(screen.getByRole('status')).toHaveTextContent('Loading project');
    expect(await screen.findByRole('heading', { name: 'Campus Meals' })).toBeInTheDocument();
    for (const value of ['Food & Beverage', 'High meal prices', 'Students', 'Discount marketplace', 'Live availability']) {
      expect(screen.getByText(value)).toBeInTheDocument();
    }
    expect(getProjectOverview).toHaveBeenCalledWith('token', 'project', expect.any(AbortSignal));
    expect(screen.getByText('Not evaluated')).toBeInTheDocument();
    expect(screen.getByText('0/9')).toBeInTheDocument();
    expect(screen.getByText('0 features')).toBeInTheDocument();
    expect(screen.getByText('0%')).toBeInTheDocument();
    expect(screen.queryByText('Competitors')).not.toBeInTheDocument();
    expect(screen.queryByText('17%')).not.toBeInTheDocument();
    expect(screen.getByText('Project Created')).toBeInTheDocument();
    expect(screen.getByText('Project created')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Idea Evaluated' })).toHaveAttribute('href', '#/projects/project/validation');
    expect(screen.getByRole('link', { name: 'All projects' })).toHaveAttribute('href', '#/projects');
  });
  it('handles optional values absent from older project records', async () => {
    vi.mocked(getProjectOverview).mockResolvedValue(empty({ ...project, title: 'Old project', problemStatement: '', targetCustomers: '', proposedSolution: '', innovation: '' })); start();
    await screen.findByRole('heading', { name: 'Old project' });
    expect(screen.getAllByText('Not provided')).toHaveLength(4);
  });
  it('shows a safe not-found state for missing or inaccessible projects', async () => {
    vi.mocked(getProjectOverview).mockRejectedValue(new ProjectNotFoundError()); start();
    expect(await screen.findByRole('alert')).toHaveTextContent('Project not found');
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
  });
  it('supports retry after a server or network failure', async () => {
    vi.mocked(getProjectOverview).mockRejectedValueOnce(new Error('Unable to connect.')).mockResolvedValueOnce(empty()); start();
    await screen.findByRole('alert');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('heading', { name: 'Campus Meals' })).toBeInTheDocument();
  });
  it('returns expired sessions to the sign-in flow', async () => {
    vi.mocked(getProjectOverview).mockRejectedValue(new SessionExpiredError());
    const expired = vi.fn(); start({ onExpired: expired });
    await waitFor(() => expect(expired).toHaveBeenCalledOnce());
  });
  it('does not display stale content when navigating to another project', async () => {
    vi.mocked(getProjectOverview).mockResolvedValueOnce(empty()).mockResolvedValueOnce(empty({ ...project, id: 'second', title: 'Another project' }));
    const view = start(); await screen.findByRole('heading', { name: 'Campus Meals' });
    view.rerender(<ProjectOverviewPage id="second" session={session} onLogout={vi.fn()} onExpired={vi.fn()} />);
    expect(await screen.findByRole('heading', { name: 'Another project' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Campus Meals' })).not.toBeInTheDocument();
  });
  it('displays recorded metrics, stages, and recent activity', async () => {
    vi.mocked(getProjectOverview).mockResolvedValue({ ...empty(), metrics: { ideaScore: 72, evaluationStale: false, canvasSections: 9, featureCount: 5, inProgressFeatures: 1, completedFeatures: 2, developmentPercent: 40, milestoneCount: 3, completedMilestones: 1 }, planningPercent: 100, history: [{ id: 'evaluation', label: 'Idea evaluation saved · 72/100', at: project.createdAt, route: '/validation' }], nextStep: { label: 'Track your implementation', detail: 'Planning work saved', route: '/mvp' } }); start();
    expect(await screen.findByText('72/100')).toBeInTheDocument();
    expect(screen.getByText('9/9')).toBeInTheDocument(); expect(screen.getByText('5 features')).toBeInTheDocument(); expect(screen.getByText('40%')).toBeInTheDocument();
    expect(screen.getByText('Idea evaluation saved · 72/100')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Track your implementation' })).toHaveAttribute('href', '#/projects/project/mvp');
    expect(screen.queryByText('Competitors')).not.toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Planning stages recorded' })).toHaveAttribute('aria-valuenow', '100');
  });

});
