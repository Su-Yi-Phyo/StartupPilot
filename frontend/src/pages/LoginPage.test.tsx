import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LoginPage } from './LoginPage';
import { signIn } from '@/lib/authentication';

vi.mock('@/lib/authentication', () => ({ signIn: vi.fn() }));
const signInMock = vi.mocked(signIn);
beforeEach(() => { signInMock.mockReset(); localStorage.clear(); });
afterEach(cleanup);
function fill(password = 'Password12!@') {
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'alex@example.com' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: password } });
}
describe('Sign-in page', () => {
  it('reveals and hides the password without submitting or changing its value', () => {
    render(<LoginPage onSignedIn={vi.fn()} />); fill();
    const password = screen.getByLabelText('Password'); expect(password).toHaveAttribute('type', 'password');
    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(password).toHaveAttribute('type', 'text'); expect(password).toHaveValue('Password12!@');
    fireEvent.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(password).toHaveAttribute('type', 'password'); expect(signInMock).not.toHaveBeenCalled();
  });
  it('remembers only the email after successful sign-in and clears it when unchecked', async () => {
    signInMock.mockResolvedValue({ accessToken: 'token', expiresAt: Date.now() + 3600000, user: { id: 'id', name: 'Alex', email: 'alex@example.com', createdAt: '2026-11-23' } });
    const view = render(<LoginPage onSignedIn={vi.fn()} />); fill();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Remember me' })); fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));
    await vi.waitFor(() => expect(localStorage.getItem('startuppilot.rememberedEmail')).toBe('alex@example.com'));
    expect(JSON.stringify(localStorage)).not.toContain('Password12');
    view.unmount(); render(<LoginPage onSignedIn={vi.fn()} />);
    expect(screen.getByLabelText('Email')).toHaveValue('alex@example.com');
    expect(screen.getByLabelText('Password')).toHaveValue('');
    expect(screen.getByLabelText('Password')).toHaveAttribute('autocomplete', 'current-password');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Remember me' })); expect(localStorage.getItem('startuppilot.rememberedEmail')).toBeNull();
  });
  it('shows the supplied design fields and navigation without unsupported controls', () => {
    render(<LoginPage onSignedIn={vi.fn()} />);
    expect(screen.getByRole('heading', { name: 'Sign in to StartupPilot' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Sign up' })).toHaveAttribute('href', '#/register');
    expect(screen.getByRole('checkbox', { name: 'Remember me' })).not.toBeChecked();
    expect(screen.queryByText('Resend confirmation email')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Continue with Google' })).not.toBeInTheDocument();
  });
  it('validates before sending a request', () => {
    render(<LoginPage onSignedIn={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(signInMock).not.toHaveBeenCalled();
  });
  it('supports legacy passwords with spaces and reports successful authentication', async () => {
    const session = { accessToken: 'token', expiresAt: Date.now() + 3600000, user: { id: 'id', name: 'Alex', email: 'alex@example.com', createdAt: '2026-11-23' } };
    signInMock.mockResolvedValue(session);
    const signedIn = vi.fn();
    render(<LoginPage onSignedIn={signedIn} />);
    fill('  legacy password  ');
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));
    await vi.waitFor(() => expect(signedIn).toHaveBeenCalledWith(session));
    expect(signInMock).toHaveBeenCalledWith('alex@example.com', '  legacy password  ');
  });
  it('shows failures without confirming sign-in', async () => {
    signInMock.mockRejectedValue(new Error('Invalid email or password.'));
    const signedIn = vi.fn();
    render(<LoginPage onSignedIn={signedIn} />);
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password.');
    expect(signedIn).not.toHaveBeenCalled();
  });
});
