import { afterEach, describe, expect, it, vi } from 'vitest';
import { deleteFeature, listFeatures, saveFeature } from './mvp';
import { SessionExpiredError } from './projects';
afterEach(() => vi.unstubAllGlobals());
describe('MVP API client', () => {
  it('uses the project-scoped endpoint with bearer authentication and pagination', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response('{}')); vi.stubGlobal('fetch', fetch);
    await listFeatures('token', 'project', 2);
    expect(fetch).toHaveBeenCalledWith('/api/projects/project/features?page=2&pageSize=20', expect.objectContaining({ headers: expect.objectContaining({ Authorization: 'Bearer token' }) }));
  });
  it('patches existing features and accepts empty delete responses', async () => {
    const fetch = vi.fn().mockResolvedValueOnce(new Response('{}')).mockResolvedValueOnce(new Response(null, { status: 204 })); vi.stubGlobal('fetch', fetch);
    await saveFeature('token', 'project', { title: 'Feature', description: null, priority: 'must_have', status: 'done' }, 'feature');
    expect(fetch.mock.calls[0][0]).toBe('/api/projects/project/features/feature');
    expect(fetch.mock.calls[0][1].method).toBe('PATCH');
    await expect(deleteFeature('token', 'project', 'feature')).resolves.toBeUndefined();
  });
  it('handles expired authentication', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 401 })));
    await expect(listFeatures('token', 'project', 1)).rejects.toBeInstanceOf(SessionExpiredError);
  });
});


it('saves an inline status change with a project-scoped partial PATCH',async()=>{
 const {updateFeatureStatus}=await import('./mvp');
 const fetch=vi.fn().mockResolvedValue(new Response('{}'));vi.stubGlobal('fetch',fetch);
 await updateFeatureStatus('token','project','feature','done');
 expect(fetch).toHaveBeenCalledWith('/api/projects/project/features/feature',expect.objectContaining({method:'PATCH',body:JSON.stringify({status:'done'}),headers:expect.objectContaining({Authorization:'Bearer token'})}));
});
