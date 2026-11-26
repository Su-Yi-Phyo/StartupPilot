import type { RegisteredUser } from './registration';

export interface Session {
  accessToken: string;
  user: RegisteredUser;
  expiresAt: number;
}

export async function signIn(email: string, password: string): Promise<Session> {
  try {
    const response = await fetch('/api/auth/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
    });
    if (response.status === 403) throw new Error('Confirm your email before signing in. Open the email confirmation page to enter or resend your code.');
    if (response.status === 401) throw new Error('Invalid email or password.');
    if (!response.ok) throw new Error('Unable to sign in. Please check your details and try again.');
    const login: { accessToken: string; expiresIn: number } = await response.json();
    const current = await fetch('/api/auth/me', { headers: { Authorization: `Bearer ${login.accessToken}`, Accept: 'application/json' } });
    if (!current.ok) throw new Error('Unable to verify your session. Please sign in again.');
    return { accessToken: login.accessToken, expiresAt: Date.now() + login.expiresIn * 1000, user: await current.json() as RegisteredUser };
  } catch (error) {
    if (error instanceof TypeError) throw new Error('Unable to connect. Check your connection and try again.');
    throw error;
  }
}
