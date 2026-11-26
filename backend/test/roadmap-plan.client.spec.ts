import { ConfigService } from '@nestjs/config';
import { HttpAiProvider } from '../src/ai/http-ai.provider';
import { RoadmapPlanClient } from '../src/roadmap/roadmap-plan.client';
import { roadmapPlanFixture } from './roadmap-plan.fixture';
afterEach(() => jest.restoreAllMocks());
it('uses shared structured generation and the roadmap schema', async () => {
  const fetcher = jest.spyOn(global, 'fetch').mockResolvedValue(new Response(JSON.stringify({ stop_reason: 'tool_use', content: [{ type: 'tool_use', name: 'submit_roadmap_plan', input: roadmapPlanFixture() }] })));
  const client = new RoadmapPlanClient(new HttpAiProvider(new ConfigService({ AI_PROVIDER: 'gateway', AI_GATEWAY_API_KEY: 'test-key' })));
  await expect(client.generate({ constraints: { durationWeeks: 8, startDate: '2027-02-01', teamSize: 3, sprintDurationWeeks: 2, availabilityPercent: 80, planningApproach: 'validation-first' }, availableFeatures: [] })).resolves.toMatchObject({ result: roadmapPlanFixture() });
  const body = JSON.parse(fetcher.mock.calls[0][1]!.body as string); expect(body.tool_choice.name).toBe('submit_roadmap_plan'); expect(body.system).toContain('If no start date is supplied, leave every targetDate null'); expect(body.messages[0].content).toContain('validation-first');
});
