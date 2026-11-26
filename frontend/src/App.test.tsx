import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { signIn } from './lib/authentication';
import { getProjectOverview } from './lib/projects';

vi.mock('./lib/authentication', () => ({ signIn: vi.fn() }));
vi.mock('./lib/canvas', async importOriginal => {
  const actual = await importOriginal<typeof import('./lib/canvas')>();
  return { ...actual, getCanvas: vi.fn().mockResolvedValue({ projectId: 'project', sections: Object.fromEntries(actual.canvasSections.map(([key]) => [key, ''])), version: 0, updatedAt: null }) };
});
vi.mock('./lib/projects', async importOriginal => ({ ...await importOriginal<typeof import('./lib/projects')>(),
  getProjectSummary: vi.fn().mockResolvedValue({ total: 0, draft: 0, inProgress: 0, completed: 0, recentProjects: [] }),
  listProjects: vi.fn().mockResolvedValue({ items: [], page: 1, pageSize: 12, total: 0 }),
  getProjectOverview: vi.fn().mockResolvedValue({ project: { id: 'project', title: 'Saved project', ideaDescription: 'Saved idea', createdAt: '2026-11-23T12:00:00Z' }, metrics: { ideaScore: null, evaluationStale: false, canvasSections: 0, featureCount: 0, inProgressFeatures: 0, completedFeatures: 0, developmentPercent: 0, milestoneCount: 0, completedMilestones: 0 }, stages: [], planningPercent: 0, history: [], nextStep: { label: 'Evaluate idea', detail: 'No evaluation', route: '/validation' } }),
  getProject: vi.fn().mockResolvedValue({ id: 'project', title: 'Saved project', ideaDescription: 'Saved idea', createdAt: '2026-11-23T12:00:00Z' }) }));
afterEach(() => { cleanup(); vi.useRealTimers(); window.location.hash = ''; vi.mocked(signIn).mockReset(); });
describe('Authentication navigation and session', () => {
  it('preserves a canvas deep link through sign-in and highlights Business Model', async () => {
    window.location.hash = '#/projects/project/business-model';
    vi.mocked(signIn).mockResolvedValue({ accessToken: 'token', expiresAt: Date.now() + 3600000,
      user: { id: 'id', name: 'Alex', email: 'alex@example.com', createdAt: '2026-11-23' } });
    render(<App />);
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'alex@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Password12!@' } });
    fireEvent.submit(screen.getByRole('form', { name: 'Sign in' }));
    expect(await screen.findByRole('button', { name: 'View Customer Segments in Detailed View' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Business Model' })).toHaveAttribute('aria-current', 'page');
  });
  it('opens protected account pages after sign-in and highlights the current sidebar link', async () => {
    window.location.hash = '#/profile';
    vi.mocked(signIn).mockResolvedValue({ accessToken: 'token', expiresAt: Date.now() + 3600000,
      user: { id: 'id', name: 'Alex', email: 'alex@example.com', createdAt: '2026-11-23' } });
    render(<App />);
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'alex@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Password12!@' } });
    fireEvent.submit(screen.getByRole('form', { name: 'Sign in' }));
    expect(await screen.findByRole('heading', { name: 'Your profile' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Profile' })).toHaveAttribute('aria-current', 'page');
    act(() => { window.location.hash = '#/settings'; window.dispatchEvent(new HashChangeEvent('hashchange')); });
    expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Settings' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'My Projects' })).not.toHaveAttribute('aria-current');
    act(() => { window.location.hash = '#/dashboard'; window.dispatchEvent(new HashChangeEvent('hashchange')); });
    expect(await screen.findByRole('heading', { name: /Good (morning|afternoon|evening), Alex/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page');
  });
  it('switches between register and sign-in routes', () => {
    window.location.hash = '#/register';
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Create your account' })).toBeInTheDocument();
    act(() => { window.location.hash = '#/login'; window.dispatchEvent(new HashChangeEvent('hashchange')); });
    expect(screen.getByRole('heading', { name: 'Sign in to StartupPilot' })).toBeInTheDocument();
    act(() => { window.location.hash = '#/register'; window.dispatchEvent(new HashChangeEvent('hashchange')); });
    expect(screen.getByRole('heading', { name: 'Create your account' })).toBeInTheDocument();
  });
  it('holds the session only in memory and expires it', async () => {
    vi.useFakeTimers();
    window.location.hash = '#/login';
    vi.mocked(signIn).mockResolvedValue({ accessToken: 'test-token', expiresAt: Date.now() + 3600000,
      user: { id: 'id', name: 'Alex', email: 'alex@example.com', createdAt: '2026-11-23' } });
    const localWrites = vi.spyOn(Storage.prototype, 'setItem');
    render(<App />);
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'alex@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Password12!@' } });
    await act(async () => { fireEvent.submit(screen.getByRole('form', { name: 'Sign in' })); });
    expect(screen.getByRole('heading', { name: /Good (morning|afternoon|evening), Alex/ })).toBeInTheDocument();
    expect(window.location.hash).toBe('#/dashboard');
    expect(localWrites).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(3600000); });
    expect(screen.getByRole('heading', { name: 'Sign in to StartupPilot' })).toBeInTheDocument();
    localWrites.mockRestore();
  });
  it('opens a project link after sign-in and navigates back to the list', async () => {
    window.location.hash = '#/projects/project';
    vi.mocked(signIn).mockResolvedValue({ accessToken: 'token', expiresAt: Date.now() + 3600000,
      user: { id: 'id', name: 'Alex', email: 'alex@example.com', createdAt: '2026-11-23' } });
    render(<App />);
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'alex@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Password12!@' } });
    fireEvent.submit(screen.getByRole('form', { name: 'Sign in' }));
    expect(await screen.findByRole('heading', { name: 'Saved project' })).toBeInTheDocument();
    expect(getProjectOverview).toHaveBeenCalledWith('token', 'project', expect.any(AbortSignal));
    act(() => { window.location.hash = '#/projects'; window.dispatchEvent(new HashChangeEvent('hashchange')); });
    expect(screen.getByRole('heading', { name: 'My Startup Projects' })).toBeInTheDocument();
  });
});
