import { afterEach, describe, expect, it, vi } from 'vitest';
import { allMilestones, deleteMilestone, listMilestones, saveMilestone, type Milestone } from './roadmap';
import { SessionExpiredError } from './projects';
afterEach(() => vi.unstubAllGlobals());
describe('Roadmap API client', () => {
  it('uses project-scoped routes with authentication and pagination', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response('{}')); vi.stubGlobal('fetch', fetch);
    await listMilestones('token', 'project', 2);
    expect(fetch).toHaveBeenCalledWith('/api/projects/project/milestones?page=2&pageSize=20', expect.objectContaining({ headers: expect.objectContaining({ Authorization: 'Bearer token' }) }));
  });
  it('patches milestones and accepts 204 deletions', async () => {
    const fetch = vi.fn().mockResolvedValueOnce(new Response('{}')).mockResolvedValueOnce(new Response(null, { status: 204 })); vi.stubGlobal('fetch', fetch);
    await saveMilestone('token', 'project', { title: 'Prototype', description: null, targetDate: null, status: 'todo', featureIds: [] }, 'milestone');
    expect(fetch.mock.calls[0][1].method).toBe('PATCH');
    await expect(deleteMilestone('token', 'project', 'milestone')).resolves.toBeUndefined();
  });
  it('handles expired sessions', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 401 })));
    await expect(listMilestones('token', 'project', 1)).rejects.toBeInstanceOf(SessionExpiredError);
  });
});

it('loads every saved milestone page and rejects inconsistent pagination', async () => {
  const load = vi.fn().mockResolvedValueOnce({items: [{id:'one'} as Milestone], total:2, page:1, pageSize:1}).mockResolvedValueOnce({items:[{id:'two'} as Milestone], total:2, page:2, pageSize:1});
  expect((await allMilestones('token','project',undefined,load)).map(m=>m.id)).toEqual(['one','two']);
  load.mockResolvedValue({items:[{id:'one'} as Milestone],total:2,page:1,pageSize:1});
  await expect(allMilestones('token','project',undefined,load)).rejects.toThrow('changed while loading');
});
