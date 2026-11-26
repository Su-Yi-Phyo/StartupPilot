import type { EvidenceContext } from './planning-evidence';
import { SessionExpiredError, ProjectNotFoundError } from './projects';
export interface MvpPlan { goal: string; journey: string[]; features: { title: string; description: string; priority: 'must_have' | 'should_have' | 'could_have'; rationale: string; acceptance: string }[]; excluded: string[]; successCriteria: string[] }
export interface SavedPlan { projectId: string; plan: MvpPlan | null; version: number; updatedAt: string | null }
export class MvpPlanError extends Error { constructor(message: string, public retryAfterSeconds = 0) { super(message); } }
async function request<T>(token: string, id: string, path = '', init?: RequestInit): Promise<T> {
  let r: Response;
  try { r = await fetch(`/api/projects/${encodeURIComponent(id)}/mvp-plan${path}`, { ...init, headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', ...(init?.body ? { 'Content-Type': 'application/json' } : {}) } }); }
  catch { throw new MvpPlanError('Connection interrupted. Reload the saved plan and features before retrying; your request may have completed.'); }
  if (r.status === 401) throw new SessionExpiredError(); if (r.status === 404) throw new ProjectNotFoundError();
  if (!r.ok) { const body = await r.json().catch(() => ({})); const messages: Record<number, string> = { 400: 'Review the plan fields, selection, and length limits. AI planning supports up to 100 existing features.', 409: 'A plan is being generated or a newer plan was saved. Copy your edits, then reload before trying again.', 429: 'Please wait before generating another plan.', 502: 'We couldn’t produce a reliable plan this time. Your saved work is unchanged.', 503: 'AI planning is temporarily unavailable. Please try again later.', 504: 'Planning took longer than expected. Please try again shortly.' }; throw new MvpPlanError(messages[r.status] ?? 'Unable to complete the request. Reload your plan before retrying.', r.status === 429 ? Math.min(3600, Math.max(1, Number(body.retryAfterSeconds) || 60)) : 0); }
  return r.json();
}
export const getMvpPlan = (token: string, id: string, signal?: AbortSignal) => request<SavedPlan>(token, id, '', { signal });
export const generateMvpPlan = (token: string, id: string) => request<{ assumptionEvidence?: EvidenceContext; plan: MvpPlan; version: number }>(token, id, '/suggestions', { method: 'POST', body: JSON.stringify({ acknowledgeExternalProcessing: true }) });
export const applyMvpPlan = (token: string, id: string, plan: MvpPlan, version: number, selected: number[]) => request<SavedPlan & { added: number; skipped: number }>(token, id, '/apply', { method: 'POST', body: JSON.stringify({ plan, version, selected }) });
