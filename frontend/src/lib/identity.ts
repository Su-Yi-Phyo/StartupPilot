export interface AuthProviders { emailVerificationRequired: boolean; emailRegistrationReady: boolean }
export async function authProviders(signal?: AbortSignal): Promise<AuthProviders> {
  let response: Response; try { response = await fetch('/api/auth/providers', { signal }); } catch { throw new Error('Sign-in options are temporarily unavailable. Please use email and password.'); }
  if (!response.ok) throw new Error('Sign-in options could not be loaded.'); return response.json();
}
async function post(path: string, body: unknown) {
  let r: Response; try { r = await fetch(`/api/auth/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body) }); } catch { throw new Error('Connection interrupted. Please try again.'); }
  if (!r.ok) { const messages: Record<number, string> = { 400: 'This code is invalid, expired, or no longer available. Check your code or request a new one.', 429: 'Too many requests. Please wait before trying again.', 503: 'This sign-in or email service is not configured or is temporarily unavailable.' }; throw new Error(messages[r.status] ?? 'Unable to complete your request. Please try again later.'); }
  return r.json();
}
export const resendVerification = (email: string): Promise<{ message: string }> => post('resend-verification', { email });
export const confirmEmail = (email: string, code: string): Promise<{ message: string }> => post('verify-email', { email: email.trim().toLowerCase(), code });
