export interface RoadmapPlan { strategy: string; milestones: { title: string; description: string; featureIds: string[]; targetDate: string | null }[]; risks: string[] }
const text = (max: number) => ({ type: 'string', minLength: 1, maxLength: max });
export const ROADMAP_PLAN_SCHEMA = { type: 'object', additionalProperties: false, required: ['strategy', 'milestones', 'risks'], properties: { strategy: text(1000), milestones: { type: 'array', minItems: 1, maxItems: 6, items: { type: 'object', additionalProperties: false, required: ['title', 'description', 'featureIds', 'targetDate'], properties: { title: text(150), description: text(1500), featureIds: { type: 'array', minItems: 1, maxItems: 100, uniqueItems: true, items: { type: 'string', format: 'uuid' } }, targetDate: { type: ['string', 'null'], format: 'date' } } } }, risks: { type: 'array', minItems: 1, maxItems: 6, items: text(500) } } };
function obj(v: unknown, keys: string[]): Record<string, unknown> { if (!v || typeof v !== 'object' || Array.isArray(v) || Object.keys(v).length !== keys.length || !keys.every(k => Object.hasOwn(v, k))) throw new Error('Invalid roadmap object'); return v as Record<string, unknown>; }
function str(v: unknown, max: number): string { if (typeof v !== 'string' || !v.trim() || v.length > max) throw new Error('Invalid roadmap text'); return v.trim(); }
function prose(v: unknown, max: number): string { const value = str(v, max); if (/\b[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\b/i.test(value)) throw new Error('Roadmap prose must not contain database identifiers'); return value; }
function arr<T>(v: unknown, min: number, max: number, parse: (v: unknown) => T): T[] { if (!Array.isArray(v) || v.length < min || v.length > max) throw new Error('Invalid roadmap list'); return v.map(parse); }
export function validateRoadmapPlan(value: unknown): RoadmapPlan {
  const p = obj(value, ['strategy', 'milestones', 'risks']);
  const milestones = arr(p.milestones, 1, 6, v => { const m = obj(v, ['title', 'description', 'featureIds', 'targetDate']);
    const featureIds = arr(m.featureIds, 1, 100, v => { const id = str(v, 36); if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) throw new Error('Invalid feature ID'); return id; });
    if (new Set(featureIds).size !== featureIds.length) throw new Error('Duplicate feature ID');
    const targetDate = m.targetDate === null ? null : str(m.targetDate, 10);
    if (targetDate && (!/^\d{4}-\d{2}-\d{2}$/.test(targetDate) || !Number.isFinite(Date.parse(targetDate)) || new Date(targetDate).toISOString().slice(0, 10) !== targetDate)) throw new Error('Invalid target date');
    return { title: prose(m.title, 150), description: prose(m.description, 1500), featureIds, targetDate };
  });
  if (new Set(milestones.map(m => m.title.toLowerCase())).size !== milestones.length) throw new Error('Duplicate milestone title');
  const allIds = milestones.flatMap(m => m.featureIds); if (new Set(allIds).size !== allIds.length) throw new Error('Feature assigned twice');
  const dates = milestones.map(m => m.targetDate).filter((d): d is string => !!d); if (dates.some((d, i) => i > 0 && d < dates[i - 1])) throw new Error('Dates must follow milestone order');
  return { strategy: prose(p.strategy, 1000), milestones, risks: arr(p.risks, 1, 6, v => prose(v, 500)) };
}
