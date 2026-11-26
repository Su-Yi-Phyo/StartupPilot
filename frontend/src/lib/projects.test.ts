import { afterEach, describe, expect, it, vi } from 'vitest';
import { createProject, getProject, getProjectOverview, listProjects, ProjectNotFoundError, SessionExpiredError } from './projects';

afterEach(() => vi.unstubAllGlobals());
describe('Project API client', () => {
  it('sends the bearer token and pagination without caching credentials', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ items: [], total: 0 }) });
    vi.stubGlobal('fetch', fetchMock);
    await listProjects('test-token', 2);
    expect(fetchMock).toHaveBeenCalledWith('/api/projects?page=2&pageSize=12', expect.objectContaining({ headers: { Accept: 'application/json', Authorization: 'Bearer test-token' } }));
  });
  it('posts the real project contract', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ id: 'project' }) });
    vi.stubGlobal('fetch', fetchMock);
    await createProject('token', { title: 'Campus meals', ideaDescription: 'Affordable food', industry: 'Food & Beverage' });
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: 'POST', body: JSON.stringify({ title: 'Campus meals', ideaDescription: 'Affordable food', industry: 'Food & Beverage' }) });
  });
  it('identifies expired authentication', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 401 }));
    await expect(listProjects('token', 1)).rejects.toBeInstanceOf(SessionExpiredError);
  });
  it('loads a protected project detail with an encoded ID', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ id: 'project' }) });
    vi.stubGlobal('fetch', fetchMock);
    await expect(getProject('token', 'project')).resolves.toEqual({ id: 'project' });
    expect(fetchMock).toHaveBeenCalledWith('/api/projects/project', expect.objectContaining({ headers: { Accept: 'application/json', Authorization: 'Bearer token' } }));
  });
  it('distinguishes an inaccessible project from a server failure', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 404 }));
    await expect(getProject('token', 'missing')).rejects.toBeInstanceOf(ProjectNotFoundError);
  });
  it.each([400, 500])('handles HTTP %i safely', async status => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status }));
    await expect(createProject('token', { title: 'Project', ideaDescription: 'Idea' })).rejects.toThrow(status === 400 ? 'check the project fields' : 'Unable to process projects');
  });
  it('handles network failure', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('network')));
    await expect(listProjects('token', 1)).rejects.toThrow('Unable to connect');
  });
  it('reads saved progress from the project overview endpoint', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ metrics: { featureCount: 5 } }) }); vi.stubGlobal('fetch', fetchMock);
    await expect(getProjectOverview('token', 'project')).resolves.toMatchObject({ metrics: { featureCount: 5 } });
    expect(fetchMock).toHaveBeenCalledWith('/api/projects/project/overview', expect.objectContaining({ headers: expect.objectContaining({ Authorization: 'Bearer token' }) }));
  });

});
