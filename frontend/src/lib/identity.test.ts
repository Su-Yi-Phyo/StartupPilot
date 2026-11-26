import { afterEach, describe, expect, it, vi } from 'vitest';
import { confirmEmail } from './identity';
afterEach(() => vi.restoreAllMocks());
describe('Email code API', () => {
  it('sends the email and code in the request body', async () => {
    const fetcher = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}'));
    await confirmEmail(' USER@example.com ', '012345');
    expect(fetcher).toHaveBeenCalledWith('/api/auth/verify-email', expect.objectContaining({ body: JSON.stringify({ email: 'user@example.com', code: '012345' }) }));
  });
  it('shows a safe error instead of provider details', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ message: 'private detail' }), { status: 400 }));
    await expect(confirmEmail('user@example.com', '123456')).rejects.toThrow('code is invalid');
  });
});
