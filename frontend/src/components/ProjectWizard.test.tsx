import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProjectWizard, industries } from './ProjectWizard';
import { createProject, SessionExpiredError } from '@/lib/projects';

vi.mock('@/lib/projects', async importOriginal => ({ ...await importOriginal<typeof import('@/lib/projects')>(), createProject: vi.fn() }));
beforeEach(() => {
  vi.mocked(createProject).mockReset();
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
});
afterEach(cleanup);
function start(props: Partial<Parameters<typeof ProjectWizard>[0]> = {}) {
  return render(<ProjectWizard token="test-token" onClose={vi.fn()} onCreated={vi.fn()} onExpired={vi.fn()} {...props} />);
}
function basic() {
  fireEvent.change(screen.getByLabelText('Project Name'), { target: { value: '  Campus Meals  ' } });
  fireEvent.change(screen.getByLabelText('Description'), { target: { value: ' Affordable meals ' } });
  fireEvent.change(screen.getByLabelText(/Industry/), { target: { value: 'Food & Beverage' } });
}
function next() { fireEvent.click(screen.getByRole('button', { name: 'Continue' })); }
function review() { basic(); next(); next(); next(); }

describe('New Project wizard', () => {
  it('opens as a dialog with the approved industry list', () => {
    start();
    expect(screen.getByRole('dialog')).toBeVisible();
    expect(screen.getAllByRole('option')).toHaveLength(industries.length + 1);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');
  });
  it('blocks progression without the required fields', () => {
    start(); next();
    expect(screen.getByText('Project Name is required.')).toBeInTheDocument();
    expect(screen.getByText('Description is required.')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');
    expect(createProject).not.toHaveBeenCalled();
  });
  it('keeps values when moving backwards and forwards', () => {
    start(); basic(); next();
    fireEvent.change(screen.getByLabelText(/Problem Statement/), { target: { value: 'High food prices' } });
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByLabelText('Project Name')).toHaveValue('  Campus Meals  ');
    expect(screen.getByLabelText(/Industry/)).toHaveValue('Food & Beverage');
    next();
    expect(screen.getByLabelText(/Problem Statement/)).toHaveValue('High food prices');
  });
  it('confirms discarding a dirty form and can return to editing', () => {
    const close = vi.fn(); start({ onClose: close }); basic();
    fireEvent.click(screen.getByRole('button', { name: 'Close new project' }));
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Discard this project?');
    fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
    expect(screen.getByLabelText('Project Name')).toHaveValue('  Campus Meals  ');
    expect(close).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Discard project' }));
    expect(close).toHaveBeenCalledOnce();
  });
  it('cancels an empty form directly', () => {
    const close = vi.fn(); start({ onClose: close });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(close).toHaveBeenCalledOnce();
  });
  it('handles Escape through the same discard confirmation', () => {
    const close = vi.fn(); start({ onClose: close }); basic();
    const event = new Event('cancel', { cancelable: true });
    fireEvent(screen.getByRole('dialog'), event);
    expect(event.defaultPrevented).toBe(true);
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Discard this project?');
    expect(close).not.toHaveBeenCalled();
  });
  it('reviews actual input and creates once with trimmed values', async () => {
    let resolve!: (project: Awaited<ReturnType<typeof createProject>>) => void;
    vi.mocked(createProject).mockImplementation(() => new Promise(done => { resolve = done; }));
    const created = vi.fn(); start({ onCreated: created }); review();
    expect(screen.getByText('Campus Meals')).toBeInTheDocument();
    expect(screen.getAllByText('Not provided')).toHaveLength(4);
    fireEvent.submit(screen.getByRole('form'));
    fireEvent.submit(screen.getByRole('form'));
    expect(createProject).toHaveBeenCalledOnce();
    expect(createProject).toHaveBeenCalledWith('test-token', { title: 'Campus Meals', ideaDescription: 'Affordable meals', industry: 'Food & Beverage', problemStatement: null, targetCustomers: null, proposedSolution: null, innovation: null });
    expect(screen.getByRole('button', { name: 'Creating project…' })).toBeDisabled();
    const cancel = new Event('cancel', { cancelable: true });
    fireEvent(screen.getByRole('dialog'), cancel);
    expect(cancel.defaultPrevented).toBe(true);
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(created).not.toHaveBeenCalled();
    resolve({ id: 'id', title: 'Campus Meals', ideaDescription: 'Affordable meals', createdAt: '2026-11-23' });
    await waitFor(() => expect(created).toHaveBeenCalledOnce());
  });
  it('preserves input on API failure and supports retry', async () => {
    vi.mocked(createProject).mockRejectedValueOnce(new Error('Unable to connect.'));
    const created = vi.fn(); start({ onCreated: created }); review();
    fireEvent.click(screen.getByRole('button', { name: 'Create Startup Project' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to connect.');
    expect(created).not.toHaveBeenCalled();
    expect(screen.getByText('Campus Meals')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create Startup Project' })).toBeEnabled();
  });
  it('ends an expired session without confirming creation', async () => {
    vi.mocked(createProject).mockRejectedValue(new SessionExpiredError());
    const expired = vi.fn(); const created = vi.fn(); start({ onExpired: expired, onCreated: created }); review();
    fireEvent.click(screen.getByRole('button', { name: 'Create Startup Project' }));
    await waitFor(() => expect(expired).toHaveBeenCalledOnce());
    expect(created).not.toHaveBeenCalled();
  });
});
