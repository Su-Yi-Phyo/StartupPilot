import { ConfigService } from '@nestjs/config';
import { HttpAiProvider } from '../src/ai/http-ai.provider';
import { MvpPlanClient } from '../src/mvp/mvp-plan.client';
import { mvpPlanFixture } from './mvp-plan.fixture';
afterEach(() => jest.restoreAllMocks());
it('uses shared structured generation and retries malformed MVP output', async () => {
  const response = (input: unknown) => new Response(JSON.stringify({ stop_reason: 'tool_use', content: [{ type: 'tool_use', name: 'submit_mvp_plan', input }] }));
  const fetcher = jest.spyOn(global, 'fetch').mockResolvedValueOnce(response({ goal: 'Incomplete' })).mockResolvedValueOnce(response(mvpPlanFixture()));
  const client = new MvpPlanClient(new HttpAiProvider(new ConfigService({ AI_PROVIDER: 'gateway', AI_GATEWAY_API_KEY: 'test-key' })));
  await expect(client.generate({ brief: { title: 'Campus meals' } })).resolves.toMatchObject({ result: mvpPlanFixture() });
  expect(fetcher).toHaveBeenCalledTimes(2);
  const body = JSON.parse(fetcher.mock.calls[0][1]!.body as string);
  expect(body.tool_choice.name).toBe('submit_mvp_plan'); expect(body.system).toContain('Respect explicit exclusions');
});
