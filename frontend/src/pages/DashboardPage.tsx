import { useEffect, useState, type CSSProperties } from 'react';
import { Activity, ArrowRight, BadgeCheck, CheckCheck, CircleDashed, Clock3, FolderKanban, Plus, RefreshCw, Rocket, Sparkles, TrendingUp, X } from 'lucide-react';
import { ApplicationLayout } from '@/components/ApplicationLayout';
import { PlanningProgress } from '@/components/PlanningProgress';
import { ProjectWizard } from '@/components/ProjectWizard';
import { getEvaluationHistory, type EvaluationHistory } from '@/lib/validation';
import { getProjectOverview, getProjectSummary, listProjects, projectStatuses, SessionExpiredError, type Project, type ProjectOverview, type ProjectSummary } from '@/lib/projects';
import type { Session } from '@/lib/authentication';

async function listAllProjects(token: string, signal: AbortSignal): Promise<Project[]> {
  const first = await listProjects(token, 1, signal, undefined, 100);
  const projects = [...first.items];
  const pages = Math.ceil(first.total / first.pageSize);
  for (let page = 2; page <= pages; page++) {
    const next = await listProjects(token, page, signal, undefined, 100);
    if (signal.aborted) return [];
    if (next.total !== first.total || next.pageSize !== first.pageSize) throw new Error('Your project list changed while loading. Refresh the dashboard to try again.');
    projects.push(...next.items);
  }
  if (projects.length !== first.total || new Set(projects.map(project => project.id)).size !== first.total) throw new Error('Unable to load your complete project list. Refresh the dashboard to try again.');
  return projects;
}

function ProgressRing({ title, percent, value, caption, tone, missing = false }: { title: string; percent: number; value: string; caption: string; tone: 'purple' | 'teal' | 'blue'; missing?: boolean }) {
  const safePercent = Math.max(0, Math.min(100, percent));
  return <article className={`dashboard-ring-card dashboard-ring-card--${tone}`}>
    <h3>{title}</h3>
    <div className={`dashboard-ring ${missing ? 'is-missing' : ''}`} style={{ '--ring-progress': `${safePercent * 3.6}deg` } as CSSProperties} role={missing ? 'img' : 'progressbar'} aria-label={missing ? `${title}: ${value}` : title} aria-valuemin={missing ? undefined : 0} aria-valuemax={missing ? undefined : 100} aria-valuenow={missing ? undefined : safePercent}>
      <div><strong>{value}</strong>{title === 'Idea score' && !missing && <small>out of 100</small>}</div>
    </div>
    <p>{caption}</p>
  </article>;
}

function date(value: string) { return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)); }
function shortDate(value: string) { return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value)); }
function projectStatus(project: Project) { return projectStatuses[project.status ?? 'draft']; }

function ScoreTrend({ overview, history, projectId }: { overview: ProjectOverview; history: EvaluationHistory; projectId: string }) {
  const latest = history.latest;
  const points = [...(history.initial ? [history.initial] : []), ...history.items].filter((point, index, all) => all.findIndex(other => other.id === point.id) === index).sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  const times = points.map(point => new Date(point.createdAt).getTime());
  const min = Math.min(...times), max = Math.max(...times), range = max - min;
  const x = (point: typeof points[number], index: number) => points.length === 1 ? 310 : range ? 48 + (new Date(point.createdAt).getTime() - min) / range * 520 : 48 + index * 520 / (points.length - 1);
  const y = (score: number) => 190 - score * 1.6;
  return <section className="dashboard-panel dashboard-trend" aria-labelledby="dashboard-trend-heading">
    <header><div><h2 id="dashboard-trend-heading">Idea score trend</h2><p>Saved AI assessments for this project</p></div><TrendingUp size={20} aria-hidden="true" /></header>
    {latest ? <>
      <div className="dashboard-score-summary"><strong>{latest.overallScore}<small>/100</small></strong><div><p>Latest evaluation · {date(latest.createdAt)}</p></div></div>
      {overview.metrics.evaluationStale && <p className="dashboard-stale" role="status">The project brief has changed since this evaluation. Its score and recommendations refer to the earlier brief.</p>}
      {points.length > 1 ? <div className="dashboard-score-chart"><svg viewBox="0 0 600 220" role="img" aria-label={`Saved idea score trend for ${overview.project.title}`}>
        {[0, 25, 50, 75, 100].map(score => <g key={score}><line x1="40" x2="580" y1={y(score)} y2={y(score)} stroke="currentColor" opacity=".15" strokeDasharray="4 4" /><text x="7" y={y(score) + 4} fill="currentColor" fontSize="12">{score}</text></g>)}
        <polyline fill="none" stroke="var(--workspace-accent)" strokeWidth="3" points={points.map((point, index) => `${x(point, index)},${y(point.score)}`).join(' ')} />
        {points.map((point, index) => <circle key={point.id} cx={x(point, index)} cy={y(point.score)} r="5" fill="var(--workspace-accent)" tabIndex={0} aria-label={`${date(point.createdAt)}: ${point.score} out of 100`}><title>{date(point.createdAt)}: {point.score}/100</title></circle>)}
        <text x="40" y="215" fill="currentColor" fontSize="12">{shortDate(points[0].createdAt)}</text><text x="490" y="215" fill="currentColor" fontSize="12">{shortDate(points[points.length - 1].createdAt)}</text>
      </svg><p className="account-help">Scores assess the submitted brief. They are not a probability of startup success.</p></div> : <p className="dashboard-single-score">Your first evaluation is saved. Another evaluation will make a score trend available.</p>}
      <details className="dashboard-score-history"><summary>Evaluation history ({history.total})</summary><ol>{points.slice().reverse().map(point => <li key={point.id}><time dateTime={point.createdAt}>{date(point.createdAt)}</time><strong>{point.score}/100</strong></li>)}</ol></details>
      <a className="dashboard-insight-link" href={`#/projects/${encodeURIComponent(projectId)}/validation`}>Open evaluation history <ArrowRight size={16} aria-hidden="true" /></a>
    </> : <div className="dashboard-unavailable"><span className="empty-projects-icon"><TrendingUp size={25} aria-hidden="true" /></span><h3>No evaluation yet</h3><p>Save an idea evaluation to track its assessment score over time.</p><a className="dashboard-insight-link" href={`#/projects/${encodeURIComponent(projectId)}/validation`}>Evaluate this idea <ArrowRight size={16} aria-hidden="true" /></a></div>}
  </section>;
}

function DevelopmentOverview({ overview, projectId }: { overview: ProjectOverview; projectId: string }) {
  const { featureCount, inProgressFeatures, completedFeatures, milestoneCount, completedMilestones } = overview.metrics;
  const todo = Math.max(0, featureCount - inProgressFeatures - completedFeatures);
  const inProgressPercent = featureCount ? inProgressFeatures / featureCount * 100 : 0;
  const donePercent = featureCount ? completedFeatures / featureCount * 100 : 0;
  const milestonePercent = milestoneCount ? Math.round(completedMilestones / milestoneCount * 100) : 0;
  return <section className="dashboard-panel dashboard-development" aria-labelledby="development-heading">
    <header><div><h2 id="development-heading">Development overview</h2><p>Saved MVP feature and milestone status</p></div><Activity size={20} aria-hidden="true" /></header>
    <div className="dashboard-development-main">
      <div className={`dashboard-feature-donut ${featureCount ? '' : 'is-empty'}`} style={{ '--feature-progress': `conic-gradient(#747b91 0% ${featureCount ? todo / featureCount * 100 : 0}%, var(--workspace-accent) ${featureCount ? todo / featureCount * 100 : 0}% ${featureCount ? todo / featureCount * 100 + inProgressPercent : 0}%, #28bba4 ${featureCount ? todo / featureCount * 100 + inProgressPercent : 0}% ${featureCount ? todo / featureCount * 100 + inProgressPercent + donePercent : 100}%)` } as CSSProperties} role="img" aria-label={`${featureCount} features: ${todo} to do, ${inProgressFeatures} in progress, ${completedFeatures} done`}>
        <div><strong>{featureCount}</strong><small>Features</small></div>
      </div>
      <ul className="dashboard-feature-legend">
        <li><span className="dashboard-legend-dot is-todo"/>To Do<strong>{todo}</strong></li>
        <li><span className="dashboard-legend-dot is-progress"/>In Progress<strong>{inProgressFeatures}</strong></li>
        <li><span className="dashboard-legend-dot is-done"/>Done<strong>{completedFeatures}</strong></li>
      </ul>
    </div>
    {!featureCount && <p className="dashboard-development-empty">No saved MVP features yet. <a href={`#/projects/${encodeURIComponent(projectId)}/mvp`}>Open MVP Planner</a></p>}
    <div className="dashboard-milestone-progress"><div><span>Milestones</span><strong>{completedMilestones}/{milestoneCount} completed</strong></div><div className="project-progress-track" role="progressbar" aria-label="Milestone completion" aria-valuemin={0} aria-valuemax={100} aria-valuenow={milestonePercent}><span style={{ width: `${milestonePercent}%` }} /></div><a href={`#/projects/${encodeURIComponent(projectId)}/roadmap`}>View roadmap <ArrowRight size={15} aria-hidden="true" /></a></div>
    <a className="dashboard-development-link" href={`#/projects/${encodeURIComponent(projectId)}/mvp`}>Manage MVP features <ArrowRight size={15} aria-hidden="true" /></a>
  </section>;
}

export function DashboardPage({ session, onLogout, onExpired }: { session: Session; onLogout: () => void; onExpired: () => void }) {
  const [data, setData] = useState<ProjectSummary | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [pending, setPending] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [selectedProject, setSelectedProject] = useState('');
  const [overviewSnapshot, setOverviewSnapshot] = useState<ProjectOverview | null>(null);
  const [evaluationSnapshot, setEvaluationSnapshot] = useState<{ projectId: string; history: EvaluationHistory } | null>(null);
  const [projectPending, setProjectPending] = useState(false);
  const [projectError, setProjectError] = useState('');
  const [selectionRevision, setSelectionRevision] = useState(0);
  const [creating, setCreating] = useState(false);
  const [confirmation, setConfirmation] = useState('');
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const firstName = session.user.name.trim().split(/\s+/)[0];

  useEffect(() => {
    const abort = new AbortController(); setPending(true); setError('');
    Promise.all([getProjectSummary(session.accessToken, abort.signal), listAllProjects(session.accessToken, abort.signal)])
      .then(([summary, ownedProjects]) => {
        if (abort.signal.aborted) return;
        setData(summary); setProjects(ownedProjects);
        setSelectedProject(current => ownedProjects.some(project => project.id === current) ? current : ownedProjects[0]?.id ?? '');
      })
      .catch(failure => { if (abort.signal.aborted) return; if (failure instanceof SessionExpiredError) onExpired(); else setError(failure instanceof Error ? failure.message : 'Unable to load your dashboard.'); })
      .finally(() => { if (!abort.signal.aborted) setPending(false); });
    return () => abort.abort();
  }, [session.accessToken, revision, onExpired]);

  useEffect(() => {
    const abort = new AbortController(); setOverviewSnapshot(null); setEvaluationSnapshot(null); setProjectError('');
    if (!selectedProject) { setProjectPending(false); return () => abort.abort(); }
    setProjectPending(true);
    Promise.all([getProjectOverview(session.accessToken, selectedProject, abort.signal), getEvaluationHistory(session.accessToken, selectedProject, abort.signal)])
      .then(([overview, history]) => { if (!abort.signal.aborted) { setOverviewSnapshot(overview); setEvaluationSnapshot({ projectId: selectedProject, history }); } })
      .catch(failure => { if (!abort.signal.aborted) { if (failure instanceof SessionExpiredError) onExpired(); else setProjectError(failure instanceof Error ? failure.message : 'Unable to load this project’s dashboard.'); } })
      .finally(() => { if (!abort.signal.aborted) setProjectPending(false); });
    return () => abort.abort();
  }, [session.accessToken, selectedProject, selectionRevision, onExpired]);

  const selected = projects.find(project => project.id === selectedProject) ?? null;
  const overview = overviewSnapshot?.project.id === selectedProject ? overviewSnapshot : null;
  const selectedHistory = evaluationSnapshot?.projectId === selectedProject ? evaluationSnapshot.history : null;
  const journeyCount = overview?.stages.filter(stage => stage.done).length ?? 0;
  const score = overview?.metrics.ideaScore;
  const development = overview?.metrics;

  return <ApplicationLayout user={session.user} onLogout={onLogout}>
    <header className="projects-heading dashboard-heading"><div><h1>{greeting}, {firstName} <span aria-hidden="true">👋</span></h1><p>Here's how your startups are progressing.</p></div><div className="dashboard-heading-actions"><button className="secondary-action dashboard-refresh" aria-label="Refresh dashboard" title="Refresh dashboard" disabled={pending} onClick={() => { setRevision(value => value + 1); setSelectionRevision(value => value + 1); }}><RefreshCw size={17} aria-hidden="true" /><span>Refresh</span></button><button className="workspace-button" onClick={() => setCreating(true)}><Plus size={18} aria-hidden="true" />New project</button></div></header>
    {confirmation && <div className="workspace-confirmation" role="status"><span>{confirmation}</span><button className="icon-button" aria-label="Dismiss notification" onClick={() => setConfirmation('')}><X size={17} /></button></div>}
    {pending ? <p className="project-message" role="status">Loading your dashboard…</p> : error ? <section className="project-message" role="alert"><p>{error}</p><button className="secondary-action" onClick={() => setRevision(value => value + 1)}>Try again</button></section> : data && <>
      <section className="dashboard-metrics" aria-label="Portfolio statistics">{[
        ['Total projects', data.total, Rocket], ['Draft', data.draft, CircleDashed], ['In progress', data.inProgress, Clock3], ['Completed', data.completed, CheckCheck],
      ].map(([label, value, Icon]) => { const MetricIcon = Icon as typeof Rocket; return <article className="dashboard-metric" key={String(label)}><span className="dashboard-metric-icon"><MetricIcon size={19} aria-hidden="true" /></span><h2>{String(label)}</h2><strong>{String(value)}</strong></article>; })}</section>

      {projects.length ? <>
        <section className="dashboard-project-workspace dashboard-panel" aria-label="Selected project workspace">
          <div className="dashboard-project-workspace-top"><div><span className="dashboard-project-eyebrow">Project workspace</span><label className="sr-only" htmlFor="dashboard-project-select">Choose project</label><select id="dashboard-project-select" value={selectedProject} onChange={event => setSelectedProject(event.target.value)}>{projects.map(project => <option value={project.id} key={project.id}>{project.title}</option>)}</select></div>{selected && <a className="dashboard-open-project" href={`#/projects/${encodeURIComponent(selected.id)}`}>Open project <ArrowRight size={16} aria-hidden="true" /></a>}</div>
          {selected && <div className="dashboard-project-meta"><strong>{selected.title}</strong><span>{selected.industry || 'Uncategorized'} · {projectStatus(selected)}</span></div>}
          {projectPending || !overview || !selectedHistory ? <p className="dashboard-project-loading" role="status">Loading {selected?.title ?? 'project'} insights…</p> : projectError ? <div className="dashboard-project-error" role="alert"><p>{projectError}</p><button className="secondary-action" onClick={() => setSelectionRevision(value => value + 1)}>Retry project insights</button></div> : <div className="dashboard-rings">
            <ProgressRing title="Idea score" percent={score ?? 0} value={score == null ? 'Not evaluated' : String(score)} caption={score == null ? 'No saved evaluation' : overview.metrics.evaluationStale ? 'Saved score · earlier brief' : 'Latest AI evaluation'} tone="purple" missing={score == null} />
            <ProgressRing title="Planning completeness" percent={overview.planningPercent} value={`${overview.planningPercent}%`} caption={`${journeyCount} of ${overview.stages.length} steps complete`} tone="teal" />
            <ProgressRing title="Development progress" percent={overview.metrics.developmentPercent} value={overview.metrics.featureCount ? `${overview.metrics.developmentPercent}%` : 'Not tracked'} caption={overview.metrics.featureCount ? `${overview.metrics.completedFeatures} of ${overview.metrics.featureCount} features done` : 'No saved features'} tone="blue" missing={!overview.metrics.featureCount} />
          </div>}
        </section>

        {projectPending || !overview || !selectedHistory ? projectError ? null : <p className="project-message" role="status">Loading project planning journey…</p> : <>
          <PlanningProgress overview={overview} projectId={selectedProject} />
          <div className="dashboard-insights"><ScoreTrend overview={overview} history={selectedHistory} projectId={selectedProject} /><DevelopmentOverview overview={overview} projectId={selectedProject} /></div>
          <section className="dashboard-panel dashboard-recommendations-panel" aria-labelledby="dashboard-recommendations-heading">
            <header><div><h2 id="dashboard-recommendations-heading">AI recommendations</h2><p>{selectedHistory.latest ? `From the latest saved evaluation · ${date(selectedHistory.latest.createdAt)}` : 'Recommendations from saved AI evaluations'}</p></div><Sparkles size={20} aria-hidden="true" /></header>
            {selectedHistory.latest ? <>
              {overview.metrics.evaluationStale && <p className="dashboard-stale">These recommendations refer to an earlier version of the project brief. Review before acting.</p>}
              <ol className="dashboard-recommendations">{selectedHistory.latest.result.recommendations.map((text, index) => <li key={`${selectedHistory.latest!.id}-${index}`}><details><summary><span>{String(index + 1).padStart(2, '0')}</span><strong>{text.length > 110 ? `${text.slice(0, 110).trimEnd()}…` : text}</strong></summary><p>{text}</p></details></li>)}</ol>
              <a className="dashboard-insight-link" href={`#/projects/${encodeURIComponent(selectedProject)}/validation`}>Review full evaluation <ArrowRight size={16} aria-hidden="true" /></a>
            </> : <div className="dashboard-recommendation-empty"><p>No saved recommendations yet.</p><a className="dashboard-insight-link" href={`#/projects/${encodeURIComponent(selectedProject)}/validation`}>Evaluate this idea <ArrowRight size={16} aria-hidden="true" /></a></div>}
          </section>
        </>}
      </> : <section className="project-message empty-projects"><span className="empty-projects-icon"><FolderKanban size={28} aria-hidden="true" /></span><h2>No startup projects yet.</h2><p>Create your first project to see planning progress and saved insights here.</p><button className="workspace-button" onClick={() => setCreating(true)}><Plus size={18} aria-hidden="true" />Create your first project</button></section>}

      <section aria-labelledby="recent-projects-heading" className="dashboard-recent-section"><header className="dashboard-section-heading"><div><h2 id="recent-projects-heading">Recent projects</h2><p>Recently updated ideas in your portfolio.</p></div><a href="#/projects">View all <ArrowRight size={15} aria-hidden="true" /></a></header>
        {data.recentProjects.length ? <div className="dashboard-project-rows">{data.recentProjects.map(project => <article className="dashboard-project-row" key={project.id}>
          <span className="dashboard-project-row-icon"><Rocket size={18} aria-hidden="true" /></span><div className="dashboard-project-row-name"><strong>{project.title}</strong><span>{project.industry || 'Uncategorized'} · {projectStatus(project)}</span></div>
          <div className="dashboard-project-row-stat"><small>Idea score</small><strong>{project.ideaScore == null ? 'Not evaluated' : `${project.ideaScore}/100`}</strong></div>
          <div className="dashboard-project-row-stat"><small>Development</small><strong>{project.featureCount ? `${project.progressPercent ?? 0}%` : 'Not tracked'}</strong></div>
          <time dateTime={project.updatedAt ?? project.createdAt}>{shortDate(project.updatedAt ?? project.createdAt)}</time><a className="dashboard-row-open" href={`#/projects/${encodeURIComponent(project.id)}`} aria-label={`Open project ${project.title}`}><ArrowRight size={18} aria-hidden="true" /></a>
        </article>)}</div> : <p className="account-help">Your recent projects will appear here as you create them.</p>}
      </section>
    </>}
    {creating && <ProjectWizard token={session.accessToken} onClose={() => setCreating(false)} onExpired={onExpired} onCreated={() => { setCreating(false); setSelectedProject(''); setRevision(value => value + 1); setConfirmation('Project created successfully.'); }} />}
  </ApplicationLayout>;
}
