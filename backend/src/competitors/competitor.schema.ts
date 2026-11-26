export interface CompetitorAnalysis {
  competitors: { name: string; category: string; strengths: string[]; weaknesses: string[] }[];
  comparison: { feature: string; idea: string; alternatives: string[] }[];
  differentiation: string[];
  assumptions: string[];
}
const text = (max: number) => ({ type: 'string', minLength: 1, maxLength: max });
const strings = (maxItems: number) => ({ type: 'array', minItems: 1, maxItems, items: text(500) });
export const COMPETITOR_SCHEMA = { type: 'object', additionalProperties: false, required: ['competitors', 'comparison', 'differentiation', 'assumptions'], properties: {
  competitors: { type: 'array', minItems: 3, maxItems: 3, items: { type: 'object', additionalProperties: false, required: ['name', 'category', 'strengths', 'weaknesses'], properties: { name: text(100), category: text(100), strengths: strings(4), weaknesses: strings(4) } } },
  comparison: { type: 'array', minItems: 3, maxItems: 6, items: { type: 'object', additionalProperties: false, required: ['feature', 'idea', 'alternatives'], properties: { feature: text(100), idea: text(500), alternatives: { type: 'array', minItems: 3, maxItems: 3, items: text(500) } } } },
  differentiation: strings(6), assumptions: strings(6),
} };
function object(value: unknown, keys: string[]): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).length !== keys.length || !keys.every(k => Object.hasOwn(value, k))) throw new Error('Invalid competitor analysis object');
  return value as Record<string, unknown>;
}
function string(value: unknown, max = 500): string {
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw new Error('Invalid competitor analysis text');
  return value.trim();
}
function array<T>(value: unknown, min: number, max: number, parse: (v: unknown) => T): T[] {
  if (!Array.isArray(value) || value.length < min || value.length > max) throw new Error('Invalid competitor analysis list');
  return value.map(parse);
}
export function validateCompetitorAnalysis(value: unknown): CompetitorAnalysis {
  const root = object(value, ['competitors', 'comparison', 'differentiation', 'assumptions']);
  const competitors = array(root.competitors, 3, 3, v => { const c = object(v, ['name', 'category', 'strengths', 'weaknesses']); return { name: string(c.name, 100), category: string(c.category, 100), strengths: array(c.strengths, 1, 4, x => string(x)), weaknesses: array(c.weaknesses, 1, 4, x => string(x)) }; });
  if (new Set(competitors.map(c => c.name.toLowerCase())).size !== 3) throw new Error('Duplicate competitor categories');
  const comparison = array(root.comparison, 3, 6, v => { const c = object(v, ['feature', 'idea', 'alternatives']); return { feature: string(c.feature, 100), idea: string(c.idea), alternatives: array(c.alternatives, 3, 3, x => string(x)) }; });
  return { competitors, comparison, differentiation: array(root.differentiation, 1, 6, x => string(x)), assumptions: array(root.assumptions, 1, 6, x => string(x)) };
}
