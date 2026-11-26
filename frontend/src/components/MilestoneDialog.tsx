import { useEffect, useRef, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { listFeatures, statuses, type FeatureList } from '@/lib/mvp';
import { deleteMilestone, saveMilestone, type Milestone, type MilestoneInput } from '@/lib/roadmap';
import { SessionExpiredError } from '@/lib/projects';
export function MilestoneDialog({ token, projectId, milestone, deleting = false, onClose, onSaved, onExpired }: {
  token: string; projectId: string; milestone?: Milestone; deleting?: boolean; onClose: () => void; onSaved: () => void; onExpired: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null); const busy = useRef(false);
  const [values, setValues] = useState<MilestoneInput>({ startDate: milestone?.startDate ?? '', title: milestone?.title ?? '', description: milestone?.description ?? '', targetDate: milestone?.targetDate ?? '', status: milestone?.status ?? 'todo', featureIds: milestone?.features.map(feature => feature.id) ?? [] });
  const initial = useRef(JSON.stringify(values)); const [discard, setDiscard] = useState(false);
  const [features, setFeatures] = useState<FeatureList | null>(null); const [featurePage, setFeaturePage] = useState(1); const [featureLoading, setFeatureLoading] = useState(!deleting); const [featureError, setFeatureError] = useState(''); const [retry, setRetry] = useState(0);
  const [pending, setPending] = useState(false); const [error, setError] = useState('');
  useEffect(() => { const element = dialog.current!; element.showModal(); const previous = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { element.close(); document.body.style.overflow = previous; }; }, []);
  useEffect(() => {
    if (deleting) return; const abort = new AbortController(); setFeatureLoading(true); setFeatureError('');
    listFeatures(token, projectId, featurePage, abort.signal).then(result => { if (!abort.signal.aborted) setFeatures(result); })
      .catch(failure => { if (abort.signal.aborted) return; if (failure instanceof SessionExpiredError) onExpired(); else setFeatureError('Unable to load project features.'); })
      .finally(() => { if (!abort.signal.aborted) setFeatureLoading(false); });
    return () => abort.abort();
  }, [token, projectId, featurePage, deleting, retry, onExpired]);
  function close() { if (busy.current) return; if (!deleting && JSON.stringify(values) !== initial.current) setDiscard(true); else onClose(); }
  async function submit(event: FormEvent) {
    event.preventDefault(); if (busy.current) return;
    if (!deleting && (!values.title.trim() || [...values.title.trim()].length > 150 || [...(values.description ?? '')].length > 2000 || values.featureIds.length > 100)) { setError('Use a name of 1–150 characters, a description up to 2,000 characters, and at most 100 features.'); return; }
    if (!deleting && values.targetDate && !/^\d{4}-\d{2}-\d{2}$/.test(values.targetDate)) { setError('Enter a valid target date.'); return; }
    if (!deleting && values.startDate && values.targetDate && values.startDate > values.targetDate) { setError('Start date must not be later than target date.'); return; }
    busy.current = true; setPending(true); setError('');
    try { if (deleting && milestone) await deleteMilestone(token, projectId, milestone.id); else await saveMilestone(token, projectId, { ...values, title: values.title.trim(), description: values.description?.trim() || null, startDate: values.startDate || null, targetDate: values.targetDate || null }, milestone?.id); onSaved(); }
    catch (failure) { if (failure instanceof SessionExpiredError) onExpired(); else setError(failure instanceof Error ? failure.message : 'Unable to save milestone.'); }
    finally { busy.current = false; setPending(false); }
  }
  return <dialog className="project-dialog feature-dialog" ref={dialog} aria-labelledby="milestone-dialog-title" onCancel={event => { event.preventDefault(); close(); }}><header className="wizard-header"><div><h2 id="milestone-dialog-title">{discard ? 'Discard changes?' : deleting ? 'Delete milestone?' : milestone ? 'Edit milestone' : 'Add a milestone'}</h2><p>{discard ? 'Your unsaved changes will be lost.' : deleting ? `Remove “${milestone?.title}”? Its MVP features will be kept.` : 'Set a target and connect the features that get you there.'}</p></div><button className="icon-button" aria-label="Close milestone form" onClick={close} disabled={pending}><X size={19} /></button></header>
    {discard ? <div className="wizard-footer"><button className="secondary-action" onClick={() => setDiscard(false)}>Keep editing</button><button className="workspace-button" onClick={onClose}>Discard changes</button></div> : <form className="wizard-form" onSubmit={submit} noValidate><div className="wizard-content"><fieldset disabled={pending}>{!deleting && <>
      <div className="project-field"><label htmlFor="milestone-name">Milestone name</label><input id="milestone-name" maxLength={150} autoFocus value={values.title} onChange={event => setValues(value => ({ ...value, title: event.target.value }))} /></div>
      <div className="project-field"><label htmlFor="milestone-description">Description <span className="optional">(optional)</span></label><textarea id="milestone-description" rows={3} maxLength={2000} value={values.description ?? ''} onChange={event => setValues(value => ({ ...value, description: event.target.value }))} /></div>
      <div className="project-field"><label htmlFor="milestone-start">Start date <span className="optional">(optional)</span></label><input id="milestone-start" type="date" max={values.targetDate || undefined} value={values.startDate ?? ''} onChange={event => setValues(value => ({ ...value, startDate: event.target.value }))} /></div><div className="account-password-row"><div className="project-field"><label htmlFor="milestone-date">Target date <span className="optional">(optional)</span></label><input id="milestone-date" type="date" min={values.startDate || undefined} value={values.targetDate ?? ''} onChange={event => setValues(value => ({ ...value, targetDate: event.target.value }))} /></div><div className="project-field"><label htmlFor="milestone-status">Status</label><select id="milestone-status" value={values.status} onChange={event => setValues(value => ({ ...value, status: event.target.value as MilestoneInput['status'] }))}>{Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div></div>
      <div className="milestone-feature-picker"><h3>Assign MVP features</h3><p className="account-help">{values.featureIds.length} selected · Up to 100 per milestone. Features can support more than one milestone.</p>
        {featureLoading ? <p role="status">Loading features…</p> : featureError ? <div role="alert"><p>{featureError}</p><button type="button" className="secondary-action" onClick={() => setRetry(value => value + 1)}>Retry features</button></div> : features?.items.length ? <>{features.items.map(feature => <label className="milestone-feature-option" key={feature.id}><input type="checkbox" checked={values.featureIds.includes(feature.id)} disabled={!values.featureIds.includes(feature.id) && values.featureIds.length >= 100} onChange={event => setValues(value => ({ ...value, featureIds: event.target.checked ? [...value.featureIds, feature.id] : value.featureIds.filter(id => id !== feature.id) }))} /><span>{feature.title}<small>{statuses[feature.status]}</small></span></label>)}{features.total > features.pageSize && <div className="project-pagination"><button type="button" className="secondary-action" disabled={featurePage === 1} onClick={() => setFeaturePage(value => value - 1)}>Previous features</button><span>{featurePage} / {Math.ceil(features.total / features.pageSize)}</span><button type="button" className="secondary-action" disabled={featurePage * features.pageSize >= features.total} onClick={() => setFeaturePage(value => value + 1)}>Next features</button></div>}</> : <p className="account-help">No MVP features yet. You can save this milestone and assign features later.</p>}
        {!!values.featureIds.length && <button type="button" className="secondary-action" onClick={() => setValues(value => ({ ...value, featureIds: [] }))}>Clear assignments</button>}
      </div>
    </>}{error && <p role="alert" className="workspace-error">{error}</p>}</fieldset></div><footer className="wizard-footer"><button type="button" className="secondary-action" disabled={pending} onClick={close}>Cancel</button><button type="submit" className={`workspace-button${deleting ? ' danger-action' : ''}`} disabled={pending}>{pending ? 'Saving…' : deleting ? 'Delete Milestone' : 'Save Milestone'}</button></footer></form>}
  </dialog>;
}
