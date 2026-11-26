import { SessionExpiredError } from './projects';
export const statuses = ['untested', 'testing', 'supported', 'contradicted'] as const;
export type Status = typeof statuses[number];
export interface ValidationRecord { id: string; projectId: string; sourceEvaluationId: string; sourceAssumptionIndex: number; assumptionText: string; testingMethod: string; status: Status; evidenceFindings: string; version: number; createdAt: string; updatedAt: string }
export interface TrackerList { items: ValidationRecord[]; total: number; page: number; pageSize: number; counts: Record<Status, number>; concluded: number }
export async function trackerRequest<T>(token: string, projectId: string, path = '', init?: RequestInit): Promise<T> {
  const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/assumption-validations${path}`, { ...init, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } });
  if (response.status === 401) throw new SessionExpiredError();
  if (!response.ok) {
    const messages: Record<number, string> = { 400: 'Check the testing method and findings. Conclusions need evidence; active tests need a testing method.', 404: 'This project, evaluation, or record is no longer available.', 409: 'This assumption is already tracked or was changed in another session. Reload the tracker before saving again.' };
    throw new Error(messages[response.status] ?? 'Unable to save or load validation records. Please try again.');
  }
  return response.json();
}
