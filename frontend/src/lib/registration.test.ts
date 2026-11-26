import { afterEach, describe, expect, it, vi } from 'vitest';
import { register } from './registration';

afterEach(() => vi.unstubAllGlobals());
const input = { name: 'Alex', email: 'alex@example.com', password: 'a-long-secure-password' };
describe('Registration API', () => {
  it('sends only the backend registration contract', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ id: 'user' }) });
    vi.stubGlobal('fetch', fetchMock);
    await expect(register(input)).resolves.toEqual({ id: 'user' });
    expect(fetchMock).toHaveBeenCalledWith('/api/auth/register', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(input),
    });
  });
  it.each([[409, 'already exists'], [400, 'check your details'], [500, 'try again later']])('handles HTTP %s', async (status, message) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status }));
    await expect(register(input)).rejects.toThrow(message as string);
  });
  it('explains connection failures', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Network error')));
    await expect(register(input)).rejects.toThrow('Unable to connect');
  });
});
