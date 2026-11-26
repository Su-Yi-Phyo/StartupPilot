import { SessionExpiredError } from './projects';
import type { RegisteredUser } from './registration';

async function accountRequest<T>(token: string, path: string, method: string, body: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/auth/${path}`, { method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body) });
  } catch { throw new Error('Unable to connect. Please try again.'); }
  if (response.status === 401) throw new SessionExpiredError();
  if (response.status === 400 || response.status === 409) {
    const data = await response.json().catch(() => ({}));
    throw new Error(typeof data.message === 'string' ? data.message : 'Please check your details and try again.');
  }
  if (!response.ok) throw new Error('Unable to update your account right now.');
  return response.status === 204 ? undefined as T : response.json();
}
export function updateProfile(token: string, name: string) { return accountRequest<RegisteredUser>(token, 'me', 'PATCH', { name: name.trim() }); }
export function changePassword(token: string, currentPassword: string, newPassword: string) { return accountRequest<void>(token, 'change-password', 'POST', { currentPassword, newPassword }); }
