export interface MvpPlan {
  goal: string;
  journey: string[];
  features: { title: string; description: string; priority: 'must_have' | 'should_have' | 'could_have'; rationale: string; acceptance: string }[];
  excluded: string[];
  successCriteria: string[];
}
const text = (max: number) => ({ type: 'string', minLength: 1, maxLength: max });
const list = (min: number, max: number, items: unknown) => ({ type: 'array', minItems: min, maxItems: max, items });
export const MVP_PLAN_SCHEMA = { type: 'object', additionalProperties: false, required: ['goal', 'journey', 'features', 'excluded', 'successCriteria'], properties: {
  goal: text(1000), journey: list(2, 8, text(300)), excluded: list(1, 6, text(500)), successCriteria: list(1, 6, text(500)),
  features: list(1, 8, { type: 'object', additionalProperties: false, required: ['title', 'description', 'priority', 'rationale', 'acceptance'], properties: { title: text(150), description: text(1000), priority: { type: 'string', enum: ['must_have', 'should_have', 'could_have'] }, rationale: text(300), acceptance: text(300) } }),
} };
function obj(v: unknown, keys: string[]): Record<string, unknown> { if (!v || typeof v !== 'object' || Array.isArray(v) || Object.keys(v).length !== keys.length || !keys.every(k => Object.hasOwn(v, k))) throw new Error('Invalid MVP plan'); return v as Record<string, unknown>; }
function str(v: unknown, max: number): string { if (typeof v !== 'string' || !v.trim() || v.length > max) throw new Error('Invalid MVP text'); return v.trim(); }
function arr<T>(v: unknown, min: number, max: number, parse: (v: unknown) => T): T[] { if (!Array.isArray(v) || v.length < min || v.length > max) throw new Error('Invalid MVP list'); return v.map(parse); }
export function validateMvpPlan(v: unknown): MvpPlan {
  const p = obj(v, ['goal', 'journey', 'features', 'excluded', 'successCriteria']);
  const features = arr<MvpPlan['features'][number]>(p.features, 1, 8, value => { const f = obj(value, ['title', 'description', 'priority', 'rationale', 'acceptance']); const priority = f.priority; if (priority !== 'must_have' && priority !== 'should_have' && priority !== 'could_have') throw new Error('Invalid MVP priority'); return { title: str(f.title, 150), description: str(f.description, 1000), priority, rationale: str(f.rationale, 300), acceptance: str(f.acceptance, 300) }; });
  if (new Set(features.map(f => f.title.toLowerCase())).size !== features.length) throw new Error('Duplicate MVP titles');
  return { goal: str(p.goal, 1000), journey: arr(p.journey, 2, 8, v => str(v, 300)), features, excluded: arr(p.excluded, 1, 6, v => str(v, 500)), successCriteria: arr(p.successCriteria, 1, 6, v => str(v, 500)) };
}
