import { useEffect, useRef, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { CanvasConflictError, saveCanvasSection, type Canvas, type CanvasKey } from '@/lib/canvas';
import { SessionExpiredError } from '@/lib/projects';
export function CanvasSectionDialog({ token, canvas, section, onClose, onSaved, onExpired }: {
  token: string; canvas: Canvas; section: readonly [CanvasKey, string, string]; onClose: () => void; onSaved: (canvas: Canvas) => void; onExpired: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null); const busy = useRef(false);
  const initial = useRef(canvas.sections[section[0]]);
  const [value, setValue] = useState(initial.current); const [pending, setPending] = useState(false); const [discard, setDiscard] = useState(false); const [error, setError] = useState(''); const [conflict, setConflict] = useState(false);
  useEffect(() => { const element = dialog.current!; element.showModal(); const previous = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { element.close(); document.body.style.overflow = previous; }; }, []);
  function close() { if (busy.current) return; if (value !== initial.current) setDiscard(true); else onClose(); }
  async function submit(event: FormEvent) {
    event.preventDefault(); if (busy.current || conflict) return;
    if ([...value.trim()].length > 3000) { setError('Use no more than 3,000 characters.'); return; }
    busy.current = true; setPending(true); setError('');
    try { onSaved(await saveCanvasSection(token, canvas.projectId, section[0], value, canvas.version)); }
    catch (failure) { if (failure instanceof SessionExpiredError) onExpired(); else { setConflict(failure instanceof CanvasConflictError); setError(failure instanceof Error ? failure.message : 'Unable to save this section.'); } }
    finally { busy.current = false; setPending(false); }
  }
  return <dialog ref={dialog} className="project-dialog feature-dialog" aria-labelledby="canvas-dialog-title" onCancel={event => { event.preventDefault(); close(); }}><header className="wizard-header"><div><h2 id="canvas-dialog-title">{discard ? 'Discard changes?' : section[1]}</h2><p>{discard ? 'Your unsaved text will be lost.' : section[2]}</p></div><button className="icon-button" aria-label="Close section editor" disabled={pending} onClick={close}><X size={19} /></button></header>
    {discard ? <div className="wizard-footer"><button className="secondary-action" onClick={() => setDiscard(false)}>Keep editing</button><button className="workspace-button" onClick={onClose}>Discard changes</button></div> : <form className="wizard-form" onSubmit={submit}><div className="wizard-content"><div className="project-field"><label htmlFor="canvas-section-text">Your notes</label><textarea id="canvas-section-text" rows={10} maxLength={3000} value={value} autoFocus disabled={pending} onChange={event => setValue(event.target.value)} aria-describedby="canvas-section-help" /><p className="account-help" id="canvas-section-help">{[...value].length.toLocaleString()} / 3,000 characters · Leave blank to clear this section.</p></div>{error && <p className="workspace-error" role="alert">{error}</p>}</div><footer className="wizard-footer"><button type="button" className="secondary-action" disabled={pending} onClick={close}>Cancel</button><button type="submit" className="workspace-button" disabled={pending || conflict || value.trim() === initial.current}>{pending ? 'Saving…' : 'Save Section'}</button></footer></form>}
  </dialog>;
}
