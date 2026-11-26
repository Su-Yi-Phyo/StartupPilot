import { afterEach, describe, expect, it, vi } from 'vitest';
import { applyCanvasSections, CanvasConflictError, generateCanvas, getCanvas, saveCanvasSection } from './canvas';
import { SessionExpiredError } from './projects';
afterEach(() => vi.unstubAllGlobals());
describe('Canvas API client', () => {
  it('sends generation consent separately from a versioned application request', async () => {
    const fetch = vi.fn().mockImplementation(async () => new Response('{}')); vi.stubGlobal('fetch', fetch);
    await generateCanvas('token', 'project');
    expect(fetch.mock.calls[0][0]).toBe('/api/projects/project/business-model/suggestions');
    expect(fetch.mock.calls[0][1].body).toBe('{"acknowledgeExternalProcessing":true}');
    await applyCanvasSections('token', 'project', { channels: 'Reviewed channels' }, 2);
    expect(fetch.mock.calls[1][1].body).toBe(JSON.stringify({ sections: { channels: 'Reviewed channels' }, version: 2 }));
  });
  it('shows provider-neutral generation errors', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ message: 'Gemini internal gateway detail' }), { status: 502 })));
    await expect(generateCanvas('token', 'project')).rejects.toThrow('We couldn’t complete reliable suggestions');
  });
  it('patches one trimmed section with its expected version', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response('{}')); vi.stubGlobal('fetch', fetch);
    await saveCanvasSection('token', 'project', 'channels', ' Campus events ', 2);
    expect(fetch).toHaveBeenCalledWith('/api/projects/project/business-model', expect.objectContaining({ method: 'PATCH', body: JSON.stringify({ sections: { channels: 'Campus events' }, version: 2 }), headers: expect.objectContaining({ Authorization: 'Bearer token' }) }));
  });
  it('distinguishes stale saves from expired sessions', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(new Response(null, { status: 409 })).mockResolvedValueOnce(new Response(null, { status: 401 })));
    await expect(saveCanvasSection('token', 'project', 'channels', 'Notes', 1)).rejects.toBeInstanceOf(CanvasConflictError);
    await expect(getCanvas('token', 'project')).rejects.toBeInstanceOf(SessionExpiredError);
  });
});
