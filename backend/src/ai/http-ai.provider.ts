import { BadGatewayException, GatewayTimeoutException, HttpException, HttpStatus, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AiProvider, AiRequest, AiResult, InvalidAiOutputError } from './ai-provider';

@Injectable()
export class HttpAiProvider extends AiProvider {
  constructor(private readonly config: ConfigService) { super(); }

  private settings() {
    const gateway = this.config.get<string>('AI_PROVIDER') === 'gateway';
    const key = this.config.get<string>(gateway ? 'AI_GATEWAY_API_KEY' : 'GEMINI_API_KEY')?.trim();
    const model = this.config.get<string>(gateway ? 'AI_GATEWAY_MODEL' : 'GEMINI_MODEL')?.trim() || (gateway ? 'gemini-3.8-flash' : 'gemini-3.5-flash-lite');
    if (!key || model.length > 100 || !/^gemini-[a-z0-9.-]+$/.test(model)) throw new ServiceUnavailableException('AI service is not configured.');
    return { key, model, gateway };
  }

  ensureConfigured() { this.settings(); }

  async generate<T>({ input, instruction: system, schema, tool, validate }: AiRequest<T>): Promise<AiResult<T>> {
    const validateOutput = (value: unknown): T => {
      try { return validate(value); }
      catch { throw new InvalidAiOutputError('AI output failed schema validation.'); }
    };
    const { key, model, gateway } = this.settings();
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 45000);
    try {
      // A schema hint from a gateway is not a guarantee. Allow one fresh generation
      // for invalid output, within the same deadline; never retry transport errors.
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const instruction = system + (attempt ? '\nThe previous response failed application validation. Submit exactly the requested schema: all required fields, no extra fields, correct types, and text within the stated character limits. Use concise wording.' : '');
          const response = await fetch(gateway ? 'https://1gw.gwai.cloud/v1/messages' : `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
            method: 'POST', headers: gateway ? { 'Content-Type': 'application/json', Authorization: `Bearer ${key}`, 'anthropic-version': '2023-06-01' } : { 'Content-Type': 'application/json', 'x-goog-api-key': key }, signal: abort.signal,
            redirect: 'error',
            body: JSON.stringify(gateway ? { model, max_tokens: 8192, system: instruction,
              messages: [{ role: 'user', content: JSON.stringify(input) }],
              tools: [{ name: tool, description: 'Submit the requested structured result.', input_schema: schema }],
              tool_choice: { type: 'tool', name: tool },
            } : { systemInstruction: { parts: [{ text: instruction }] },
              contents: [{ role: 'user', parts: [{ text: JSON.stringify(input) }] }],
              generationConfig: { responseMimeType: 'application/json', responseJsonSchema: schema, maxOutputTokens: 8192, candidateCount: 1 } }),
          });
          if (!response.ok) {
            await response.body?.cancel();
            if (response.status === 429) throw new HttpException('AI request limit reached. Please try again later.', HttpStatus.TOO_MANY_REQUESTS);
            if (response.status === 503) throw new ServiceUnavailableException('The AI provider is temporarily unavailable. Please try again later.');
            if (response.status === 404) throw new ServiceUnavailableException('The configured AI model is unavailable. Check the server model configuration.');
            if (response.status === 401 || response.status === 403) throw new ServiceUnavailableException('AI access was rejected. Check server credentials and project permissions.');
            throw new ServiceUnavailableException('The AI service is unavailable. Please try again later.');
          }
          // Bound the complete provider response before parsing it or retaining its contents.
          if (!response.body) throw new BadGatewayException('The AI service returned no usable result.');
          const reader = response.body.getReader();
          const chunks: Uint8Array[] = [];
          let size = 0;
          try {
            while (true) {
              const chunk = await reader.read();
              if (chunk.done) break;
              size += chunk.value.byteLength;
              if (size > 131072) {
                await reader.cancel();
                throw new BadGatewayException('The AI response exceeded the allowed size.');
              }
              chunks.push(chunk.value);
            }
          } finally { reader.releaseLock(); }
          const data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
          if (!data || typeof data !== 'object') throw new BadGatewayException('The AI service returned no usable result.');
          if (gateway) {
            const calls = Array.isArray(data.content) ? data.content.filter((part: { type?: string; name?: string } | null) => part?.type === 'tool_use' && part.name === tool) : [];
            if (data.stop_reason !== 'tool_use' || calls.length !== 1) throw new BadGatewayException('The AI service did not complete a structured result.');
            return { model, result: validateOutput(calls[0].input) };
          }
          const candidate = data.candidates?.[0];
          if (data.promptFeedback?.blockReason || candidate?.finishReason !== 'STOP' || !Array.isArray(candidate.content?.parts)) {
            throw new BadGatewayException('The AI service could not complete the request.');
          }
          const output = candidate.content.parts.filter((part: { thought?: boolean; text?: unknown } | null) => part && !part.thought && typeof part.text === 'string')
            .map((part: { text: string }) => part.text).join('');
          return { model, result: validateOutput(JSON.parse(output)) };
        } catch (error) {
          const invalid = error instanceof SyntaxError || error instanceof InvalidAiOutputError;
          if (attempt === 0 && invalid && !abort.signal.aborted) continue;
          throw error;
        }
      }
      throw new BadGatewayException('The AI result could not be validated. Please try again.');
    } catch (error) {
      if (abort.signal.aborted) throw new GatewayTimeoutException('The AI request exceeded the 45-second time limit.');
      if (error instanceof HttpException) throw error;
      if (error instanceof SyntaxError || error instanceof InvalidAiOutputError) {
        throw new BadGatewayException('The AI result could not be validated. Please try again.');
      }
      throw new ServiceUnavailableException('Unable to connect to the AI service. Please try again later.');
    } finally { clearTimeout(timer); }
  }
}
