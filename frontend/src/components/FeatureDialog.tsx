import { useEffect, useRef, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { RiceEditor, validRice } from './RiceEditor';
import { deleteFeature, priorities, saveFeature, statuses, type Feature, type FeatureInput } from '@/lib/mvp';
import { SessionExpiredError } from '@/lib/projects';
export function FeatureDialog({ token, projectId, feature, deleting = false, onClose, onSaved, onExpired }: {
  token: string; projectId: string; feature?: Feature; deleting?: boolean; onClose: () => void; onSaved: () => void; onExpired: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null); const busy = useRef(false);
  const [values, setValues] = useState<FeatureInput>({ title: feature?.title ?? '', description: feature?.description ?? '', priority: feature?.priority ?? 'must_have', status: feature?.status ?? 'todo', ...(feature?.rice ? { rice: feature.rice } : {}) });
  const [pending, setPending] = useState(false); const [error, setError] = useState(''); const [discard, setDiscard] = useState(false);
  const initial = useRef(JSON.stringify(values));
  useEffect(() => { const element = dialog.current!; element.showModal(); const previous = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { element.close(); document.body.style.overflow = previous; }; }, []);
  function close() { if (busy.current) return; if (!deleting && JSON.stringify(values) !== initial.current) setDiscard(true); else onClose(); }
  async function submit(event: FormEvent) {
    event.preventDefault(); if (busy.current) return;
    if (!deleting && (!values.title.trim() || [...values.title.trim()].length > 150 || [...(values.description ?? '')].length > 2000)) { setError('Use a feature name of 1–150 characters and a description of up to 2,000 characters.'); return; }
    if (!deleting && values.rice && !validRice(values.rice)) { setError('Use whole-number reach, confidence from 0–100%, and positive effort, with at most two decimals.'); return; }
    busy.current = true; setPending(true); setError('');
    try { if (deleting && feature) await deleteFeature(token, projectId, feature.id); else await saveFeature(token, projectId, { ...values, title: values.title.trim(), description: values.description?.trim() || null }, feature?.id); onSaved(); }
    catch (failure) { if (failure instanceof SessionExpiredError) onExpired(); else setError(failure instanceof Error ? failure.message : 'Unable to save feature.'); }
    finally { busy.current = false; setPending(false); }
  }
  return <dialog ref={dialog} className="project-dialog feature-dialog" aria-labelledby="feature-dialog-title" onCancel={event => { event.preventDefault(); close(); }}>
    <header className="wizard-header"><div><h2 id="feature-dialog-title">{discard ? 'Discard changes?' : deleting ? 'Delete feature?' : feature ? 'Edit feature' : 'Add a feature'}</h2><p>{discard ? 'Your unsaved changes will be lost.' : deleting ? `Remove “${feature?.title}” permanently?` : 'Keep your first release focused on what matters.'}</p></div><button className="icon-button" aria-label="Close feature form" onClick={close} disabled={pending}><X size={19} /></button></header>
    {discard ? <div className="wizard-footer"><button className="secondary-action" onClick={() => setDiscard(false)}>Keep editing</button><button className="workspace-button" onClick={onClose}>Discard changes</button></div> : <form className="wizard-form" onSubmit={submit} noValidate><div className="wizard-content"><fieldset disabled={pending}>{!deleting && <>
      <div className="project-field"><label htmlFor="feature-name">Feature name</label><input id="feature-name" value={values.title} maxLength={150} autoFocus onChange={event => setValues(value => ({ ...value, title: event.target.value }))} /></div>
      <div className="project-field"><label htmlFor="feature-description">Description <span className="optional">(optional)</span></label><textarea id="feature-description" rows={3} maxLength={2000} value={values.description ?? ''} onChange={event => setValues(value => ({ ...value, description: event.target.value }))} /></div>
      <RiceEditor value={values.rice ?? null} onChange={rice => setValues(value => ({ ...value, rice }))} />
      <div className="account-password-row"><div className="project-field"><label htmlFor="feature-priority">Priority</label><select id="feature-priority" value={values.priority} onChange={event => setValues(value => ({ ...value, priority: event.target.value as FeatureInput['priority'] }))}>{Object.entries(priorities).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div><div className="project-field"><label htmlFor="feature-status">Status</label><select id="feature-status" value={values.status} onChange={event => setValues(value => ({ ...value, status: event.target.value as FeatureInput['status'] }))}>{Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div></div>
    </>}{error && <p className="workspace-error" role="alert">{error}</p>}</fieldset></div><footer className="wizard-footer"><button type="button" className="secondary-action" disabled={pending} onClick={close}>Cancel</button><button type="submit" className={`workspace-button${deleting ? ' danger-action' : ''}`} disabled={pending}>{pending ? 'Saving…' : deleting ? 'Delete Feature' : 'Save Feature'}</button></footer></form>}
  </dialog>;
}
