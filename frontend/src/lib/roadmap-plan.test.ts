import { afterEach, describe, expect, it, vi } from 'vitest';
import { generateRoadmapPlan, applyRoadmapPlan, type RoadmapPlan } from './roadmap-plan';
afterEach(() => vi.restoreAllMocks());
describe('Roadmap planning API', () => {
  it('sends consent and versioned selected application', async () => {
    const fetcher = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response('{}'));
    await generateRoadmapPlan('token', 'project');
    expect(fetcher).toHaveBeenLastCalledWith('/api/projects/project/roadmap-plan/suggestions', expect.objectContaining({ body: JSON.stringify({ acknowledgeExternalProcessing: true }) }));
    const plan = { strategy: 'Reviewed order' } as RoadmapPlan; await applyRoadmapPlan('token', 'project', plan, 2, [1]);
    expect(fetcher).toHaveBeenLastCalledWith('/api/projects/project/roadmap-plan/apply', expect.objectContaining({ body: JSON.stringify({ plan, version: 2, selected: [1] }) }));
  });
  it('uses professional errors without exposing provider details', async () => { vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ message: 'Gemini private detail' }), { status: 502 })); await expect(generateRoadmapPlan('token', 'project')).rejects.toThrow('reliable roadmap'); });
  it('sends only the supplied planning constraints with the consented generation request', async () => {
    const fetcher = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    await generateRoadmapPlan('token', 'project', { durationWeeks: 6, startDate: '2027-02-01', teamSize: 2, sprintDurationWeeks: 1, availabilityPercent: 80, planningApproach: 'validation-first' });
    expect(fetcher).toHaveBeenLastCalledWith('/api/projects/project/roadmap-plan/suggestions', expect.objectContaining({ body: JSON.stringify({ acknowledgeExternalProcessing: true, durationWeeks: 6, startDate: '2027-02-01', teamSize: 2, sprintDurationWeeks: 1, availabilityPercent: 80, planningApproach: 'validation-first' }) }));
  });
});
