import { MvpBacklog } from '@/components/MvpBacklog';
import { MvpAiPanel } from '@/components/MvpAiPanel';
import { lazy, Suspense, useEffect, useId, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ListChecks, Plus, Flag, Clock, CheckCircle } from 'lucide-react';
import { ApplicationLayout } from '@/components/ApplicationLayout';
import { FeatureDialog } from '@/components/FeatureDialog';
import { getProject, listProjects, SessionExpiredError, type Project, type ProjectList } from '@/lib/projects';
import { allFeatures, listFeatures, updateFeatureStatus, type Feature } from '@/lib/mvp';
import type { Session } from '@/lib/authentication';
const RiceRanking = lazy(()=>import('@/components/RiceRanking'));
const tabs = [['release','Release Plan'],['backlog','Feature Backlog'],['rice','Prioritization']] as const;
export function MvpPage({ id, session, onLogout, onExpired }: { id?: string; session: Session; onLogout: () => void; onExpired: () => void }) {
  const [activeTab,setActiveTab]=useState<'release'|'backlog'|'rice'>('release'); const tabId=useId();
  const [sort, setSort] = useState<'created' | 'rice'>('rice');
  const [project, setProject] = useState<Project | null>(null); const [projects, setProjects] = useState<ProjectList | null>(null);
  const [data, setData] = useState<Feature[] | null>(null); const [page, setPage] = useState(1); const [revision, setRevision] = useState(0);
  const [pending, setPending] = useState(true); const [error, setError] = useState(''); const [notice, setNotice] = useState('');
  const [dialog, setDialog] = useState<{ feature?: Feature; deleting?: boolean } | null>(null);
  useEffect(() => {
    const abort = new AbortController(); setPending(true); setError('');
    (async () => {
      if (!id) { const result = await listProjects(session.accessToken, page, abort.signal); if (!abort.signal.aborted) setProjects(result); }
      else { const [brief, result] = await Promise.all([getProject(session.accessToken, id, abort.signal), allFeatures(session.accessToken, id, abort.signal, sort, listFeatures)]); if (!abort.signal.aborted) { setProject(brief); setData(result); } }
    })().catch(failure => { if (abort.signal.aborted) return; if (failure instanceof SessionExpiredError) onExpired(); else setError(failure instanceof Error ? failure.message : 'Unable to load your planner.'); })
      .finally(() => { if (!abort.signal.aborted) setPending(false); });
    return () => abort.abort();
  }, [id, session.accessToken, page, revision, onExpired, sort]);
  const [statusPending,setStatusPending]=useState<string | null>(null),[statusError,setStatusError]=useState(''); const statusBusy=useRef(false);
  async function changeStatus(feature: Feature, status: Feature['status']) {
   if(!id || statusBusy.current) return;
   statusBusy.current=true;setStatusPending(feature.id);setStatusError('');
   try { const saved=await updateFeatureStatus(session.accessToken,id,feature.id,status);setData(current=>current?.map(f=>f.id===saved.id?saved:f) ?? null);setNotice('Feature status saved.'); }
   catch(failure) {if(failure instanceof SessionExpiredError) onExpired();else setStatusError(failure instanceof Error?failure.message:'Unable to update status. Please try again.');}
   finally {statusBusy.current=false;setStatusPending(null);}
  }
  const total = !id ? projects?.total : undefined, size = projects?.pageSize;
  const completed=data?.filter(feature=>feature.status==='done').length ?? 0;
  const completion=data?.length ? Math.round(completed/data.length*100) : 0;
  return <ApplicationLayout user={session.user} onLogout={onLogout}><div className="mvp-workspace">
    {id && <a className="all-projects-link" href={`#/projects/${encodeURIComponent(id)}`}><ArrowLeft size={18} />Project overview</a>}
    <header className="projects-heading mvp-workspace-heading"><div><h1>MVP Planner</h1><p>{id ? project?.title ?? 'Plan your first release.' : 'Choose a project and turn your idea into a focused first release.'}</p></div>{id && !error && <div className="mvp-heading-actions"><button className="secondary-action" disabled={pending} onClick={() => setDialog({})}><Plus size={19} />Add Feature</button><div id={`${tabId}-ai-action`}/></div>}</header>
    {id && data && !error && <dl className="mvp-workspace-metrics mvp-workspace-metrics--compact">{[[ListChecks,'Total saved features',data.length],[Flag,'Must-have features',data.filter(f=>f.priority==='must_have').length],[Clock,'Features in progress',data.filter(f=>f.status==='in_progress').length],[CheckCircle,'Completed features',`${completed} / ${data.length}`]].map(([Icon,label,value])=>{const MetricIcon=Icon as typeof ListChecks;return <div key={String(label)}><MetricIcon size={19} aria-hidden="true"/><dt>{String(label)}</dt><dd>{String(value)}{label==='Completed features' && <small>{completion}%</small>}</dd>{label==='Completed features' && <><div className="mvp-completion-track" role="progressbar" aria-label="Development completion" aria-valuemin={0} aria-valuemax={100} aria-valuenow={completion}><span style={{width:`${completion}%`}}/></div></>}</div>;})}</dl>}
    {id && project && !error && <div className="mvp-workspace-tabs" role="tablist" aria-label="MVP workspace sections">{tabs.map(([key,label],index)=><button key={key} type="button" role="tab" id={`${tabId}-${key}`} aria-controls={`${tabId}-panel-${key}`} aria-selected={activeTab===key} tabIndex={activeTab===key?0:-1} onClick={()=>setActiveTab(key)} onKeyDown={event=>{let next=index;if(event.key==='ArrowRight')next=(index+1)%3;else if(event.key==='ArrowLeft')next=(index+2)%3;else if(event.key==='Home')next=0;else if(event.key==='End')next=2;else return;event.preventDefault();setActiveTab(tabs[next][0]);document.getElementById(`${tabId}-${tabs[next][0]}`)?.focus();}}>{label}</button>)}</div>}
    {id && project && !error && <div className="mvp-plan-host"><MvpAiPanel compact triggerTarget={`${tabId}-ai-action`} showPlan={activeTab==='release'} token={session.accessToken} projectId={id} onExpired={onExpired} onApplied={message => { setNotice(message); setPage(1); setRevision(value => value + 1); }} /></div>}
    {notice && <p className="account-success" role="status">{notice}</p>}
    {pending ? <p className="project-message" role="status">Loading your planner…</p> : error ? <section className="project-message" role="alert"><p>{error}</p><button className="secondary-action" onClick={() => setRevision(value => value + 1)}>Try again</button></section> : !id ? <>
      {projects?.items.length ? <div className="project-grid">{projects.items.map(item => <a className="workspace-project-card planner-project-link" key={item.id} href={`#/projects/${encodeURIComponent(item.id)}/mvp`}><h2>{item.title}</h2><p className="project-description">{item.ideaDescription}</p><span>Open planner <ArrowRight size={17} /></span></a>)}</div> : <section className="project-message empty-projects"><span className="empty-projects-icon"><ListChecks size={28} /></span><h2>Create a project first</h2><p>Your MVP features belong to a startup project.</p><a className="workspace-button" href="#/projects">Go to My Projects</a></section>}
    </> : data && <>
      <div role="tabpanel" id={`${tabId}-panel-release`} aria-labelledby={`${tabId}-release`} hidden={activeTab!=='release'} tabIndex={0}><p className="account-help">Release scope contains planning suggestions. Only applied features appear in the saved backlog.</p></div>
      {(['backlog','rice'] as const).map(view=><div key={view} role="tabpanel" id={`${tabId}-panel-${view}`} aria-labelledby={`${tabId}-${view}`} hidden={activeTab!==view} tabIndex={0}>{activeTab===view && <>
      <div className="rice-toolbar"><div><h2>{view==='rice'?'Feature prioritization':'Saved feature backlog'}</h2><p>{data.length} saved features · {completed} marked Done. Manual priorities and statuses stay under your control.</p></div>{view==='rice' && <label>Sort features<select value={sort} onChange={event=>setSort(event.target.value as 'created'|'rice')}><option value="created">Date added</option><option value="rice">RICE score: highest first</option></select></label>}</div>
      {view==='rice' && <section className="mvp-rice-guide" aria-label="About RICE prioritization"><h3>Compare impact against effort</h3><p>RICE = (Reach × Impact × Confidence ÷ 100) ÷ Effort</p><dl><div><dt>Reach</dt><dd>Customers affected per quarter.</dd></div><div><dt>Impact</dt><dd>Benefit for each customer: 0.25 to 3.</dd></div><div><dt>Confidence</dt><dd>Confidence in your estimates: 0–100%.</dd></div><div><dt>Effort</dt><dd>Total team work in person-months.</dd></div></dl><p className="account-help">Use Edit beside a feature to add or refine estimates. Scores guide discussion; they do not change your manual priority. Missing estimates are unscored, not zero.</p></section>}{data.length ? <>{view==='rice' && <Suspense fallback={<p role="status">Loading ranking chart…</p>}><RiceRanking features={data}/></Suspense>}{statusError && <p role="alert" className="workspace-error">{statusError}</p>}{statusPending && <p role="status" className="account-help">Saving feature status…</p>}<MvpBacklog onStatus={view==='backlog'?changeStatus:undefined} statusPending={statusPending} features={data} prioritization={view==='rice'} onEdit={feature=>setDialog({feature})} onDelete={feature=>setDialog({feature,deleting:true})}/></> : <section className="project-message empty-projects"><h2>Start with one essential feature</h2><p>Add a feature, choose its priority, and track its status.</p><button className="workspace-button" onClick={()=>setDialog({})}><Plus size={18}/>Add Your First Feature</button></section>}
      </>}</div>)}
    </>}

    {!pending && !error && total !== undefined && size && total > size && <nav className="project-pagination" aria-label="Planner pagination"><button className="secondary-action" disabled={page === 1} onClick={() => setPage(value => value - 1)}>Previous</button><span>Page {page} of {Math.ceil(total / size)}</span><button className="secondary-action" disabled={page * size >= total} onClick={() => setPage(value => value + 1)}>Next</button></nav>}
    {id && dialog && <FeatureDialog token={session.accessToken} projectId={id} {...dialog} onClose={() => setDialog(null)} onExpired={onExpired} onSaved={() => { setNotice(dialog.deleting ? 'Feature deleted.' : 'Feature saved.'); setDialog(null); setRevision(value => value + 1); }} />}
  </div></ApplicationLayout>;
}
