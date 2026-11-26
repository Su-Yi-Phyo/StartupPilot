import { useEffect, useRef, useState } from 'react';
import { deleteProject, SessionExpiredError, type Project } from '@/lib/projects';

export function DeleteProjectDialog({ project, token, onClose, onDeleted, onExpired }: {
  project: Project; token: string; onClose: () => void; onDeleted: () => void; onExpired: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { element.close(); document.body.style.overflow = previous; };
  }, []);
  async function remove() {
    if (busy.current) return;
    busy.current = true; setPending(true); setError('');
    try { await deleteProject(token, project.id); onDeleted(); }
    catch (failure) {
      if (failure instanceof SessionExpiredError) onExpired();
      else setError(failure instanceof Error ? failure.message : 'Unable to delete the project.');
    } finally { busy.current = false; setPending(false); }
  }
  return <dialog ref={dialog} className="project-dialog delete-project-dialog" aria-labelledby="delete-project-title" onCancel={event => { event.preventDefault(); if (!busy.current) onClose(); }}>
    <header className="wizard-header"><div><h2 id="delete-project-title">Delete project?</h2><p>Remove “{project.title}” from your projects? You cannot undo this in the app.</p></div></header>
    {error && <p className="workspace-error" role="alert">{error}</p>}
    <footer className="wizard-footer"><button className="secondary-action" autoFocus disabled={pending} onClick={onClose}>Cancel</button><button className="workspace-button danger-action" disabled={pending} onClick={remove}>{pending ? 'Deleting…' : 'Delete Project'}</button></footer>
  </dialog>;
}
