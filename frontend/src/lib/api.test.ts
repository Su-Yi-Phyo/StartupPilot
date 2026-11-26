import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiGet } from './api';

afterEach(() => vi.unstubAllGlobals());

describe('apiGet', () => {
  it('uses the API proxy and returns JSON', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ status: 'ok' }) });
    vi.stubGlobal('fetch', fetchMock);
    await expect(apiGet('/health')).resolves.toEqual({ status: 'ok' });
    expect(fetchMock).toHaveBeenCalledWith('/api/health', { headers: { Accept: 'application/json' } });
  });

  it('reports HTTP failure without exposing the server response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 503 }));
    await expect(apiGet('/health/ready')).rejects.toThrow('API request failed (503).');
  });

  it('propagates network failure', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(apiGet('/health')).rejects.toThrow('Failed to fetch');
  });
});
