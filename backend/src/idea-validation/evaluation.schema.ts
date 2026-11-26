export const DIMENSIONS = ['problemClarity', 'targetCustomerClarity', 'innovation', 'marketPotential', 'competitiveAdvantage'] as const;
export type Dimension = typeof DIMENSIONS[number];
export interface DimensionScore { score: number; reasoning: string; }
export interface Evaluation {
  summary: string;
  scores: Record<Dimension, DimensionScore>;
  strengths: string[];
  weaknesses: string[];
  opportunities: string[];
  threats: string[];
  risks: string[];
  recommendations: string[];
  assumptions: string[];
}
export const PROMPT_VERSION = 'idea-validation-v2';
export const SCHEMA_VERSION = '2';
const lists = ['strengths', 'weaknesses', 'opportunities', 'threats', 'risks', 'recommendations', 'assumptions'] as const;
const dimensionSchema = { type: 'object', additionalProperties: false,
  properties: { score: { type: 'integer', minimum: 0, maximum: 20 }, reasoning: { type: 'string', minLength: 1, maxLength: 1000 } },
  required: ['score', 'reasoning'] };
export const EVALUATION_SCHEMA = {
  type: 'object', additionalProperties: false,
  properties: {
    summary: { type: 'string', minLength: 1, maxLength: 1500 },
    scores: { type: 'object', additionalProperties: false,
      properties: Object.fromEntries(DIMENSIONS.map(key => [key, dimensionSchema])), required: [...DIMENSIONS] },
    ...Object.fromEntries(lists.map(key => [key, { type: 'array', minItems: key === 'assumptions' ? 0 : 1, maxItems: 8,
      items: { type: 'string', minLength: 1, maxLength: 600 } }])),
  }, required: ['summary', 'scores', ...lists],
};

function object(value: unknown, keys: readonly string[]): asserts value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).length !== keys.length ||
    !keys.every(key => Object.hasOwn(value, key))) throw new Error('Invalid evaluation object.');
}
function text(value: unknown, limit: number): string {
  if (typeof value !== 'string' || !value.trim() || value.length > limit) throw new Error('Invalid evaluation text.');
  return value.trim();
}
export function validateEvaluation(value: unknown): Evaluation {
  object(value, ['summary', 'scores', ...lists]);
  object(value.scores, DIMENSIONS);
  const scores = {} as Record<Dimension, DimensionScore>;
  for (const dimension of DIMENSIONS) {
    const entry = value.scores[dimension];
    object(entry, ['score', 'reasoning']);
    if (!Number.isInteger(entry.score) || (entry.score as number) < 0 || (entry.score as number) > 20) throw new Error('Invalid evaluation score.');
    scores[dimension] = { score: entry.score as number, reasoning: text(entry.reasoning, 1000) };
  }
  const result = { summary: text(value.summary, 1500), scores } as Evaluation;
  for (const key of lists) {
    const entries = value[key];
    if (!Array.isArray(entries) || entries.length > 8 || (key !== 'assumptions' && !entries.length)) throw new Error('Invalid evaluation list.');
    result[key] = entries.map(entry => text(entry, 600));
  }
  return result;
}
export function overallScore(result: Evaluation): number {
  return DIMENSIONS.reduce((total, dimension) => total + result.scores[dimension].score, 0);
}
