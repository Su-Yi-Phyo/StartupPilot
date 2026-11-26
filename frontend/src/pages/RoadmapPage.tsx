import { FeatureDetails } from '@/components/MvpBacklog';
import { RoadmapAiPanel } from '@/components/RoadmapAiPanel';
import { useEffect, useId, useState } from 'react';
import { ArrowLeft, ArrowRight, CalendarDays, GitBranch, Pencil, Plus, Trash2, Flag, ListChecks, BarChart3 } from 'lucide-react';
import { ApplicationLayout } from '@/components/ApplicationLayout';
import { MilestoneDialog } from '@/components/MilestoneDialog';
import { getProject, listProjects, SessionExpiredError, type Project, type ProjectList } from '@/lib/projects';
import { allMilestones, listMilestones, type Milestone } from '@/lib/roadmap';
import { allFeatures, listFeatures, type Feature, statuses } from '@/lib/mvp';
import type { Session } from '@/lib/authentication';
const dayNumber=(date:string)=>Date.parse(`${date}T00:00:00Z`)/86400000;
function ScheduleTimeline({milestones,selectedId,onSelect,today}:{milestones:Milestone[];selectedId?:string;onSelect:(id:string)=>void;today:string}) {
 const scheduled=milestones.filter(m=>m.startDate || m.targetDate);
 if(!scheduled.length) return <p>No target dates set yet. Schedule a milestone to begin your timeline.</p>;
 const allDates=scheduled.flatMap(m=>[m.startDate,m.targetDate].filter((d):d is string=>!!d));
 const min=Math.min(...allDates.map(dayNumber)),max=Math.max(...allDates.map(dayNumber)),span=max-min+1;
 const ticks:number[]=[min];
 if(span<=70) {for(let d=min+7;d<=max;d+=7) ticks.push(d);}
 else {const cursor=new Date(min*86400000);cursor.setUTCDate(1);cursor.setUTCMonth(cursor.getUTCMonth()+1);const step=Math.max(1,Math.ceil(span/365));while(cursor.getTime()/86400000<=max){ticks.push(cursor.getTime()/86400000);cursor.setUTCMonth(cursor.getUTCMonth()+step);}}
 const format=(d:number)=>new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(d*86400000));
 const todayValue=dayNumber(today);
 return <div className="roadmap-schedule-scroll"><div className="roadmap-schedule-grid" style={{minWidth:Math.max(760,ticks.length*100+260)}}><div className="roadmap-schedule-axis"><span>Milestone</span><div>{ticks.map(d=><time key={d} style={{left:`${(d-min)/span*100}%`}}>{format(d)}</time>)}</div></div>{scheduled.map(m=>{
  const start=dayNumber(m.startDate || m.targetDate!),end=dayNumber(m.targetDate || m.startDate!); const full=!!m.startDate && !!m.targetDate;
  return <div className="roadmap-schedule-row" key={m.id}><button className="roadmap-feature-link" onClick={()=>onSelect(m.id)}>{m.title}<small>{m.startDate ?? 'Start unset'} → {m.targetDate ?? 'Target unset'} · {m.progressPercent}% features done</small></button><div className="roadmap-schedule-lane">{todayValue>=min && todayValue<=max && <span className="roadmap-today" style={{left:`${(todayValue-min)/span*100}%`}} title={`Today: ${today}`} aria-label={`Today: ${today}`}/>}<button className={`roadmap-schedule-bar ${full?'':'is-marker'}`} aria-label={`${m.title}: ${m.startDate ?? 'start unset'} to ${m.targetDate ?? 'target unset'}, ${full ? `${end-start+1} calendar days` : 'duration unknown'}`} aria-pressed={selectedId===m.id} onClick={()=>onSelect(m.id)} style={{left:`${(start-min)/span*100}%`,width:full?`${(end-start+1)/span*100}%`:undefined}}>{full ? `${end-start+1} days` : '◆'}</button></div></div>;
 })}</div></div>;
}
export function RoadmapPage({ id, session, onLogout, onExpired }: { id?: string; session: Session; onLogout: () => void; onExpired: () => void }) {
  const [project, setProject] = useState<Project | null>(null); const [projects, setProjects] = useState<ProjectList | null>(null);
  const [data, setData] = useState<Milestone[] | null>(null); const [page, setPage] = useState(1); const [revision, setRevision] = useState(0);
  const [pending, setPending] = useState(true); const [error, setError] = useState(''); const [notice, setNotice] = useState('');
  const [dialog, setDialog] = useState<{ milestone?: Milestone; deleting?: boolean } | null>(null);
  const [view,setView]=useState<'sequence'|'dates'>('sequence'),[featureId,setFeatureId]=useState<string|null>(null);
  const [features, setFeatures] = useState<Feature[]>([]);
  const [tab, setTab] = useState('overview'), [selectedId, setSelectedId] = useState<string | null>(null); const tabId = useId();
  const tabs = [['overview', 'Timeline'], ['milestones', 'Milestones'], ['notes', 'Planning Notes']];
  useEffect(() => {
    const abort = new AbortController(); setPending(true); setError('');
    (async () => {
      if (!id) { const result = await listProjects(session.accessToken, page, abort.signal); if (!abort.signal.aborted) setProjects(result); }
      else { const [brief, result, backlog] = await Promise.all([getProject(session.accessToken, id, abort.signal), allMilestones(session.accessToken, id, abort.signal, listMilestones), allFeatures(session.accessToken, id, abort.signal, 'created', listFeatures)]); if (!abort.signal.aborted) { setProject(brief); setData(result); setFeatures(backlog); } }
    })().catch(failure => { if (abort.signal.aborted) return; if (failure instanceof SessionExpiredError) onExpired(); else setError(failure instanceof Error ? failure.message : 'Unable to load your roadmap.'); })
      .finally(() => { if (!abort.signal.aborted) setPending(false); });
    return () => abort.abort();
  }, [id, session.accessToken, page, revision, onExpired]);
  const total = !id ? projects?.total : undefined; const size = projects?.pageSize;
  const assigned = new Map((data ?? []).flatMap(m => m.features).map(f => [f.id, f]));
  const unassigned = features.filter(f => !assigned.has(f.id));
  const completion = assigned.size ? Math.round([...assigned.values()].filter(f => f.status === 'done').length / assigned.size * 100) : 0;
  const selected = data?.find(m => m.id === selectedId) ?? data?.[0];
  function actions(m: Milestone) { return <div className="feature-actions"><button className="icon-button" aria-label={`Edit ${m.title}`} onClick={() => setDialog({ milestone: m })}><Pencil size={16}/></button><button className="icon-button" aria-label={`Delete ${m.title}`} onClick={() => setDialog({ milestone: m, deleting: true })}><Trash2 size={16}/></button></div>; }
  function date(m: Milestone) { return <span className="milestone-date"><CalendarDays size={15} aria-hidden="true"/>{m.targetDate ? <time dateTime={m.targetDate}>{new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(`${m.targetDate}T00:00:00`))}</time> : 'Not scheduled'}{m.targetDate && m.targetDate < today && m.status !== 'done' && <span className="milestone-overdue">Overdue</span>}</span>; }
  function progress(m: Milestone) { return <><div className="milestone-progress-label"><span>{m.completedFeatures}/{m.features.length} features done</span><strong>{m.progressPercent}%</strong></div><div className="project-progress-track" role="progressbar" aria-label={`Feature completion for ${m.title}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={m.progressPercent}><span style={{ width: `${m.progressPercent}%` }}/></div></>; }
  function details(m: Milestone) { return <><h3>Assigned features</h3>{m.features.length ? <ul className="milestone-assigned-features">{m.features.map(f => <li key={f.id}><button className="roadmap-feature-link" onClick={()=>setFeatureId(f.id)}>{f.title}</button><small>{statuses[f.status]}</small></li>)}</ul> : <p className="account-help">No features assigned. Edit this milestone to link features from your MVP plan.</p>}<section className="roadmap-deliverable"><h3>Deliverable and validation checkpoint</h3><p className="brief-description">{m.description || 'No deliverable or checkpoint recorded.'}</p><p className="account-help">Saved together in the milestone description. Dependencies are not recorded separately. Target date is the milestone end date when a start date is set.</p></section></>; }

  function selectedDetails(m:Milestone) {return <section className="overview-panel roadmap-selected"><div className="feature-card-heading"><div><small className="mvp-plan-eyebrow">SELECTED MILESTONE · {(data ?? []).indexOf(m)+1}</small><h2>{m.title}</h2>{date(m)}{m.startDate && <span className="account-help">Start date: <time dateTime={m.startDate}>{m.startDate}</time></span>}<span className="industry-badge">{statuses[m.status]}</span></div>{actions(m)}</div>{!m.targetDate && <button className="secondary-action" onClick={()=>setDialog({milestone:m})}>Schedule milestone</button>}{progress(m)}{details(m)}</section>;}


  const now = new Date(); const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  return <ApplicationLayout user={session.user} onLogout={onLogout}><div className="roadmap-workspace">
    {id && <a className="all-projects-link" href={`#/projects/${encodeURIComponent(id)}`}><ArrowLeft size={18} />Project overview</a>}
    <header className="projects-heading roadmap-heading"><div><h1>Roadmap</h1><p>{id ? project?.title ?? 'Plan your next milestone.' : 'Choose a project and map the path to your first release.'}</p></div>{id && !error && <div className="roadmap-heading-actions"><button className="secondary-action" disabled={pending} onClick={() => setDialog({})}><Plus size={19} />Add Milestone</button><div id={`${tabId}-ai-action`}/></div>}</header>
    {id && data && !pending && !error && <dl className="mvp-workspace-metrics roadmap-metrics">{[
      [Flag,'Total milestones',data.length,`${data.filter(m=>m.status==='done').length} completed`],
      [ListChecks,'Feature coverage',`${assigned.size} / ${features.length}`,`${unassigned.length} unassigned features`],
      [BarChart3,'Assigned-feature completion',`${completion}%`,`${[...assigned.values()].filter(f=>f.status==='done').length} of ${assigned.size} assigned features done`],
      [CalendarDays,'Scheduling',`${data.filter(m=>m.targetDate && m.startDate).length} / ${data.length}`,`${data.filter(m=>!!m.targetDate !== !!m.startDate).length} partial · ${data.filter(m=>!m.targetDate && !m.startDate).length} undated`]
    ].map(([Icon,label,value,description])=>{const MetricIcon=Icon as typeof Flag;return <div key={String(label)}><MetricIcon size={18} aria-hidden="true"/><dt>{String(label)}</dt><dd>{String(value)}</dd><small>{String(description)}</small></div>;})}</dl>}

    {id && project && !error && <div className="mvp-workspace-tabs" role="tablist" aria-label="Roadmap workspace sections">{tabs.map(([key,label],index) => <button key={key} role="tab" id={`${tabId}-${key}`} aria-controls={`${tabId}-panel-${key}`} aria-selected={tab === key} tabIndex={tab === key ? 0 : -1} onClick={() => setTab(key)} onKeyDown={event => { let next = index; if(event.key === 'ArrowRight') next = (index + 1) % 3; else if(event.key === 'ArrowLeft') next = (index + 2) % 3; else if(event.key === 'Home') next = 0; else if(event.key === 'End') next = 2; else return; event.preventDefault(); setTab(tabs[next][0]); document.getElementById(`${tabId}-${tabs[next][0]}`)?.focus(); }}>{label}</button>)}</div>}
    {id && project && !error && <RoadmapAiPanel compact triggerTarget={`${tabId}-ai-action`} showNotes={tab === 'notes'} token={session.accessToken} projectId={id} onExpired={onExpired} onApplied={message => { setNotice(message); setRevision(v => v + 1); }} />}

    {notice && <p className="account-success" role="status">{notice}</p>}
    {pending ? <p className="project-message" role="status">Loading your roadmap…</p> : error ? <section className="project-message" role="alert"><p>{error}</p><button className="secondary-action" onClick={() => setRevision(value => value + 1)}>Try again</button></section> : !id ? <>
      {projects?.items.length ? <div className="project-grid">{projects.items.map(item => <a className="workspace-project-card planner-project-link" key={item.id} href={`#/projects/${encodeURIComponent(item.id)}/roadmap`}><h2>{item.title}</h2><p className="project-description">{item.ideaDescription}</p><span>Open roadmap <ArrowRight size={17} /></span></a>)}</div> : <section className="project-message empty-projects"><span className="empty-projects-icon"><GitBranch size={28} /></span><h2>Create a project first</h2><p>Your roadmap milestones belong to a startup project.</p><a className="workspace-button" href="#/projects">Go to My Projects</a></section>}
    </> : data && <>
      <div role="tabpanel" id={`${tabId}-panel-overview`} aria-labelledby={`${tabId}-overview`} hidden={tab !== 'overview'} tabIndex={0}>
      <div className="roadmap-intro"><div><h2>Development roadmap</h2><p>Suggested order, not enforced dependencies. Dated milestones appear chronologically; undated milestones retain their saved sequence.</p></div><a className="secondary-action" href={`#/projects/${encodeURIComponent(id)}/mvp`}>Manage MVP features <ArrowRight size={16}/></a></div>
      {data.length > 0 && <div className="roadmap-view-switch" role="group" aria-label="Roadmap visualization"><button className="secondary-action" aria-pressed={view==='sequence'} onClick={()=>setView('sequence')}>Sequence</button><button className="secondary-action" aria-pressed={view==='dates'} onClick={()=>setView('dates')}>Target-date timeline</button></div>}
      {data.length ? <>{view==='sequence' ? <ol className="roadmap-sequence" aria-label="Project milestones">{data.map((m,i) => <li key={m.id}><button className="roadmap-sequence-card" aria-label={`Select milestone ${i+1}: ${m.title}`} aria-pressed={selected?.id === m.id} onClick={() => setSelectedId(m.id)}><span className="roadmap-step">{i+1}</span><strong>{m.title}</strong>{date(m)}{m.startDate && <span className="account-help">Start date: <time dateTime={m.startDate}>{m.startDate}</time></span>}<span className="industry-badge">{statuses[m.status]}</span><span>{m.completedFeatures}/{m.features.length} features done · {m.progressPercent}%</span><span className="roadmap-mini-track" aria-hidden="true"><span style={{width:`${m.progressPercent}%`}}/></span></button></li>)}</ol>
      : <section className="roadmap-date-view" aria-label="Saved target dates"><p className="account-help">Bars use saved start and target dates, inclusive of both dates. Markers indicate a single saved date with unknown duration. Milestones may overlap; these are calendar schedules, not effort estimates.</p><ScheduleTimeline milestones={data} selectedId={selected?.id} onSelect={setSelectedId} today={today}/><h3>Unscheduled milestones</h3>{data.filter(m=>!m.targetDate && !m.startDate).length ? <ul className="roadmap-unscheduled">{data.filter(m=>!m.targetDate && !m.startDate).map(m=><li key={m.id}><button className="roadmap-feature-link" onClick={()=>setSelectedId(m.id)}>{m.title}</button><button className="secondary-action" aria-label={`Schedule ${m.title}`} onClick={()=>setDialog({milestone:m})}>Schedule</button></li>)}</ul> : <p className="account-help">Every milestone has at least one saved date.</p>}</section>}
      {selected && selectedDetails(selected)}
      </> : <section className="project-message empty-projects"><h2>Give your next goal a milestone</h2><p>Set a target date and link the MVP features that support it.</p><button className="workspace-button" onClick={() => setDialog({})}><Plus size={19}/>Add Your First Milestone</button></section>}
      </div>
      <div role="tabpanel" id={`${tabId}-panel-milestones`} aria-labelledby={`${tabId}-milestones`} hidden={tab !== 'milestones'} tabIndex={0}>
        {data.length > 0 && <div className="roadmap-master-detail"><nav aria-label="Milestone navigation">{data.map((m,i)=><button key={m.id} aria-current={selected?.id===m.id?'true':undefined} onClick={()=>setSelectedId(m.id)}><small>Milestone {i+1}</small><strong>{m.title}</strong><span>{m.features.length} assigned · {statuses[m.status]}</span><span>{m.progressPercent}% features done</span></button>)}</nav>{selected && selectedDetails(selected)}</div>}
        {!data.length && <p className="account-help">No milestones yet. Add a milestone to organize your saved features.</p>}
        <section className="overview-panel roadmap-unassigned"><div className="feature-card-heading"><div><h2>Unassigned MVP features</h2><p className="account-help">{unassigned.length} saved features are not linked to any milestone.</p></div><button className="secondary-action" onClick={() => setDialog({})}>Assign in new milestone</button></div>{unassigned.length > 0 && <ul className="milestone-assigned-features">{unassigned.map(f => <li key={f.id}><button className="roadmap-feature-link" onClick={()=>setFeatureId(f.id)}>{f.title}</button><small>{statuses[f.status]}</small></li>)}</ul>}<p className="account-help">To assign to an existing milestone, use its Edit action. Features may support multiple milestones.</p></section>
      </div>
      <div role="tabpanel" id={`${tabId}-panel-notes`} aria-labelledby={`${tabId}-notes`} hidden={tab !== 'notes'} tabIndex={0}><p className="account-help">Editing planning notes preserves current milestones. Adding milestones requires explicit selection in the review dialog.</p></div>
      <p className="account-help">Milestone status is set by you. Feature completion comes from the MVP Planner. Summary metrics count each assigned feature once.</p>
    </>}
    {!pending && !error && total !== undefined && size && total > size && <nav className="project-pagination" aria-label="Roadmap pagination"><button className="secondary-action" disabled={page === 1} onClick={() => setPage(value => value - 1)}>Previous</button><span>Page {page} of {Math.ceil(total / size)}</span><button className="secondary-action" disabled={page * size >= total} onClick={() => setPage(value => value + 1)}>Next</button></nav>}
    {featureId && features.find(f=>f.id===featureId) && <FeatureDetails feature={features.find(f=>f.id===featureId)!} onClose={()=>setFeatureId(null)}/>}
    {id && dialog && <MilestoneDialog token={session.accessToken} projectId={id} {...dialog} onClose={() => setDialog(null)} onExpired={onExpired} onSaved={() => { setNotice(dialog.deleting ? 'Milestone deleted. MVP features were kept.' : 'Milestone saved.'); setDialog(null); setRevision(value => value + 1); }} />}
  </div></ApplicationLayout>;
}
