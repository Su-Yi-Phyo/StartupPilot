import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AccountPage } from './AccountPage';
import { changePassword, updateProfile } from '@/lib/account';
import { SessionExpiredError } from '@/lib/projects';

vi.mock('@/lib/account', () => ({ changePassword: vi.fn(), updateProfile: vi.fn() }));
const session = { accessToken: 'test-token', expiresAt: Date.now() + 3600000, user: { id: 'user', name: 'Alex Morgan', email: 'alex@example.com', createdAt: '2026-11-23T12:00:00Z' } };
beforeEach(() => { vi.resetAllMocks(); localStorage.clear(); });
afterEach(() => { cleanup(); localStorage.clear(); vi.unstubAllGlobals(); });
function start(section: 'profile' | 'settings' = 'profile') {
  const onUserUpdated = vi.fn(); const onExpired = vi.fn();
  const view = render(<AccountPage section={section} session={session} onLogout={vi.fn()} onExpired={onExpired} onUserUpdated={onUserUpdated} />);
  return { ...view, onUserUpdated, onExpired };
}
function passwords(next = 'MyNewPassword12!', confirm = next) {
  fireEvent.change(screen.getByLabelText('Current password'), { target: { value: 'CurrentPassword12!' } });
  fireEvent.change(screen.getByLabelText('New password'), { target: { value: next } });
  fireEvent.change(screen.getByLabelText('Confirm new password'), { target: { value: confirm } });
}
describe('Profile and settings', () => {
  it('saves the name and returns the updated user to the shared session', async () => {
    const updated = { ...session.user, name: 'Suzy' }; vi.mocked(updateProfile).mockResolvedValue(updated);
    const { onUserUpdated } = start();
    expect(screen.getByLabelText('Email address')).toHaveAttribute('readonly');
    expect(screen.getByRole('button', { name: 'Save Changes' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Suzy' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Profile updated.');
    expect(onUserUpdated).toHaveBeenCalledWith(updated);
  });
  it('rejects blank profile names before sending', async () => {
    start(); fireEvent.change(screen.getByLabelText('Full name'), { target: { value: '  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('between 1 and 100');
    expect(updateProfile).not.toHaveBeenCalled();
  });
  it.each([['short', 'short'], ['Password with spaces12', 'Password with spaces12'], ['MyNewPassword12!', 'DifferentPassword12!']])('validates new password input', async (next, confirm) => {
    start(); passwords(next, confirm); fireEvent.click(screen.getByRole('button', { name: 'Update Password' }));
    expect(await screen.findByRole('alert')).toBeInTheDocument(); expect(changePassword).not.toHaveBeenCalled();
  });
  it('clears password fields after a successful change', async () => {
    vi.mocked(changePassword).mockResolvedValue(); start(); passwords();
    fireEvent.click(screen.getByRole('button', { name: 'Update Password' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Password changed');
    expect(changePassword).toHaveBeenCalledWith('test-token', 'CurrentPassword12!', 'MyNewPassword12!');
    expect(screen.getByLabelText('Current password')).toHaveValue('');
    expect(screen.getByLabelText('New password')).toHaveValue('');
    expect(screen.getByLabelText('Confirm new password')).toHaveValue('');
  });
  it('shows incorrect-current-password feedback and handles session expiry', async () => {
    vi.mocked(changePassword).mockRejectedValueOnce(new Error('Current password is incorrect.')).mockRejectedValueOnce(new SessionExpiredError());
    const { onExpired } = start(); passwords(); fireEvent.click(screen.getByRole('button', { name: 'Update Password' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Current password is incorrect.');
    fireEvent.click(screen.getByRole('button', { name: 'Update Password' }));
    await waitFor(() => expect(onExpired).toHaveBeenCalledOnce());
  });
  it('applies and remembers appearance, including across remounts', () => {
    const view = start('settings');
    fireEvent.click(screen.getByRole('button', { name: 'Light' }));
    expect(view.container.querySelector('.workspace')).toHaveAttribute('data-theme', 'light');
    expect(localStorage.getItem('startuppilot-appearance')).toBe('light');
    view.unmount(); const remounted = start('settings');
    expect(remounted.container.querySelector('.workspace')).toHaveAttribute('data-theme', 'light');
    expect(screen.getByRole('button', { name: 'Light' })).toHaveAttribute('aria-pressed', 'true');
  });
  it('follows operating-system changes in System mode', () => {
    const media = { matches: false, addEventListener: vi.fn((_name: string, _callback: () => void) => {}), removeEventListener: vi.fn() };
    vi.stubGlobal('matchMedia', vi.fn(() => media)); const view = start('settings');
    fireEvent.click(screen.getByRole('button', { name: 'System' }));
    expect(view.container.querySelector('.workspace')).toHaveAttribute('data-theme', 'light');
    media.matches = true;
    fireEvent(window, new StorageEvent('storage', { key: 'startuppilot-appearance' }));
    // Both the page and layout subscribe to the media preference.
    act(() => { for (const [, callback] of media.addEventListener.mock.calls) callback(); });
    return waitFor(() => expect(view.container.querySelector('.workspace')).toHaveAttribute('data-theme', 'dark'));
  });
});
