import { useEffect, useState } from 'react';
import { SessionExpiredError } from '@/lib/projects';
import type { Evaluation } from '@/lib/validation';
import { statuses, trackerRequest, type TrackerList, type ValidationRecord, type Status } from '@/lib/assumption-validations';
const label = (value: string) => value[0].toUpperCase() + value.slice(1);
function RecordEditor({ record, save, busy }: { record: ValidationRecord; save: (value: ValidationRecord) => Promise<void>; busy: boolean }) {
  const [draft, setDraft] = useState(record);
  useEffect(() => setDraft(record), [record]);
  return <details className="assumption-record"><summary><span><strong>{record.assumptionText}</strong><small>{record.testingMethod || 'Add a testing method'} · Source evaluation: {record.sourceEvaluationId.slice(0, 8)}</small></span><span className={`assumption-status assumption-status--${record.status}`}>{label(record.status)}</span></summary>
    <form onSubmit={event => { event.preventDefault(); void save(draft); }}>
      <label>Testing method<textarea maxLength={2000} required={draft.status !== 'untested'} value={draft.testingMethod} onChange={e => setDraft({ ...draft, testingMethod: e.target.value })} /></label>
      <label>Validation status<select value={draft.status} onChange={e => setDraft({ ...draft, status: e.target.value as Status })}>{statuses.map(status => <option key={status} value={status}>{label(status)}</option>)}</select></label>
      <label>Evidence and findings<textarea maxLength={10000} required={draft.status === 'supported' || draft.status === 'contradicted'} value={draft.evidenceFindings} onChange={e => setDraft({ ...draft, evidenceFindings: e.target.value })} /></label>
      <button className="workspace-button" disabled={busy} type="submit">{busy ? 'Saving…' : 'Save validation'}</button>
    </form></details>;
}
export function AssumptionValidationTracker({ token, projectId, evaluation, onExpired }: { token: string; projectId: string; evaluation: Evaluation | null; onExpired: () => void }) {
  const [data, setData] = useState<TrackerList | null>(null), [page, setPage] = useState(1), [revision, setRevision] = useState(0);
  const [error, setError] = useState(''), [message, setMessage] = useState(''), [loading, setLoading] = useState(true), [busy, setBusy] = useState(false), [index, setIndex] = useState('');
  useEffect(() => setIndex(''), [evaluation?.id]);
  useEffect(() => {
    const abort = new AbortController(); setLoading(true); setError('');
    trackerRequest<TrackerList>(token, projectId, `?page=${page}&pageSize=10`, { signal: abort.signal }).then(value => { if (!abort.signal.aborted) setData(value); }).catch(failure => { if (!abort.signal.aborted) { if (failure instanceof SessionExpiredError) onExpired(); else setError('Unable to load validation records. Please reload the tracker.'); } }).finally(() => { if (!abort.signal.aborted) setLoading(false); });
    return () => abort.abort();
  }, [token, projectId, page, revision, onExpired]);
  async function mutate(path: string, method: string, body: unknown) {
    if (busy) return; setBusy(true); setError(''); setMessage('');
    try { const saved = await trackerRequest<ValidationRecord>(token, projectId, path, { method, body: JSON.stringify(body) }); setData(current => current ? { ...current, items: current.items.map(item => item.id === saved.id ? saved : item) } : current); setMessage('Validation record saved.'); setRevision(value => value + 1); setIndex(''); }
    catch (failure) { if (failure instanceof SessionExpiredError) onExpired(); else setError(failure instanceof Error ? failure.message : 'Unable to save validation record.'); }
    finally { setBusy(false); }
  }
  return <section className="overview-panel assumption-tracker" aria-label="Assumption validation tracker"><div className="validation-panel-heading"><div><h2>Assumption validation</h2><p className="account-help">Turn saved assumptions into tests and record what you learn. Conclusions are your findings and do not change AI scores.</p></div><button type="button" className="secondary-action" disabled={busy || loading} onClick={() => setRevision(value => value + 1)}>Reload tracker</button></div>
    {error && <p className="workspace-error" role="alert">{error}</p>}{message && <p role="status">{message}</p>}
    {data && <><dl className="assumption-counts">{statuses.map(status => <div key={status}><dt>{label(status)}</dt><dd>{data.counts[status]}</dd></div>)}</dl><p className="account-help">Recorded conclusions: {data.concluded}/{data.total} tracked assumptions</p><progress aria-label="Assumptions with recorded conclusions" value={data.concluded} max={Math.max(1, data.total)} /></>}
    <form className="assumption-add" onSubmit={event => { event.preventDefault(); if (evaluation && index !== '') void mutate('', 'POST', { sourceEvaluationId: evaluation.id, sourceAssumptionIndex: Number(index) }); }}><label>Assumption from the selected evaluation{evaluation && <small>{new Date(evaluation.createdAt).toLocaleString()} · Select an earlier evaluation in Evaluation History to track its assumptions.</small>}<select value={index} disabled={!evaluation || busy} required onChange={e => setIndex(e.target.value)}><option value="">Choose an assumption</option>{evaluation?.result.assumptions.map((text, i) => <option key={i} value={i}>{text}</option>)}</select></label><button className="workspace-button" disabled={busy || index === '' || !evaluation} type="submit">Track assumption</button></form>
    {loading ? <p role="status">Loading validation records…</p> : data?.items.length ? data.items.map(record => <RecordEditor key={record.id} record={record} busy={busy} save={draft => mutate(`/${draft.id}`, 'PATCH', { version: draft.version, testingMethod: draft.testingMethod, status: draft.status, evidenceFindings: draft.evidenceFindings })} />) : !error && <p className="account-help">No assumptions tracked yet. Choose a saved assumption to begin.</p>}
    {data && data.total > data.pageSize && <nav className="project-pagination" aria-label="Assumption tracker pages"><button className="secondary-action" disabled={busy || loading || page === 1} onClick={() => setPage(value => value - 1)}>Previous</button><span>Page {page} of {Math.ceil(data.total / data.pageSize)}</span><button className="secondary-action" disabled={busy || loading || page * data.pageSize >= data.total} onClick={() => setPage(value => value + 1)}>Next</button></nav>}
  </section>;
}
