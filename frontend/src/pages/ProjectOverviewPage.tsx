import { useEffect, useState } from 'react';
import { ArrowLeft, Check, RefreshCw } from 'lucide-react';
import { ApplicationLayout } from '@/components/ApplicationLayout';
import { getProjectOverview, ProjectNotFoundError, SessionExpiredError, type ProjectOverview } from '@/lib/projects';
import type { Session } from '@/lib/authentication';

const tabs = [['Overview', ''], ['Validation', '/validation'], ['Business Model', '/business-model'], ['MVP', '/mvp'], ['Roadmap', '/roadmap']];

export function ProjectOverviewPage({ id, session, onLogout, onExpired }: {
  id: string; session: Session; onLogout: () => void; onExpired: () => void;
}) {
  const [overview, setOverview] = useState<ProjectOverview | null>(null);
  const project = overview?.project;
  const [pending, setPending] = useState(true);
  const [error, setError] = useState('');
  const [notFound, setNotFound] = useState(false);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    setPending(true); setError(''); setNotFound(false); setOverview(null);
    getProjectOverview(session.accessToken, id, abort.signal).then(result => {
      if (!abort.signal.aborted) setOverview(result);
    }).catch(failure => {
      if (abort.signal.aborted) return;
      if (failure instanceof SessionExpiredError) onExpired();
      else { setNotFound(failure instanceof ProjectNotFoundError); setError(failure instanceof Error ? failure.message : 'Unable to load this project.'); }
    }).finally(() => { if (!abort.signal.aborted) setPending(false); });
    return () => abort.abort();
  }, [id, session.accessToken, onExpired, revision]);

  return <ApplicationLayout user={session.user} onLogout={onLogout}>
    <a className="all-projects-link" href="#/projects"><ArrowLeft size={18} aria-hidden="true" />All projects</a>
    {pending ? <p className="project-message" role="status">Loading project…</p> : error ? <section role="alert" className="project-message"><h1>{notFound ? 'Project not found' : 'Unable to load project'}</h1><p>{error}</p>{!notFound && <button className="secondary-action" onClick={() => setRevision(value => value + 1)}>Try again</button>}</section> : project && overview && <>
      <header className="overview-heading"><h1>{project.title}</h1>{project.industry && <span className="industry-badge">{project.industry}</span>}<button className="secondary-action overview-refresh" onClick={() => setRevision(v => v + 1)}><RefreshCw size={16} />Refresh overview</button></header>
      <div className="overview-metrics">{[
        ['Idea Score', overview.metrics.ideaScore === null ? 'Not evaluated' : `${overview.metrics.ideaScore}/100`, overview.metrics.evaluationStale ? 'Based on an earlier brief — re-evaluate' : 'Latest saved evaluation'],
        ['Business Model', `${overview.metrics.canvasSections}/9`, 'Saved canvas sections filled'],
        ['MVP Scope', `${overview.metrics.featureCount} features`, 'Saved features in your first-release plan'],
        ['Development Progress', `${overview.metrics.developmentPercent}%`, `${overview.metrics.completedFeatures} of ${overview.metrics.featureCount} features Done`],
      ].map(([label, value, detail]) => <dl className="overview-metric" key={label}><dt>{label}</dt><dd>{value}</dd><small className="overview-metric-detail">{detail}</small></dl>)}</div>
      <nav className="overview-tabs" aria-label="Project sections">{tabs.map(([label, route]) => <a key={label} aria-current={route === '' ? 'page' : undefined} href={`#/projects/${encodeURIComponent(id)}${route}`}>{label}</a>)}</nav>
      <div className="overview-grid"><div>
        <section className="overview-panel"><div className="overview-progress-heading"><h2>Planning completeness</h2><strong>{overview.planningPercent}%</strong></div><p className="overview-muted">{overview.stages.filter(s => s.done).length} of {overview.stages.length} planning stages recorded. This measures saved planning work, not business success or implementation completion.</p><div className="project-progress-track" role="progressbar" aria-label="Planning stages recorded" aria-valuemin={0} aria-valuemax={100} aria-valuenow={overview.planningPercent}><span style={{ width: `${overview.planningPercent}%` }} /></div><ol className="project-stages">{overview.stages.map((stage, index) => <li key={stage.label} className={stage.done ? 'stage-complete' : ''}><span>{stage.done ? <Check size={15} aria-hidden="true" /> : index + 1}</span><a href={`#/projects/${encodeURIComponent(id)}${stage.route}`}><strong>{stage.label}</strong><small>{stage.detail}</small></a></li>)}</ol></section>
        <section className="overview-panel startup-brief"><h2>Startup brief</h2><p className="brief-description">{project.ideaDescription}</p><dl>{[
          ['Business Idea', project.ideaDescription], ['Problem Statement', project.problemStatement], ['Target Customers', project.targetCustomers], ['Proposed Solution', project.proposedSolution], ['Innovation', project.innovation],
        ].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || 'Not provided'}</dd></div>)}</dl></section>
      </div><aside>
        <section className="overview-panel"><h2>Next best step</h2><p className="overview-muted">{overview.nextStep.detail}</p><a className="workspace-button" href={`#/projects/${encodeURIComponent(id)}${overview.nextStep.route}`}>{overview.nextStep.label}</a><p className="account-help">{overview.metrics.milestoneCount} saved milestones · {overview.metrics.completedMilestones} marked Done</p></section>
        <section className="overview-panel"><h2>Project history</h2><p className="account-help">Recent saved activity. Generated drafts appear after you apply them. Latest edits are shown; this is not a complete audit log.</p><div className="overview-activity">{overview.history.map(event => <div className="project-history" key={event.id}><span className="history-check"><Check size={16} aria-hidden="true" /></span><div><a href={`#/projects/${encodeURIComponent(id)}${event.route}`}><strong>{event.label}</strong></a><time dateTime={event.at}>{new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(event.at))}</time></div></div>)}</div></section>
      </aside></div>
    </>}
  </ApplicationLayout>;
}
