export interface AiRequest<T> {
  input: unknown;
  instruction: string;
  schema: unknown;
  tool: string;
  validate: (value: unknown) => T;
}
export interface AiResult<T> { model: string; result: T }
/** Injection token and provider-independent contract for structured generation. */
export abstract class AiProvider {
  abstract ensureConfigured(): void;
  abstract generate<T>(request: AiRequest<T>): Promise<AiResult<T>>;
}
export class InvalidAiOutputError extends Error {}
