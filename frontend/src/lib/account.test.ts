import { afterEach, describe, expect, it, vi } from 'vitest';
import { changePassword, updateProfile } from './account';
import { SessionExpiredError } from './projects';
afterEach(() => vi.unstubAllGlobals());
describe('Account API', () => {
  it('sends a trimmed profile name with bearer authentication', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ name: 'Suzy' })));
    vi.stubGlobal('fetch', fetch); await updateProfile('token', ' Suzy ');
    expect(fetch).toHaveBeenCalledWith('/api/auth/me', expect.objectContaining({ method: 'PATCH', body: '{"name":"Suzy"}', headers: expect.objectContaining({ Authorization: 'Bearer token' }) }));
  });
  it('accepts a 204 password response without parsing JSON', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 204 })));
    await expect(changePassword('token', 'oldPassword12!', 'newPassword12!')).resolves.toBeUndefined();
  });
  it('distinguishes incorrect passwords from expired sessions', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({ message: 'Current password is incorrect.' }), { status: 400 })).mockResolvedValueOnce(new Response(null, { status: 401 })));
    await expect(changePassword('token', 'wrongPassword12', 'newPassword12!')).rejects.toThrow('Current password is incorrect.');
    await expect(updateProfile('token', 'Suzy')).rejects.toBeInstanceOf(SessionExpiredError);
  });
});
