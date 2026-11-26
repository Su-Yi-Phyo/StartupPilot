import { afterEach, describe, expect, it, vi } from 'vitest';
import { generateMvpPlan, applyMvpPlan, type MvpPlan } from './mvp-plan';
afterEach(() => vi.restoreAllMocks());
describe('MVP plan API', () => {
  it('sends explicit consent and versioned selected application', async () => {
    const fetcher = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response('{}'));
    await generateMvpPlan('token', 'project');
    expect(fetcher).toHaveBeenLastCalledWith('/api/projects/project/mvp-plan/suggestions', expect.objectContaining({ body: JSON.stringify({ acknowledgeExternalProcessing: true }), headers: expect.objectContaining({ Authorization: 'Bearer token' }) }));
    const plan = { goal: 'Reviewed' } as MvpPlan; await applyMvpPlan('token', 'project', plan, 3, [1]);
    expect(fetcher).toHaveBeenLastCalledWith('/api/projects/project/mvp-plan/apply', expect.objectContaining({ body: JSON.stringify({ plan, version: 3, selected: [1] }) }));
  });
  it('does not expose raw provider failures', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ message: 'Gemini private detail' }), { status: 502 }));
    await expect(generateMvpPlan('token', 'project')).rejects.toThrow('reliable plan');
  });
});
