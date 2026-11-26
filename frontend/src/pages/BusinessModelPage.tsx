import { BusinessCanvasDetail } from '@/components/BusinessCanvasDetail';
import { BusinessCanvasView } from '@/components/BusinessCanvasView';
import { useEffect, useId, useState } from 'react';
import { ArrowLeft, ArrowRight, Compass, RefreshCw } from 'lucide-react';
import { ApplicationLayout } from '@/components/ApplicationLayout';
import { CanvasSectionDialog } from '@/components/CanvasSectionDialog';
import { CanvasAiPanel } from '@/components/CanvasAiPanel';
import { FinancialSimulator } from '@/components/FinancialSimulator';
import { getProject, listProjects, SessionExpiredError, type Project, type ProjectList } from '@/lib/projects';
import { canvasSections, getCanvas, type Canvas, type CanvasKey } from '@/lib/canvas';
import type { Session } from '@/lib/authentication';
const businessTabs = [['canvas', 'Canvas View'], ['detailed', 'Detailed View'], ['financial', 'Financial Feasibility']] as const;
type BusinessTab = typeof businessTabs[number][0];
export function BusinessModelPage({ id, session, onLogout, onExpired }: { id?: string; session: Session; onLogout: () => void; onExpired: () => void }) {
  const [activeTab, setActiveTab] = useState<BusinessTab>('canvas');
  const tabId = useId();
  const [selectedSection, setSelectedSection] = useState<CanvasKey>('customerSegments');
  const [project, setProject] = useState<Project | null>(null); const [projects, setProjects] = useState<ProjectList | null>(null);
  const [canvas, setCanvas] = useState<Canvas | null>(null); const [page, setPage] = useState(1); const [revision, setRevision] = useState(0);
  const [pending, setPending] = useState(true); const [error, setError] = useState(''); const [notice, setNotice] = useState(''); const [editing, setEditing] = useState<CanvasKey | null>(null);
  useEffect(() => { if (!notice) return; const timer = window.setTimeout(() => setNotice(''), 5000); return () => window.clearTimeout(timer); }, [notice]);
  const [aiBusy, setAiBusy] = useState(false);
  useEffect(() => {
    const abort = new AbortController(); setPending(true); setError('');
    (async () => {
      if (!id) { const result = await listProjects(session.accessToken, page, abort.signal); if (!abort.signal.aborted) setProjects(result); }
      else { const [brief, result] = await Promise.all([getProject(session.accessToken, id, abort.signal), getCanvas(session.accessToken, id, abort.signal)]); if (!abort.signal.aborted) { setProject(brief); setCanvas(result); } }
    })().catch(failure => { if (abort.signal.aborted) return; if (failure instanceof SessionExpiredError) onExpired(); else setError(failure instanceof Error ? failure.message : 'Unable to load your business model.'); })
      .finally(() => { if (!abort.signal.aborted) setPending(false); });
    return () => abort.abort();
  }, [id, session.accessToken, page, revision, onExpired]);
  const section = canvasSections.find(item => item[0] === editing);
  const filled = canvas ? canvasSections.filter(([key]) => canvas.sections[key].trim()).length : 0;
  return <ApplicationLayout user={session.user} onLogout={onLogout}><div className="business-model-workspace">
    {id && <a className="all-projects-link" href={`#/projects/${encodeURIComponent(id)}`}><ArrowLeft size={18} />Project overview</a>}
    <header className="projects-heading business-model-heading"><div><h1>Business Model</h1><p>{id ? project?.title ?? 'Shape how your business works.' : 'Choose a project to define how it creates, delivers, and captures value.'}</p></div>{id && !pending && !error && <div className="business-model-heading-actions"><div id={`${tabId}-ai-action`} /><span className="canvas-refresh-tooltip"><button className="icon-button" aria-describedby={`${tabId}-refresh-help`} aria-label="Reload canvas" title="Reload canvas" disabled={aiBusy} onClick={() => { setNotice(''); setRevision(value => value + 1); }}><RefreshCw size={16} /></button><span role="tooltip" id={`${tabId}-refresh-help`}>Refresh saved canvas</span></span></div>}</header>
    {id && canvas && !pending && !error && <div className="business-model-tabs" role="tablist" aria-label="Business model views">{businessTabs.map(([key, label], index) => <button key={key} type="button" role="tab" id={`${tabId}-tab-${key}`} aria-controls={`${tabId}-panel-${key}`} aria-selected={activeTab === key} tabIndex={activeTab === key ? 0 : -1} onClick={() => setActiveTab(key)} onKeyDown={event => {
      let target = index;
      if (event.key === 'ArrowRight') target = (index + 1) % businessTabs.length;
      else if (event.key === 'ArrowLeft') target = (index + businessTabs.length - 1) % businessTabs.length;
      else if (event.key === 'Home') target = 0;
      else if (event.key === 'End') target = businessTabs.length - 1;
      else return;
      event.preventDefault(); setActiveTab(businessTabs[target][0]); document.getElementById(`${tabId}-tab-${businessTabs[target][0]}`)?.focus();
    }}>{label}</button>)}</div>}
    {id && canvas && !error && <div hidden={pending}><CanvasAiPanel compact triggerTarget={`${tabId}-ai-action`} token={session.accessToken} canvas={canvas} onExpired={onExpired} onBusyChange={setAiBusy} onSaved={saved => { setCanvas(saved); setNotice("Selected business model suggestions applied."); }} /></div>}
    {notice && <div className="canvas-save-toast" role="status"><span>{notice}</span><button type="button" aria-label="Dismiss notification" onClick={() => setNotice('')}>×</button></div>}
    {pending ? <p className="project-message" role="status">Loading your canvas…</p> : error ? <section className="project-message" role="alert"><p>{error}</p><button className="secondary-action" onClick={() => setRevision(value => value + 1)}>Try again</button></section> : !id ? <>
      {projects?.items.length ? <div className="project-grid">{projects.items.map(item => <a className="workspace-project-card planner-project-link" key={item.id} href={`#/projects/${encodeURIComponent(item.id)}/business-model`}><h2>{item.title}</h2><p className="project-description">{item.ideaDescription}</p><span>Open canvas <ArrowRight size={17} /></span></a>)}</div> : <section className="project-message empty-projects"><span className="empty-projects-icon"><Compass size={28} /></span><h2>Create a project first</h2><p>A business model canvas belongs to your startup project.</p><a className="workspace-button" href="#/projects">Go to My Projects</a></section>}
      {projects && projects.total > projects.pageSize && <nav className="project-pagination" aria-label="Canvas project pagination"><button className="secondary-action" disabled={page === 1} onClick={() => setPage(value => value - 1)}>Previous</button><span>Page {page} of {Math.ceil(projects.total / projects.pageSize)}</span><button className="secondary-action" disabled={page * projects.pageSize >= projects.total} onClick={() => setPage(value => value + 1)}>Next</button></nav>}
    </> : canvas && <>{businessTabs.slice(0, 2).map(([view]) => <div key={view} role="tabpanel" id={`${tabId}-panel-${view}`} aria-labelledby={`${tabId}-tab-${view}`} hidden={activeTab !== view} tabIndex={0}>{activeTab === view && <><div className="canvas-summary"><p><strong>{filled} of 9</strong> sections filled</p><span>{canvas.updatedAt ? `Last saved ${new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(canvas.updatedAt))}` : 'No saved notes yet'}</span><progress max={9} value={filled} aria-label="Canvas sections filled" /><small>Working assumptions · Completion measures saved sections, not business readiness.</small></div>{view === 'canvas' ? <BusinessCanvasView canvas={canvas} disabled={aiBusy} onSelect={key => { setSelectedSection(key); setActiveTab('detailed'); }} /> : <BusinessCanvasDetail canvas={canvas} disabled={aiBusy} onEdit={setEditing} selected={selectedSection} onSelect={setSelectedSection} />}</>}</div>)}</>}
    {canvas && section && <CanvasSectionDialog key={section[0]} token={session.accessToken} canvas={canvas} section={section} onClose={() => setEditing(null)} onExpired={onExpired} onSaved={saved => { setCanvas(saved); setEditing(null); setNotice(`${section[1]} saved.`); }} />}
    {id && project && !pending && !error && <div role="tabpanel" id={`${tabId}-panel-financial`} aria-labelledby={`${tabId}-tab-financial`} hidden={activeTab !== 'financial'} tabIndex={0}><FinancialSimulator key={id} token={session.accessToken} projectId={id} onExpired={onExpired} /></div>}
  </div></ApplicationLayout>;
}
