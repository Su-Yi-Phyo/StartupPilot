export interface ProjectInput {
  title: string;
  ideaDescription: string;
  industry?: string | null;
  problemStatement?: string | null;
  targetCustomers?: string | null;
  proposedSolution?: string | null;
  innovation?: string | null;
}

export interface Project extends ProjectInput {
  ideaScore?: number | null;
  evaluationStale?: boolean;
  featureCount?: number;
  completedFeatures?: number;
  progressPercent?: number;
  id: string;
  createdAt: string;
  updatedAt?: string;
  status?: 'draft' | 'in_progress' | 'completed';
}

export const projectStatuses = { draft: 'Draft', in_progress: 'In Progress', completed: 'Completed' } as const;

export interface ProjectList {
  items: Project[];
  page: number;
  pageSize: number;
  total: number;
}

export interface DashboardEvaluation { id: string; projectId: string; projectTitle: string; score: number; createdAt: string; stale: boolean; recommendations: string[] }
export interface ProjectSummary {
  evaluationHistory?: DashboardEvaluation[];
  total: number;
  draft: number;
  inProgress: number;
  completed: number;
  recentProjects: Project[];
}

export function getProjectSummary(token: string, signal?: AbortSignal) {
  return request<ProjectSummary>(token, '/summary', { signal });
}

export class SessionExpiredError extends Error {
  constructor() { super('Your session has expired. Please sign in again.'); }
}

export class ProjectNotFoundError extends Error {
  constructor() { super('Project not found. It may not exist or may belong to another account.'); }
}

async function request<T>(token: string, path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/projects${path}`, { ...init, headers: {
      Accept: 'application/json', ...(init?.body ? { 'Content-Type': 'application/json' } : {}), Authorization: `Bearer ${token}`,
    } });
  } catch { throw new Error('Unable to connect. Check your connection and try again.'); }
  if (response.status === 401) throw new SessionExpiredError();
  if (response.status === 404) throw new ProjectNotFoundError();
  if (response.status === 400) throw new Error('Please check the project fields and try again.');
  if (!response.ok) throw new Error('Unable to process projects right now. Please try again.');
  return response.status === 204 ? undefined as T : response.json() as Promise<T>;
}

export function listProjects(token: string, page: number, signal?: AbortSignal, filters?: { search: string; status: string }, pageSize = 12) {
  const query = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  if (filters?.search) query.set('search', filters.search);
  if (filters?.status) query.set('status', filters.status);
  return request<ProjectList>(token, `?${query}`, { signal });
}

export function updateProject(token: string, id: string, input: ProjectInput & { status?: Project['status'] }) {
  return request<Project>(token, `/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(input) });
}

export function deleteProject(token: string, id: string) {
  return request<void>(token, `/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function createProject(token: string, input: ProjectInput) {
  return request<Project>(token, '', { method: 'POST', body: JSON.stringify(input) });
}

export function getProject(token: string, id: string, signal?: AbortSignal) {
  return request<Project>(token, `/${encodeURIComponent(id)}`, { signal });
}

export interface ProjectOverview {
  project: Project;
  metrics: { ideaScore: number | null; evaluationStale: boolean; canvasSections: number; featureCount: number; inProgressFeatures: number; completedFeatures: number; developmentPercent: number; milestoneCount: number; completedMilestones: number };
  stages: { label: string; done: boolean; detail: string; route: string }[];
  planningPercent: number;
  history: { id: string; label: string; at: string; route: string }[];
  nextStep: { label: string; detail: string; route: string };
}
export function getProjectOverview(token: string, id: string, signal?: AbortSignal) { return request<ProjectOverview>(token, `/${encodeURIComponent(id)}/overview`, { signal }); }
