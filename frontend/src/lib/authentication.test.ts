import { afterEach, describe, expect, it, vi } from 'vitest';
import { signIn } from './authentication';

afterEach(() => vi.unstubAllGlobals());
describe('Sign-in API', () => {
  it('verifies the user using the issued token before returning a session', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ accessToken: 'test-token', expiresIn: 3600 }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ id: 'user', name: 'Alex' }) });
    vi.stubGlobal('fetch', fetchMock);
    const session = await signIn(' Alex@Example.com ', '  legacy password  ');
    expect(session.user.name).toBe('Alex');
    expect(session.expiresAt).toBeGreaterThan(Date.now());
    expect(fetchMock.mock.calls[0][1].body).toBe(JSON.stringify({ email: 'alex@example.com', password: '  legacy password  ' }));
    expect(fetchMock.mock.calls[1][1].headers.Authorization).toBe('Bearer test-token');
  });
  it('returns a generic credential error for 401', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: false, status: 401 });
    vi.stubGlobal('fetch', fetchMock);
    await expect(signIn('alex@example.com', 'wrong-password')).rejects.toThrow('Invalid email or password.');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it('does not treat an unverified token as a signed-in session', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ accessToken: 'token', expiresIn: 3600 }) })
      .mockResolvedValueOnce({ ok: false, status: 401 }));
    await expect(signIn('alex@example.com', 'Password12!@')).rejects.toThrow('Unable to verify');
  });
  it('handles unavailable servers', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Network error')));
    await expect(signIn('alex@example.com', 'Password12!@')).rejects.toThrow('Unable to connect');
  });
});
