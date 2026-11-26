import { useEffect, useState } from 'react';
import { FolderKanban, Plus, Search, X } from 'lucide-react';
import { DeleteProjectDialog } from '@/components/DeleteProjectDialog';
import { ApplicationLayout } from '@/components/ApplicationLayout';
import { ProjectWizard } from '@/components/ProjectWizard';
import { ProjectCard } from '@/components/ProjectCard';
import { listProjects, projectStatuses, SessionExpiredError, type Project, type ProjectList } from '@/lib/projects';
import type { Session } from '@/lib/authentication';

export function ProjectsPage({ session, onLogout, onExpired }: { session: Session; onLogout: () => void; onExpired: () => void }) {
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState<ProjectList | null>(null);
  const [pending, setPending] = useState(true);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);
  const [confirmation, setConfirmation] = useState('');
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [status, setStatus] = useState('');
  const [editing, setEditing] = useState<Project | null>(null);
  const [deleting, setDeleting] = useState<Project | null>(null);

  useEffect(() => {
    if (searchInput.trim() === search) return;
    const timer = setTimeout(() => { setSearch(searchInput.trim()); setPage(1); }, 300);
    return () => clearTimeout(timer);
  }, [searchInput, search]);

  useEffect(() => {
    const abort = new AbortController();
    setPending(true);
    setError('');
    listProjects(session.accessToken, page, abort.signal, { search, status }).then(result => {
      if (!abort.signal.aborted) {
        if (page > 1 && !result.items.length) setPage(value => value - 1);
        else setData(result);
      }
    }).catch(failure => {
      if (abort.signal.aborted) return;
      if (failure instanceof SessionExpiredError) onExpired();
      else setError(failure instanceof Error ? failure.message : 'Unable to load projects.');
    }).finally(() => { if (!abort.signal.aborted) setPending(false); });
    return () => abort.abort();
  }, [session.accessToken, page, revision, onExpired, search, status]);

  return <ApplicationLayout user={session.user} onLogout={onLogout}>
    <header className="projects-heading"><div><h1>My Startup Projects</h1><p>Create, validate and plan every startup idea in one place.</p>{!pending && !error && data && <p className="project-count">{data.total} {data.total === 1 ? 'project' : 'projects'}</p>}</div><button className="workspace-button" onClick={() => { setConfirmation(''); setCreating(true); }}><Plus size={19} aria-hidden="true" />New Project</button></header>
    {confirmation && <div role="status" className="workspace-confirmation"><span>{confirmation}</span><button className="icon-button" aria-label="Dismiss notification" onClick={() => setConfirmation('')}><X size={17} aria-hidden="true" /></button></div>}
    <div className="project-toolbar"><label className="project-search"><Search size={19} aria-hidden="true" /><input aria-label="Search projects" placeholder="Search projects…" maxLength={150} value={searchInput} onChange={event => setSearchInput(event.target.value)} /></label><div className="project-status-filters" role="group" aria-label="Filter by status">{Object.entries({ '': 'All', ...projectStatuses }).map(([value, label]) => <button key={value} aria-pressed={status === value} onClick={() => { setStatus(value); setPage(1); }}>{label}</button>)}</div></div>
    {pending ? <p role="status" className="project-message">Loading your projects…</p> : error ? <section role="alert" className="project-message"><p>{error}</p><button className="secondary-action" onClick={() => setRevision(value => value + 1)}>Try again</button></section> : data && <>
      {data.items.length ? <div className="project-grid">{data.items.map(project => <ProjectCard project={project} key={project.id} onEdit={() => setEditing(project)} onDelete={() => setDeleting(project)} />)}</div>
        : <section className="project-message empty-projects"><span className="empty-projects-icon"><FolderKanban size={28} aria-hidden="true" /></span><h2>{search || status ? 'No matching projects' : 'No startup projects yet.'}</h2><p>{search || status ? 'Try another project name or clear your filters to see all your startup projects.' : 'Start by creating your first business idea and let StartupPilot help you validate it.'}</p><div className="empty-projects-actions">{search || status ? <><button className="workspace-button" onClick={() => { setSearchInput(''); setSearch(''); setStatus(''); setPage(1); }}>Clear filters</button><button className="secondary-action" onClick={() => setCreating(true)}><Plus size={19} aria-hidden="true" />New Project</button></> : <button className="workspace-button" onClick={() => setCreating(true)}><Plus size={19} aria-hidden="true" />Create Your First Project</button>}</div></section>}
      {data.total > data.pageSize && <nav className="project-pagination" aria-label="Project pagination"><button className="secondary-action" disabled={page === 1} onClick={() => setPage(value => value - 1)}>Previous</button><span>Page {page} of {Math.ceil(data.total / data.pageSize)}</span><button className="secondary-action" disabled={page * data.pageSize >= data.total} onClick={() => setPage(value => value + 1)}>Next</button></nav>}
    </>}
    {creating && <ProjectWizard token={session.accessToken} onClose={() => setCreating(false)} onExpired={onExpired} onCreated={() => { setCreating(false); setPage(1); setRevision(value => value + 1); setConfirmation('Project created successfully.'); }} />}
    {editing && <ProjectWizard key={editing.id} project={editing} token={session.accessToken} onClose={() => setEditing(null)} onExpired={onExpired} onCreated={() => { setEditing(null); setRevision(value => value + 1); setConfirmation('Project updated successfully.'); }} />}
    {deleting && <DeleteProjectDialog project={deleting} token={session.accessToken} onClose={() => setDeleting(null)} onExpired={onExpired} onDeleted={() => { setDeleting(null); setRevision(value => value + 1); setConfirmation('Project deleted successfully.'); }} />}
  </ApplicationLayout>;
}
