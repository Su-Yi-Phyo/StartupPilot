import { ProjectNotFoundError, SessionExpiredError } from './projects';
export const priorities = { must_have: 'Must Have', should_have: 'Should Have', could_have: 'Could Have' } as const;
export const statuses = { todo: 'To Do', in_progress: 'In Progress', done: 'Done' } as const;
export interface Rice { reach: number; impact: number; confidence: number; effort: number }
export interface FeatureInput { rice?: Rice | null; title: string; description: string | null; priority: keyof typeof priorities; status: keyof typeof statuses }
export interface Feature extends FeatureInput { id: string; projectId: string; createdAt: string; updatedAt: string; riceScore?: number | null }
export interface FeatureList { items: Feature[]; total: number; completed: number; progressPercent: number; page: number; pageSize: number }
async function request<T>(token: string, projectId: string, path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try { response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/features${path}`, { ...init, headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', ...(init?.body ? { 'Content-Type': 'application/json' } : {}) } }); }
  catch { throw new Error('Unable to connect. Please try again.'); }
  if (response.status === 401) throw new SessionExpiredError();
  if (response.status === 404) throw new ProjectNotFoundError();
  if (response.status === 400) throw new Error('Please check the feature fields and try again.');
  if (!response.ok) throw new Error('Unable to process features right now.');
  return response.status === 204 ? undefined as T : response.json();
}
export function listFeatures(token: string, projectId: string, page: number, signal?: AbortSignal, sort: 'created' | 'rice' = 'created') { return request<FeatureList>(token, projectId, `?page=${page}&pageSize=20${sort === 'rice' ? '&sort=rice' : ''}`, { signal }); }
export function saveFeature(token: string, projectId: string, input: FeatureInput, id?: string) { return request<Feature>(token, projectId, id ? `/${encodeURIComponent(id)}` : '', { method: id ? 'PATCH' : 'POST', body: JSON.stringify(input) }); }
export function deleteFeature(token: string, projectId: string, id: string) { return request<void>(token, projectId, `/${encodeURIComponent(id)}`, { method: 'DELETE' }); }

export async function allFeatures(token: string, projectId: string, signal?: AbortSignal, sort: 'created' | 'rice' = 'created', load = listFeatures): Promise<Feature[]> {
 const first = await load(token, projectId, 1, signal, sort);
 const items = [...first.items];
 if (!Number.isInteger(first.pageSize) || first.pageSize <= 0) throw new Error('Unable to read the complete backlog. Reload to try again.');
 for (let page = 2; page <= Math.ceil(first.total / first.pageSize); page++) {
  const next = await load(token, projectId, page, signal, sort);
  if (next.total !== first.total) throw new Error('The backlog changed while loading. Reload to see complete metrics.');
  items.push(...next.items);
 }
 if (items.length !== first.total || new Set(items.map(item => item.id)).size !== first.total) throw new Error('The backlog changed while loading. Reload to see complete metrics.');
 return items;
}

export function updateFeatureStatus(token: string, projectId: string, id: string, status: FeatureInput['status']) {
 return request<Feature>(token, projectId, `/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ status }) });
}
