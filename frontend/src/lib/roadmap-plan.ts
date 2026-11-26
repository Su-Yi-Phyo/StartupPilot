import type { EvidenceContext } from './planning-evidence';
import { SessionExpiredError, ProjectNotFoundError } from './projects';
export interface RoadmapPlan { strategy: string; milestones: { title: string; description: string; featureIds: string[]; targetDate: string | null }[]; risks: string[] }
export interface RoadmapConstraints { durationWeeks?: number; startDate?: string; teamSize?: number; sprintDurationWeeks?: number; availabilityPercent?: number; planningApproach?: 'balanced' | 'feature-first' | 'validation-first' }
export interface RoadmapFeature { id: string; title: string; status: string }
export interface SavedRoadmap { projectId: string; plan: RoadmapPlan | null; version: number; updatedAt: string | null; features?: RoadmapFeature[] }
export class RoadmapPlanError extends Error { constructor(message: string, public retryAfterSeconds = 0) { super(message); } }
async function request<T>(token: string, id: string, path = '', init?: RequestInit): Promise<T> {
  let r: Response;
  try { r = await fetch(`/api/projects/${encodeURIComponent(id)}/roadmap-plan${path}`, { ...init, headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', ...(init?.body ? { 'Content-Type': 'application/json' } : {}) } }); }
  catch { throw new RoadmapPlanError('Connection interrupted. Reload the saved plan and milestones before retrying; your request may have completed.'); }
  if (r.status === 401) throw new SessionExpiredError(); if (r.status === 404) throw new ProjectNotFoundError();
  if (!r.ok) { const body = await r.json().catch(() => ({})); const messages: Record<number, string> = { 400: 'Save unassigned MVP features first. Review milestone assignments, date order, and length limits. AI planning supports up to 100 features and milestones.', 409: 'A plan is running, changed, or conflicts with existing milestones. Copy your edits, reload, and review the assignments.', 429: 'Please wait before generating another roadmap.', 502: 'We couldn’t produce a reliable roadmap. Your saved work is unchanged.', 503: 'AI roadmap planning is temporarily unavailable. Please try again later.', 504: 'Planning took longer than expected. Please try again shortly.' }; throw new RoadmapPlanError(messages[r.status] ?? 'Unable to complete the request. Reload your roadmap before retrying.', r.status === 429 ? Math.min(3600, Math.max(1, Number(body.retryAfterSeconds) || 60)) : 0); }
  return r.json();
}
export const getRoadmapPlan = (token: string, id: string, signal?: AbortSignal) => request<SavedRoadmap>(token, id, '', { signal });
export const generateRoadmapPlan = (token: string, id: string, constraints: RoadmapConstraints = {}) => request<{ assumptionEvidence?: EvidenceContext; plan: RoadmapPlan; version: number }>(token, id, '/suggestions', { method: 'POST', body: JSON.stringify({ acknowledgeExternalProcessing: true, ...constraints }) });
export const applyRoadmapPlan = (token: string, id: string, plan: RoadmapPlan, version: number, selected: number[]) => request<SavedRoadmap & { added: number }>(token, id, '/apply', { method: 'POST', body: JSON.stringify({ plan, version, selected }) });
