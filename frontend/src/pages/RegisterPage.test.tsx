import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RegisterPage } from './RegisterPage';
import { register } from '@/lib/registration';

vi.mock('@/lib/registration', () => ({ register: vi.fn() }));
const registerMock = vi.mocked(register);
beforeEach(() => { registerMock.mockReset(); sessionStorage.clear(); window.location.hash = '#/register'; });
afterEach(cleanup);

function fill() {
  fireEvent.change(screen.getByLabelText('Full Name'), { target: { value: '  Alex  ' } });
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: ' Alex@Example.com ' } });
  fireEvent.change(screen.getByLabelText('Password', { exact: true }), { target: { value: 'a-long-secure-password' } });
  fireEvent.change(screen.getByLabelText('Confirm Password'), { target: { value: 'a-long-secure-password' } });
  fireEvent.click(screen.getByRole('checkbox'));
}

describe('Registration page', () => {
  it('toggles both password fields independently without submitting registration', () => {
    render(<RegisterPage />); fill();
    fireEvent.click(screen.getByRole('button', { name: /^Show password$/ }));
    expect(screen.getByLabelText('Password', { exact: true })).toHaveAttribute('type', 'text');
    expect(screen.getByLabelText('Confirm Password')).toHaveAttribute('type', 'password');
    fireEvent.click(screen.getByRole('button', { name: 'Show confirm password' }));
    expect(screen.getByLabelText('Confirm Password')).toHaveAttribute('type', 'text');
    expect(screen.getByLabelText('Confirm Password')).toHaveValue('a-long-secure-password');
    expect(registerMock).not.toHaveBeenCalled();
  });
  it('navigates pending registrations to code confirmation without storing the password', async () => {
    registerMock.mockResolvedValue({ id: 'id', name: 'Alex', email: 'alex@example.com', createdAt: '2026-11-23', verificationRequired: true, verificationEmailSent: true });
    render(<RegisterPage />); fill(); fireEvent.click(screen.getByRole('button', { name: 'Create Account' }));
    await waitFor(() => expect(window.location.hash).toBe('#/verify-email'));
    expect(JSON.parse(sessionStorage.getItem('pendingVerification')!)).toMatchObject({ email: 'alex@example.com', sent: true });
    expect(sessionStorage.getItem('pendingVerification')).not.toContain('password');
    expect(screen.queryByText('Account created')).not.toBeInTheDocument();
  });
  it('shows the approved fields and omits unsupported sign-in controls', () => {
    render(<RegisterPage />);
    expect(screen.getByRole('heading', { name: 'Create your account' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '#/login');
    expect(screen.queryByRole('button', { name: 'Continue with Google' })).not.toBeInTheDocument();
    expect(screen.queryByText('84/100')).not.toBeInTheDocument();
  });
  it('validates empty fields and focuses the first invalid field', () => {
    render(<RegisterPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Create Account' }));
    expect(screen.getByText('Enter your full name (1–100 characters).')).toBeInTheDocument();
    expect(screen.getByLabelText('Full Name')).toHaveFocus();
    expect(registerMock).not.toHaveBeenCalled();
  });
  it('rejects mismatched passwords and missing agreement', () => {
    render(<RegisterPage />);
    fill();
    fireEvent.change(screen.getByLabelText('Confirm Password'), { target: { value: 'different-password' } });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Create Account' }));
    expect(screen.getByText('Your passwords must match.')).toBeInTheDocument();
    expect(screen.getByText('Please review and accept the terms to continue.')).toBeInTheDocument();
    expect(registerMock).not.toHaveBeenCalled();
  });
  it.each(['short123!@', 'a password with spaces', 'Password\t12345', 'Password\u00a012345'])(
    'rejects invalid new passwords: %j', password => {
      render(<RegisterPage />);
      fill();
      fireEvent.change(screen.getByLabelText('Password', { exact: true }), { target: { value: password } });
      fireEvent.change(screen.getByLabelText('Confirm Password'), { target: { value: password } });
      fireEvent.click(screen.getByRole('button', { name: 'Create Account' }));
      expect(registerMock).not.toHaveBeenCalled();
      expect(screen.getByLabelText('Password', { exact: true })).toHaveAttribute('aria-invalid', 'true');
    });
  it('submits normalized details and confirms only actual API success', async () => {
    registerMock.mockResolvedValue({ id: 'id', name: 'Alex', email: 'alex@example.com', createdAt: '2026-11-23' });
    render(<RegisterPage />);
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'Create Account' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Account created');
    expect(registerMock).toHaveBeenCalledWith({ name: 'Alex', email: 'alex@example.com', password: 'a-long-secure-password' });
  });
  it('blocks repeated submissions while the request is pending', async () => {
    let resolve!: (value: Awaited<ReturnType<typeof register>>) => void;
    registerMock.mockImplementation(() => new Promise(done => { resolve = done; }));
    render(<RegisterPage />);
    fill();
    fireEvent.submit(screen.getByRole('form', { name: 'Create your account' }));
    fireEvent.submit(screen.getByRole('form', { name: 'Create your account' }));
    expect(registerMock).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Creating account…' })).toBeDisabled();
    resolve({ id: 'id', name: 'Alex', email: 'alex@example.com', createdAt: '2026-11-23' });
    await screen.findByRole('status');
  });
  it('shows API errors and allows another attempt', async () => {
    registerMock.mockRejectedValue(new Error('An account with this email already exists.'));
    render(<RegisterPage />);
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'Create Account' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('An account with this email already exists.');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Create Account' })).toBeEnabled());
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
  it('opens and closes the legal document', () => {
    HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
    HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
    render(<RegisterPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Terms and Conditions' }));
    expect(screen.getByRole('dialog', { name: 'Terms and Conditions' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Close Terms and Conditions' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
