import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { VerifyEmailPage } from './VerifyEmailPage';
import { confirmEmail, resendVerification } from '@/lib/identity';
vi.mock('@/lib/identity', () => ({ confirmEmail: vi.fn(), resendVerification: vi.fn() }));
beforeEach(() => { vi.resetAllMocks(); sessionStorage.clear(); sessionStorage.setItem('pendingVerification', JSON.stringify({ email: 'user@example.com', sent: true, sentAt: Date.now() })); });
afterEach(cleanup);
describe('Email confirmation page', () => {
  it('prefills email, preserves leading zeroes, confirms without logging in, and clears pending state', async () => {
    vi.mocked(confirmEmail).mockResolvedValue({ message: 'Confirmed' }); render(<VerifyEmailPage />);
    expect(screen.getByLabelText('Email address')).toHaveValue('user@example.com');
    expect(screen.getByRole('button', { name: 'Confirm email' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Confirmation code'), { target: { value: '012345' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm email' }));
    expect(await screen.findByRole('heading', { name: 'Your account is ready' })).toBeInTheDocument();
    expect(confirmEmail).toHaveBeenCalledWith('user@example.com', '012345');
    expect(screen.getByRole('link', { name: 'Continue to sign in' })).toHaveAttribute('href', '#/login');
    expect(sessionStorage.getItem('pendingVerification')).toBeNull();
  });
  it('keeps inputs after invalid code and does not claim confirmation', async () => {
    vi.mocked(confirmEmail).mockRejectedValue(new Error('Code expired')); render(<VerifyEmailPage />);
    fireEvent.change(screen.getByLabelText('Confirmation code'), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm email' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Code expired');
    expect(screen.getByLabelText('Confirmation code')).toHaveValue('123456');
    expect(screen.queryByText('Your account is ready')).not.toBeInTheDocument();
  });
  it('handles send failure honestly and supports resend with cooldown', async () => {
    sessionStorage.setItem('pendingVerification', JSON.stringify({ email: 'user@example.com', sent: false, sentAt: 0 }));
    vi.mocked(resendVerification).mockResolvedValue({ message: 'If needed, a code will be sent.' }); render(<VerifyEmailPage />);
    expect(screen.getByRole('status')).toHaveTextContent('could not send');
    fireEvent.click(screen.getByRole('button', { name: 'Resend code' }));
    await waitFor(() => expect(resendVerification).toHaveBeenCalledWith('user@example.com'));
    expect(await screen.findByRole('button', { name: /Resend in/ })).toBeDisabled();
  });
});
