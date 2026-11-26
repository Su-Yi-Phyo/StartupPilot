import { ProjectNotFoundError, SessionExpiredError } from './projects';
import type { FeatureInput } from './mvp';
export interface MilestoneInput { startDate?: string | null; title: string; description: string | null; targetDate: string | null; status: FeatureInput['status']; featureIds: string[] }
export interface Milestone extends Omit<MilestoneInput, 'featureIds'> { id: string; projectId: string; features: { id: string; title: string; status: FeatureInput['status'] }[]; completedFeatures: number; progressPercent: number; createdAt: string; updatedAt: string }
export interface MilestoneList { items: Milestone[]; total: number; page: number; pageSize: number }
async function request<T>(token: string, projectId: string, path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try { response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/milestones${path}`, { ...init, headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', ...(init?.body ? { 'Content-Type': 'application/json' } : {}) } }); }
  catch { throw new Error('Unable to connect. Please try again.'); }
  if (response.status === 401) throw new SessionExpiredError();
  if (response.status === 404) throw new ProjectNotFoundError();
  if (response.status === 400) throw new Error('Check milestone details, date order, and selected features. A feature may have been deleted; close and reopen this form to refresh.');
  if (!response.ok) throw new Error('Unable to process milestones right now.');
  return response.status === 204 ? undefined as T : response.json();
}
export function listMilestones(token: string, projectId: string, page: number, signal?: AbortSignal) { return request<MilestoneList>(token, projectId, `?page=${page}&pageSize=20`, { signal }); }
export function saveMilestone(token: string, projectId: string, input: MilestoneInput, id?: string) { return request<Milestone>(token, projectId, id ? `/${encodeURIComponent(id)}` : '', { method: id ? 'PATCH' : 'POST', body: JSON.stringify(input) }); }
export function deleteMilestone(token: string, projectId: string, id: string) { return request<void>(token, projectId, `/${encodeURIComponent(id)}`, { method: 'DELETE' }); }

export async function allMilestones(token: string, projectId: string, signal?: AbortSignal, load = listMilestones): Promise<Milestone[]> {
  const first = await load(token, projectId, 1, signal);
  if (!Number.isInteger(first.pageSize) || first.pageSize <= 0) throw new Error('Unable to load the complete roadmap.');
  const items = [...first.items];
  for (let page = 2; page <= Math.ceil(first.total / first.pageSize); page++) {
    const next = await load(token, projectId, page, signal);
    if (next.total !== first.total) throw new Error('The roadmap changed while loading. Reload to try again.');
    items.push(...next.items);
  }
  if (items.length !== first.total || new Set(items.map(item => item.id)).size !== first.total) throw new Error('The roadmap changed while loading. Reload to try again.');
  return items;
}
