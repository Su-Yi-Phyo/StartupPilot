import { HttpAiProvider } from '../src/ai/http-ai.provider';
import { CanvasGenerationClient } from '../src/business-model/canvas-generation.client';
import { ConfigService } from '@nestjs/config';
import { EvaluationClient } from '../src/idea-validation/evaluation.client';
import { evaluationFixture } from './evaluation.fixture';
import { canvasKeys } from '../src/business-model/canvas.dto';

describe('Shared AI transport and feature clients', () => {
  const brief = { title: 'Campus meals', ideaDescription: 'Affordable campus meals.' };
  const client = () => new EvaluationClient(new HttpAiProvider(new ConfigService({ GEMINI_API_KEY: 'test-only-key', GEMINI_MODEL: 'gemini-3.5-flash-lite' }))); 
  afterEach(() => { jest.restoreAllMocks(); jest.useRealTimers(); });
  const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status });
  const success = () => json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(evaluationFixture()) }] } }] });
  const gateway = () => new EvaluationClient(new HttpAiProvider(new ConfigService({ AI_PROVIDER: 'gateway', AI_GATEWAY_API_KEY: 'gateway-test-key', AI_GATEWAY_MODEL: 'gemini-3.8-flash' }))); 
  it('generates canvas sections with a separate tool schema and no revenue recommendations', async () => {
    const sections = Object.fromEntries(canvasKeys.map(key => [key, `Notes for ${key}`]));
    const mock = jest.spyOn(global, 'fetch').mockResolvedValue(json({ stop_reason: 'tool_use', content: [{ type: 'tool_use', name: 'submit_canvas', input: sections }] }));
    await expect(new CanvasGenerationClient(new HttpAiProvider(new ConfigService({ AI_PROVIDER: 'gateway', AI_GATEWAY_API_KEY: 'gateway-test-key', AI_GATEWAY_MODEL: 'gemini-3.8-flash' }))).generateCanvas({ brief })).resolves.toMatchObject({ result: sections });
    const body = JSON.parse(mock.mock.calls[0][1]!.body as string);
    expect(body.tool_choice.name).toBe('submit_canvas');
    expect(body.tools[0].input_schema.required).toEqual([...canvasKeys]);
    expect(body.tools[0].input_schema.properties.scores).toBeUndefined();
    expect(body.system).toContain('Do not return scores, star ratings, recommended revenue model cards');
  });
  it('regenerates malformed evaluation arguments once without changing the brief or exposing output', async () => {
    const invalid = json({ stop_reason: 'tool_use', content: [{ type: 'tool_use', name: 'submit_evaluation', input: { summary: 'invalid shape' } }] });
    const valid = json({ stop_reason: 'tool_use', content: [{ type: 'tool_use', name: 'submit_evaluation', input: evaluationFixture() }] });
    const mock = jest.spyOn(global, 'fetch').mockResolvedValueOnce(invalid).mockResolvedValueOnce(valid);
    await expect(gateway().evaluate(brief)).resolves.toMatchObject({ result: evaluationFixture() });
    expect(mock).toHaveBeenCalledTimes(2);
    const first = JSON.parse(mock.mock.calls[0][1]!.body as string);
    const second = JSON.parse(mock.mock.calls[1][1]!.body as string);
    expect(second.messages).toEqual(first.messages);
    expect(second.system).toContain('previous response failed');
    expect(second.system).not.toContain('invalid shape');
  });
  it('does not save or accept repeatedly invalid output', async () => {
    const mock = jest.spyOn(global, 'fetch').mockImplementation(async () => json({ stop_reason: 'tool_use', content: [{ type: 'tool_use', name: 'submit_evaluation', input: {} }] }));
    await expect(gateway().evaluate(brief)).rejects.toMatchObject({ status: 502 });
    expect(mock).toHaveBeenCalledTimes(2);
  });
  it('uses gateway tool schema and independently validates the returned arguments', async () => {
    const mock = jest.spyOn(global, 'fetch').mockResolvedValue(json({ stop_reason: 'tool_use', content: [{ type: 'tool_use', name: 'submit_evaluation', input: evaluationFixture() }] }));
    await expect(gateway().evaluate(brief)).resolves.toEqual({ model: 'gemini-3.8-flash', result: evaluationFixture() });
    const [url, options] = mock.mock.calls[0];
    expect(url).toBe('https://1gw.gwai.cloud/v1/messages');
    expect(options!.headers).toMatchObject({ Authorization: 'Bearer gateway-test-key' });
    const body = JSON.parse(options!.body as string);
    expect(body.tool_choice).toEqual({ type: 'tool', name: 'submit_evaluation' });
    expect(body.tools[0].input_schema.properties.scores.required).toHaveLength(5);
    expect(body.messages[0].content).toBe(JSON.stringify(brief));
  });
  it.each([
    { stop_reason: 'end_turn', content: [{ type: 'text', text: '{}' }] },
    { stop_reason: 'max_tokens', content: [] },
    { stop_reason: 'tool_use', content: [{ type: 'tool_use', name: 'submit_evaluation', input: { summary: 'invalid' } }] },
  ])('rejects incomplete or invalid gateway results', async value => {
    jest.spyOn(global, 'fetch').mockImplementation(async () => json(value));
    await expect(gateway().evaluate(brief)).rejects.toMatchObject({ status: 502 });
  });

  it('sends the saved brief, a schema, and server-side header credentials', async () => {
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(success());
    await expect(client().evaluate(brief)).resolves.toEqual({ model: 'gemini-3.5-flash-lite', result: evaluationFixture() });
    const [url, request] = fetchMock.mock.calls[0];
    expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent');
    expect(url).not.toContain('test-only-key');
    expect(request!.headers).toMatchObject({ 'x-goog-api-key': 'test-only-key' });
    const body = JSON.parse(request!.body as string);
    expect(JSON.parse(body.contents[0].parts[0].text)).toEqual(brief);
    expect(body.generationConfig.responseMimeType).toBe('application/json');
    expect(body.generationConfig.responseJsonSchema.properties.scores.required).toHaveLength(5);
    expect(body.generationConfig.maxOutputTokens).toBe(8192);
    expect(body.tools).toBeUndefined();
  });
  it('does not send a request when unconfigured', async () => {
    const fetchMock = jest.spyOn(global, 'fetch');
    await expect(new EvaluationClient(new HttpAiProvider(new ConfigService({ GEMINI_API_KEY: '' }))).evaluate(brief)).rejects.toMatchObject({ status: 503 });
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it.each([[429, 429], [403, 503], [500, 503], [404, 503]])('maps provider HTTP %i to %i without retries or leaking errors', async (providerStatus, expected) => {
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(json({ secret: 'provider detail' }, providerStatus));
    const error = await client().evaluate(brief).catch(error => error);
    expect(error.status).toBe(expected);
    expect(JSON.stringify(error.getResponse())).not.toContain('provider detail');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it.each([
    [503, 'provider is temporarily unavailable'],
    [404, 'server model configuration'],
    [401, 'project permissions'],
    [403, 'project permissions'],
  ])('explains provider HTTP %i without confusing availability and credentials', async (status, message) => {
    jest.spyOn(global, 'fetch').mockResolvedValue(json({ error: 'private provider detail' }, status as number));
    const error = await client().evaluate(brief).catch(error => error);
    expect(error.status).toBe(503);
    expect(error.message).toContain(message);
    expect(error.message).not.toContain('private provider detail');
  });
  it.each([{}, null, { promptFeedback: { blockReason: 'SAFETY' } },
    { candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [{ text: '{}' }] } }] },
    { candidates: [{ finishReason: 'STOP', content: { parts: [{ text: 'not JSON' }] } }] },
    { candidates: [{ finishReason: 'STOP', content: { parts: [null] } }] },
    { candidates: [{ finishReason: 'STOP', content: { parts: [{ text: '{}' }] } }] }])('rejects unusable provider responses', async body => {
    jest.spyOn(global, 'fetch').mockImplementation(async () => json(body));
    await expect(client().evaluate(brief)).rejects.toMatchObject({ status: 502 });
  });
  it('rejects oversized provider responses', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(new Response('x'.repeat(131073)));
    await expect(client().evaluate(brief)).rejects.toMatchObject({ status: 502 });
  });
  it('times out after 45 seconds and cancels the outbound request', async () => {
    jest.useFakeTimers();
    jest.spyOn(global, 'fetch').mockImplementation((_url, options) => new Promise((_resolve, reject) => {
      options!.signal!.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
    }));
    const attempt = expect(client().evaluate(brief)).rejects.toMatchObject({ status: 504 });
    await jest.advanceTimersByTimeAsync(45000);
    await attempt;
    expect(jest.getTimerCount()).toBe(0);
  });
  it('handles network failure without exposing credentials', async () => {
    jest.spyOn(global, 'fetch').mockRejectedValue(new TypeError('network test-only-key'));
    const error = await client().evaluate(brief).catch(error => error);
    expect(error.status).toBe(503);
    expect(JSON.stringify(error.getResponse())).not.toContain('test-only-key');
  });
});
