import type { EvidenceContext } from './planning-evidence';
import { ProjectNotFoundError, SessionExpiredError } from './projects';
export const canvasSections = [
  ['customerSegments', 'Customer Segments', 'Who are your most important customers? Describe the people or organizations you serve.'],
  ['valuePropositions', 'Value Propositions', 'What problem do you solve, and why would customers choose your solution?'],
  ['channels', 'Channels', 'How will customers discover, buy, and receive your product or service?'],
  ['customerRelationships', 'Customer Relationships', 'How will you attract, support, and retain customers?'],
  ['revenueStreams', 'Revenue Streams', 'What will customers pay for, and how will you charge them?'],
  ['keyResources', 'Key Resources', 'What people, tools, technology, or assets does the business need?'],
  ['keyActivities', 'Key Activities', 'What work must you do well to deliver your value proposition?'],
  ['keyPartnerships', 'Key Partnerships', 'Which suppliers, partners, or organizations help make the business possible?'],
  ['costStructure', 'Cost Structure', 'What are your major costs, both fixed and variable?'],
] as const;
export type CanvasKey = typeof canvasSections[number][0];
export interface Canvas { projectId: string; sections: Record<CanvasKey, string>; version: number; updatedAt: string | null }
export interface CanvasSuggestions { assumptionEvidence?: EvidenceContext; sections: Record<CanvasKey, string>; canvasVersion: number; validationId: string | null; generatedAt: string }
export class CanvasGenerationError extends Error { constructor(message: string, public retryAfterSeconds = 0) { super(message); } }
export class CanvasConflictError extends Error { constructor() { super('This canvas changed in another session. Copy your text if needed, close this form, and reload the canvas before saving again.'); } }
async function request<T = Canvas>(token: string, projectId: string, init?: RequestInit, suffix = ''): Promise<T> {
  let response: Response;
  try { response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/business-model${suffix}`, { ...init, headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', ...(init?.body ? { 'Content-Type': 'application/json' } : {}) } }); }
  catch { throw new Error('Unable to connect. Please try again.'); }
  if (response.status === 401) throw new SessionExpiredError();
  if (response.status === 404) throw new ProjectNotFoundError();
  if (suffix && !response.ok) {
    const body = await response.json().catch(() => ({}));
    const messages: Record<number, string> = { 409: 'A business model is already being generated. Please wait before trying again.', 429: 'Please wait before generating another business model.', 502: 'We couldn’t complete reliable suggestions this time. Please try again shortly.', 503: 'Business model generation is temporarily unavailable. Please try again later.', 504: 'Generation took longer than expected. Please try again shortly.' };
    throw new CanvasGenerationError(messages[response.status] ?? 'We couldn’t generate your business model. Please try again later.', response.status === 429 ? Math.min(3600, Math.max(1, Number(body.retryAfterSeconds) || 60)) : 0);
  }
  if (response.status === 409) throw new CanvasConflictError();
  if (response.status === 400) throw new Error('Each section must contain no more than 3,000 characters.');
  if (!response.ok) throw new Error('Unable to process your business model right now.');
  return response.json();
}
export function getCanvas(token: string, projectId: string, signal?: AbortSignal) { return request(token, projectId, { signal }); }
export function saveCanvasSection(token: string, projectId: string, key: CanvasKey, value: string, version: number) { return request(token, projectId, { method: 'PATCH', body: JSON.stringify({ sections: { [key]: value.trim() }, version }) }); }
export function generateCanvas(token: string, projectId: string) { return request<CanvasSuggestions>(token, projectId, { method: 'POST', body: JSON.stringify({ acknowledgeExternalProcessing: true }) }, '/suggestions'); }
export function applyCanvasSections(token: string, projectId: string, sections: Partial<Canvas['sections']>, version: number) { return request(token, projectId, { method: 'PATCH', body: JSON.stringify({ sections, version }) }); }

export interface CanvasGenerationContext { brief: Record<string, string | null>; currentNotes: Canvas['sections']; previousEvaluation: { submittedBrief: Record<string, unknown>; assessment: unknown } | null; assumptionEvidence: EvidenceContext; canvasVersion: number; validationId: string | null }
export function getCanvasGenerationContext(token: string, id: string, signal?: AbortSignal) { return request<CanvasGenerationContext>(token, id, { signal }, '/generation-context'); }
export function readableCanvasText(text: string) { return text.replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, 'linked finding'); }
