import { ProjectNotFoundError, SessionExpiredError, type ProjectInput } from './projects';
export const dimensions = { problemClarity: 'Problem Clarity', targetCustomerClarity: 'Target Customer Clarity', innovation: 'Innovation', marketPotential: 'Market Potential', competitiveAdvantage: 'Competitive Advantage' } as const;
export interface Evaluation { id: string; projectId: string; submittedBrief: ProjectInput; overallScore: number; model: string; createdAt: string; result: { summary: string; scores: Record<keyof typeof dimensions, { score: number; reasoning: string }>; strengths: string[]; weaknesses: string[]; opportunities?: string[]; threats?: string[]; risks: string[]; recommendations: string[]; assumptions: string[] } }
export interface EvaluationList { items: Evaluation[]; total: number; page: number; pageSize: number }
export class EvaluationRequestError extends Error { constructor(message: string, public retryAfterSeconds = 0) { super(message); } }
async function request<T>(token: string, projectId: string, init?: RequestInit, query = ''): Promise<T> {
  let response: Response;
  try { response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/validations${query}`, { ...init, headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', ...(init?.body ? { 'Content-Type': 'application/json' } : {}) } }); }
  catch { throw new Error('Connection interrupted. Check evaluation history before trying again; the request may have completed.'); }
  if (response.status === 401) throw new SessionExpiredError();
  if (response.status === 404) throw new ProjectNotFoundError();
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const messages: Record<number, string> = {
      400: 'We couldn’t start the analysis. Review your project details and try again.',
      409: 'An analysis is already in progress for this project. Please wait, then refresh evaluation history.',
      429: 'Analysis is temporarily limited. Please wait before trying again.',
      502: 'We couldn’t complete a reliable evaluation this time. Please try again shortly. Your previous evaluations are unchanged.',
      503: 'Analysis is temporarily unavailable. Please try again later.',
      504: 'The analysis took longer than expected. Please try again shortly.',
    };
    throw new EvaluationRequestError(messages[response.status] ?? 'We couldn’t complete the analysis. Refresh evaluation history before trying again.', response.status === 429 ? Math.min(3600, Math.max(1, Number(body.retryAfterSeconds) || 60)) : 0);
  }
  return response.json();
}
export function listEvaluations(token: string, id: string, page: number, signal?: AbortSignal) { return request<EvaluationList>(token, id, { signal }, `?page=${page}&pageSize=5`); }
export function analyzeProject(token: string, id: string) { return request<Evaluation>(token, id, { method: 'POST', body: JSON.stringify({ acknowledgeExternalProcessing: true }) }); }

export interface EvaluationPoint { id: string; score: number; createdAt: string }
export interface EvaluationHistory { items: EvaluationPoint[]; total: number; initial: EvaluationPoint | null; latest: Evaluation | null }
export function getEvaluationHistory(token: string, id: string, signal?: AbortSignal) { return request<EvaluationHistory>(token, id, { signal }, '/history'); }
export function getEvaluation(token: string, id: string, evaluationId: string, signal?: AbortSignal) { return request<Evaluation>(token, id, { signal }, `/${encodeURIComponent(evaluationId)}`); }
