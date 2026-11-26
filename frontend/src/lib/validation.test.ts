import { afterEach, describe, expect, it, vi } from 'vitest';
import { analyzeProject, EvaluationRequestError, listEvaluations } from './validation';
afterEach(() => vi.unstubAllGlobals());
describe('Evaluation API client', () => {
  it('posts explicit acknowledgement with server authentication', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response('{}')); vi.stubGlobal('fetch', fetch);
    await analyzeProject('token', 'project');
    expect(fetch).toHaveBeenCalledWith('/api/projects/project/validations', expect.objectContaining({ method: 'POST', body: '{"acknowledgeExternalProcessing":true}', headers: expect.objectContaining({ Authorization: 'Bearer token' }) }));
  });
  it('reads paginated history without generating', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response('{}')); vi.stubGlobal('fetch', fetch);
    await listEvaluations('token', 'project', 2);
    expect(fetch.mock.calls[0][0]).toBe('/api/projects/project/validations?page=2&pageSize=5');
    expect(fetch.mock.calls[0][1].method).toBeUndefined();
  });
  it('preserves the backend retry delay', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ message: 'Wait', retryAfterSeconds: 30 }), { status: 429 })));
    await expect(analyzeProject('token', 'project')).rejects.toEqual(new EvaluationRequestError('Analysis is temporarily limited. Please wait before trying again.', 30));
  });
  it('hides model and gateway details from provider failures', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ message: 'Gemini returned an invalid evaluation. gateway model details' }), { status: 502 })));
    await expect(analyzeProject('token', 'project')).rejects.toThrow('We couldn’t complete a reliable evaluation');
  });
});
