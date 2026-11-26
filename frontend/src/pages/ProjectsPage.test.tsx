import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProjectsPage } from './ProjectsPage';
import { createProject, deleteProject, updateProject, listProjects, SessionExpiredError } from '@/lib/projects';
import type { Session } from '@/lib/authentication';

vi.mock('@/lib/projects', async importOriginal => ({ ...await importOriginal<typeof import('@/lib/projects')>(), listProjects: vi.fn(), createProject: vi.fn(), updateProject: vi.fn(), deleteProject: vi.fn() }));
const session: Session = { accessToken: 'token', expiresAt: Date.now() + 3600000, user: { id: 'id', name: 'Alex Morgan', email: 'alex@example.com', createdAt: '2026-11-23' } };
const project = { id: 'project', title: 'Campus Meals', ideaDescription: 'Affordable campus food', industry: 'Food & Beverage', createdAt: '2026-11-23T12:00:00Z' };
const empty = { items: [], total: 0, page: 1, pageSize: 12 };
beforeEach(() => {
  vi.mocked(listProjects).mockReset(); vi.mocked(createProject).mockReset();
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
});
afterEach(cleanup);
function start(props: Partial<Parameters<typeof ProjectsPage>[0]> = {}) {
  return render(<ProjectsPage session={session} onLogout={vi.fn()} onExpired={vi.fn()} {...props} />);
}
describe('My Projects', () => {
  it('sends search and status filters to the server', async () => {
    vi.mocked(listProjects).mockResolvedValue(empty); start();
    await screen.findByRole('heading', { name: 'No startup projects yet.' });
    fireEvent.change(screen.getByRole('textbox', { name: 'Search projects' }), { target: { value: 'Campus' } });
    await waitFor(() => expect(listProjects).toHaveBeenLastCalledWith('token', 1, expect.any(AbortSignal), { search: 'Campus', status: '' }));
    fireEvent.click(screen.getByRole('button', { name: 'Completed' }));
    await waitFor(() => expect(listProjects).toHaveBeenLastCalledWith('token', 1, expect.any(AbortSignal), { search: 'Campus', status: 'completed' }));
  });
  it('prefills edits and saves the chosen manual status', async () => {
    vi.mocked(listProjects).mockResolvedValue({ items: [project], total: 1, page: 1, pageSize: 12 });
    vi.mocked(updateProject).mockResolvedValue(project); start();
    await screen.findByRole('heading', { name: project.title });
    fireEvent.click(screen.getByText('Edit project'));
    expect(screen.getByLabelText('Project Name')).toHaveValue(project.title);
    fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'completed' } });
    for (let i = 0; i < 3; i++) fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
    await waitFor(() => expect(updateProject).toHaveBeenCalledWith('token', project.id, expect.objectContaining({ status: 'completed' })));
    expect(await screen.findByText('Project updated successfully.')).toBeInTheDocument();
  });
  it('requires confirmation before deletion and refreshes after success', async () => {
    vi.mocked(listProjects).mockResolvedValueOnce({ items: [project], total: 1, page: 1, pageSize: 12 }).mockResolvedValue(empty);
    vi.mocked(deleteProject).mockReset().mockResolvedValue(); start();
    await screen.findByRole('heading', { name: project.title });
    fireEvent.click(screen.getByText('Delete project'));
    expect(deleteProject).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Delete Project' }));
    expect(await screen.findByText('Project deleted successfully.')).toBeInTheDocument();
    expect(deleteProject).toHaveBeenCalledWith('token', project.id);
  });
  it('shows loading, actual user details, and the saved project', async () => {
    vi.mocked(listProjects).mockResolvedValue({ items: [project], total: 1, page: 1, pageSize: 12 });
    start();
    expect(screen.getByRole('status')).toHaveTextContent('Loading your projects');
    expect(await screen.findByRole('heading', { name: 'Campus Meals' })).toBeInTheDocument();
    expect(screen.getByText('Alex Morgan')).toBeInTheDocument();
    expect(screen.getByText('1 project')).toBeInTheDocument();
    expect(screen.queryByText('84/100')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'In Progress' })).toBeInTheDocument();
    expect(screen.getByText('Not evaluated')).toBeInTheDocument();
    expect(screen.getByText('Not tracked')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open project Campus Meals' })).toHaveAttribute('href', '#/projects/project');
  });
  it('shows a useful empty state', async () => {
    vi.mocked(listProjects).mockResolvedValue(empty); start();
    expect(await screen.findByRole('heading', { name: 'No startup projects yet.' })).toBeInTheDocument();
  });
  it('allows retry after loading failure', async () => {
    vi.mocked(listProjects).mockRejectedValueOnce(new Error('Unable to connect.')).mockResolvedValueOnce(empty); start();
    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to connect.');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('heading', { name: 'No startup projects yet.' })).toBeInTheDocument();
  });
  it('requests the next page using the backend total', async () => {
    vi.mocked(listProjects).mockResolvedValueOnce({ items: [project], total: 13, page: 1, pageSize: 12 })
      .mockResolvedValueOnce({ items: [{ ...project, title: 'Page two project' }], total: 13, page: 2, pageSize: 12 }); start();
    await screen.findByText('Page 1 of 2');
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByRole('heading', { name: 'Page two project' })).toBeInTheDocument();
    expect(listProjects).toHaveBeenLastCalledWith('token', 2, expect.any(AbortSignal), { search: '', status: '' });
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
  });
  it('logs out and handles expired authentication', async () => {
    const logout = vi.fn(); const expired = vi.fn();
    vi.mocked(listProjects).mockRejectedValue(new SessionExpiredError()); start({ onLogout: logout, onExpired: expired });
    fireEvent.click(screen.getByRole('button', { name: 'Logout' }));
    expect(logout).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Yes, log out' }));
    expect(logout).toHaveBeenCalledOnce();
    await waitFor(() => expect(expired).toHaveBeenCalledOnce());
  });
  it('creates in a modal on the current page and refreshes the saved project list', async () => {
    vi.mocked(listProjects).mockResolvedValueOnce(empty).mockResolvedValueOnce({ items: [project], total: 1, page: 1, pageSize: 12 });
    vi.mocked(createProject).mockResolvedValue(project); start();
    await screen.findByRole('heading', { name: 'No startup projects yet.' });
    fireEvent.click(screen.getAllByRole('button', { name: 'New Project' })[0]);
    expect(screen.getByRole('dialog')).toBeVisible();
    expect(screen.getByRole('heading', { name: 'My Startup Projects' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Project Name'), { target: { value: 'Campus Meals' } });
    fireEvent.change(screen.getByLabelText('Description'), { target: { value: 'Affordable campus food' } });
    for (let i = 0; i < 3; i++) fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    fireEvent.click(screen.getByRole('button', { name: 'Create Startup Project' }));
    expect(await screen.findByRole('heading', { name: 'Campus Meals' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText('Project created successfully.')).toBeInTheDocument();
    expect(listProjects).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss notification' }));
    expect(screen.queryByText('Project created successfully.')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Campus Meals' })).toBeInTheDocument();
  });
});
