import { ConfigService } from '@nestjs/config';
import { HttpAiProvider } from '../src/ai/http-ai.provider';

describe('Provider-independent structured generation', () => {
  afterEach(() => jest.restoreAllMocks());
  it('supports a new feature schema and retries validation failures without matching error messages', async () => {
    const provider = new HttpAiProvider(new ConfigService({ AI_PROVIDER: 'gateway', AI_GATEWAY_API_KEY: 'test-key' }));
    const response = (input: unknown) => new Response(JSON.stringify({ stop_reason: 'tool_use', content: [{ type: 'tool_use', name: 'submit_plan', input }] }));
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValueOnce(response({ invalid: true })).mockResolvedValueOnce(response({ title: 'A plan' }));
    const validate = (value: unknown): { title: string } => {
      if (!value || typeof value !== 'object' || !('title' in value) || typeof value.title !== 'string') throw new Error('Feature-specific validation failure');
      return { title: value.title };
    };
    const schema = { type: 'object', properties: { title: { type: 'string' } }, required: ['title'] };
    await expect(provider.generate({ input: { idea: 'Test' }, instruction: 'Generate a plan', schema, tool: 'submit_plan', validate })).resolves.toMatchObject({ result: { title: 'A plan' } });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const body = JSON.parse(fetchMock.mock.calls[1][1]!.body as string);
    expect(body.tools[0].input_schema).toEqual(schema);
    expect(body.system).not.toContain('Feature-specific validation failure');
  });
});
