import { AssumptionValidationTracker } from '@/components/AssumptionValidationTracker';
import { EvaluationHistoryChart } from '@/components/EvaluationHistoryChart';
import { SavedEvaluationComparison } from '@/components/SavedEvaluationComparison';
import { IdeaAnalysisLoading } from '@/components/IdeaAnalysisLoading';
import { IdeaEvaluationResults } from '@/components/IdeaEvaluationResults';
import { useEffect, useId, useRef, useState } from 'react';

import { ArrowLeft, ArrowRight, Sparkles, LoaderCircle } from 'lucide-react';

import { ApplicationLayout } from '@/components/ApplicationLayout';

import { ProjectWizard } from '@/components/ProjectWizard';

import { getProject, listProjects, SessionExpiredError, type Project, type ProjectList, type ProjectInput } from '@/lib/projects';

import { analyzeProject, getEvaluation, getEvaluationHistory, EvaluationRequestError, listEvaluations, type Evaluation, type EvaluationHistory, type EvaluationList } from '@/lib/validation';

import type { Session } from '@/lib/authentication';

const tabs = [['overview', 'Overview'], ['detailed', 'Detailed Analysis'], ['action', 'Action Plan'], ['history', 'Evaluation History']] as const;
type ValidationTab = typeof tabs[number][0];
const briefFields = { ideaDescription: 'Business Idea', problemStatement: 'Problem Statement', targetCustomers: 'Target Customers', proposedSolution: 'Proposed Solution', innovation: 'Innovation' } as const;

function Brief({ brief }: { brief: ProjectInput }) { return <dl className="validation-brief">{Object.entries(briefFields).map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{brief[key as keyof ProjectInput] || 'Not provided'}</dd></div>)}</dl>; }

export function ValidationPage({ id, session, onLogout, onExpired }: { id?: string; session: Session; onLogout: () => void; onExpired: () => void }) {

  const [activeTab, setActiveTab] = useState<ValidationTab>('overview');
  const tabId = useId();
  const [project, setProject] = useState<Project | null>(null); const [projects, setProjects] = useState<ProjectList | null>(null); const [history, setHistory] = useState<EvaluationList | null>(null); const [selected, setSelected] = useState<Evaluation | null>(null);

  const [page, setPage] = useState(1); const [revision, setRevision] = useState(0); const [pending, setPending] = useState(true); const [error, setError] = useState(''); const [runError, setRunError] = useState(''); const [running, setRunning] = useState(false); const busy = useRef(false); const mounted = useRef(true);

  const [trend, setTrend] = useState<EvaluationHistory | null>(null); const [latest, setLatest] = useState<Evaluation | null>(null);
  const [detailPending, setDetailPending] = useState(false); const [detailError, setDetailError] = useState('');
  const detailRequest = useRef<AbortController | null>(null);
  const evaluationView = useRef<HTMLDivElement>(null);
  const focusSelection = useRef(false);
  useEffect(() => () => detailRequest.current?.abort(), []);
  useEffect(() => {
    if (focusSelection.current && selected && !detailPending) {
      focusSelection.current = false;
      evaluationView.current?.focus({ preventScroll: true });
      evaluationView.current?.scrollIntoView?.({ block: 'start', behavior: 'auto' });
    }
  }, [selected, detailPending]);
  const [cooldown, setCooldown] = useState(0); const [editing, setEditing] = useState(false);

  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  useEffect(() => { if (!cooldown) return; const timer = setInterval(() => setCooldown(value => Math.max(0, value - 1)), 1000); return () => clearInterval(timer); }, [cooldown > 0]);

  useEffect(() => {

    const abort = new AbortController(); setPending(true); setError('');

    (async () => {

      if (!id) { const result = await listProjects(session.accessToken, page, abort.signal); if (!abort.signal.aborted) setProjects(result); }

      else { const [brief, records, chart] = await Promise.all([getProject(session.accessToken, id, abort.signal), listEvaluations(session.accessToken, id, 1, abort.signal), getEvaluationHistory(session.accessToken, id, abort.signal)]); const historyItems = [...records.items];
      if (!Number.isInteger(records.pageSize) || records.pageSize <= 0) throw new Error('Unable to read evaluation history.');
      for (let historyPage = 2; historyPage <= Math.ceil(records.total / records.pageSize); historyPage++) {
        const next = await listEvaluations(session.accessToken, id, historyPage, abort.signal);
        if (next.total !== records.total) throw new Error('Evaluation history changed while loading. Refresh to try again.');
        historyItems.push(...next.items);
      }
      if (!abort.signal.aborted) { setProject(brief); setHistory({ ...records, items: historyItems }); setTrend(chart); setLatest(chart.latest); setSelected(current => current ?? records.items[0] ?? null); } }

    })().catch(failure => { if (abort.signal.aborted) return; if (failure instanceof SessionExpiredError) onExpired(); else setError(failure instanceof Error ? failure.message : 'Unable to load validation.'); }).finally(() => { if (!abort.signal.aborted) setPending(false); });

    return () => abort.abort();

  }, [id, session.accessToken, page, revision, onExpired]);

  async function analyze() {

    if (!id || busy.current || cooldown) return;

    busy.current = true; setRunning(true); setRunError(''); const start = Date.now();

    try { const result = await analyzeProject(session.accessToken, id); if (!mounted.current) return; setSelected(result); setPage(1); setRevision(value => value + 1); }

    catch (failure) { if (!mounted.current) return; if (failure instanceof SessionExpiredError) onExpired(); else { setRunError(failure instanceof Error ? failure.message : 'Unable to analyze your idea.'); if (failure instanceof EvaluationRequestError && failure.retryAfterSeconds) setCooldown(failure.retryAfterSeconds); } }

    finally { busy.current = false; if (mounted.current) { setRunning(false); setCooldown(value => Math.max(value, Math.max(0, Math.ceil((60000 - (Date.now() - start)) / 1000)))); } }

  }

  async function selectEvaluation(evaluationId: string) {
    if (!id || running) return;
    detailRequest.current?.abort(); setDetailError(''); focusSelection.current = true;
    const cached = latest?.id === evaluationId ? latest : history?.items.find(item => item.id === evaluationId);
    if (cached) { setSelected(cached); setDetailPending(false); if (selected?.id === evaluationId) evaluationView.current?.scrollIntoView?.({ block: 'start', behavior: 'auto' }); return; }
    const abort = new AbortController(); detailRequest.current = abort; setDetailPending(true);
    try { const value = await getEvaluation(session.accessToken, id, evaluationId, abort.signal); if (!abort.signal.aborted) setSelected(value); }
    catch (failure) { if (!abort.signal.aborted) { if (failure instanceof SessionExpiredError) onExpired(); else setDetailError('Unable to load this evaluation. Please select it again.'); } }
    finally { if (!abort.signal.aborted) setDetailPending(false); }
  }

  const stale = project && selected && ['title', 'ideaDescription', 'industry', 'problemStatement', 'targetCustomers', 'proposedSolution', 'innovation'].some(key => (project[key as keyof ProjectInput] || null) !== (selected.submittedBrief[key as keyof ProjectInput] || null));

  return <ApplicationLayout user={session.user} onLogout={onLogout}><div className="validation-workspace">

    {id && <a className="all-projects-link" href={`#/projects/${encodeURIComponent(id)}`}><ArrowLeft size={18} />Project overview</a>}

    <header className="projects-heading"><div><span className="dashboard-ai-badge validation-badge"><Sparkles size={15} />AI Analysis</span><h1>AI Idea Validation</h1><p>{id ? project?.title ?? 'Evaluate your startup brief.' : 'Choose a project to analyze its strengths, weaknesses, and risks.'}</p></div></header>

    {pending ? <p className="project-message" role="status">Loading validation…</p> : error ? <section className="project-message" role="alert"><p>{error}</p><button className="secondary-action" onClick={() => setRevision(value => value + 1)}>Try again</button></section> : !id ? <>

      {projects?.items.length ? <div className="project-grid">{projects.items.map(item => <a className="workspace-project-card planner-project-link" href={`#/projects/${encodeURIComponent(item.id)}/validation`} key={item.id}><h2>{item.title}</h2><p className="project-description">{item.ideaDescription}</p><span>Open validation <ArrowRight size={17} /></span></a>)}</div> : <section className="project-message empty-projects"><Sparkles size={28} /><h2>Create a project first</h2><p>A saved project brief is needed before analysis.</p><a className="workspace-button" href="#/projects">Go to My Projects</a></section>}

    </> : project && <>

      <section className="overview-panel validation-compact-brief"><div className="validation-panel-heading"><h2>{project.title}</h2><div className="validation-brief-actions"><button className="secondary-action" disabled={running} onClick={() => setEditing(true)}>Edit brief</button><button className="workspace-button validation-primary-action" disabled={running || cooldown > 0} onClick={analyze}><span aria-hidden="true">{running ? <LoaderCircle size={17} className="validation-spinner" /> : <Sparkles size={17} />}</span>{running ? 'Analyzing your idea…' : cooldown ? `Analyze again in ${cooldown}s` : 'Analyze My Idea'}</button></div></div><p className="idea-brief-preview">{project.ideaDescription}</p><details className="idea-brief-details"><summary>View full startup brief</summary><Brief brief={project} /></details>
        {running && <IdeaAnalysisLoading />}{runError && <p className="workspace-error" role="alert">{runError}</p>}
      </section>
      {detailError && activeTab !== 'history' && <p role="alert" className="workspace-error">{detailError}</p>}
      <div className="validation-internal-tabs" role="tablist" aria-label="Idea validation sections">{tabs.map(([key, label], index) => <button key={key} type="button" role="tab" id={`${tabId}-tab-${key}`} aria-selected={activeTab === key} aria-controls={`${tabId}-panel-${key}`} tabIndex={activeTab === key ? 0 : -1} onClick={() => setActiveTab(key)} onKeyDown={event => {
        let target = index;
        if (event.key === 'ArrowRight') target = (index + 1) % tabs.length;
        else if (event.key === 'ArrowLeft') target = (index + tabs.length - 1) % tabs.length;
        else if (event.key === 'Home') target = 0;
        else if (event.key === 'End') target = tabs.length - 1;
        else return;
        event.preventDefault(); setActiveTab(tabs[target][0]); document.getElementById(`${tabId}-tab-${tabs[target][0]}`)?.focus();
      }}>{label}</button>)}</div>
      {tabs.slice(0, 3).map(([key]) => <div key={key} role="tabpanel" id={`${tabId}-panel-${key}`} aria-labelledby={`${tabId}-tab-${key}`} hidden={activeTab !== key} tabIndex={0}>
        {activeTab === key && (detailPending ? <p role="status" className="project-message">Loading selected evaluation…</p> : selected ? <><IdeaEvaluationResults evaluation={selected} latest={latest} stale={!!stale} section={key as 'overview' | 'detailed' | 'action'} /></> : <section className="project-message empty-projects"><Sparkles size={28} /><h2>No evaluations yet</h2><p>Review your brief and run an analysis when you're ready.</p></section>)}
        {key === 'action' && <AssumptionValidationTracker key={project.id} token={session.accessToken} projectId={project.id} evaluation={selected} onExpired={onExpired} />}
      </div>)}
      <div role="tabpanel" id={`${tabId}-panel-history`} aria-labelledby={`${tabId}-tab-history`} hidden={activeTab !== 'history'} tabIndex={0}>
      {activeTab === 'history' && <><section className="overview-panel"><div className="validation-panel-heading"><h2>Evaluation history</h2><button className="secondary-action" disabled={running} onClick={() => setRevision(value => value + 1)}>Refresh history</button></div>{trend && <EvaluationHistoryChart history={trend} selectedId={selected?.id} disabled={running} onSelect={evaluationId => void selectEvaluation(evaluationId)} />}{history?.items.length ? <ul className="validation-history">{history.items.map(record => <li key={record.id}><button disabled={running} aria-pressed={selected?.id === record.id} onClick={() => void selectEvaluation(record.id)}><span>{new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(record.createdAt))}<small>{record.submittedBrief.title}</small></span><strong>{record.overallScore}/100</strong></button></li>)}</ul> : <p className="account-help">Your saved evaluations will appear here.</p>}</section>
      <div ref={evaluationView} tabIndex={-1} className="evaluation-selected-view">
      {detailError && <p role="alert" className="workspace-error">{detailError}</p>}
      {detailPending ? <p role="status" className="project-message">Loading selected evaluation…</p> : selected ? <>{latest && <SavedEvaluationComparison key={project.id} token={session.accessToken} projectId={project.id} selected={selected} latest={latest} points={[...(trend?.items ?? []), ...(history?.items ?? []).map(item => ({ id: item.id, score: item.overallScore, createdAt: item.createdAt }))]} onLatest={() => void selectEvaluation(latest.id)} onExpired={onExpired} />}<div className="validation-history-actions"><button className="secondary-action" onClick={() => setActiveTab('overview')}>View selected evaluation in Overview</button><button className="secondary-action" onClick={() => setActiveTab('detailed')}>View detailed analysis</button></div></> : <section className="project-message empty-projects"><Sparkles size={28} /><h2>No evaluations yet</h2><p>Review your brief and run an analysis when you're ready.</p></section>}

      </div></>}
      </div>

    </>}

    {!pending && !error && (() => { const data = id ? null : projects; return data && data.total > data.pageSize ? <nav className="project-pagination" aria-label="Validation pagination"><button className="secondary-action" disabled={running || page === 1} onClick={() => setPage(value => value - 1)}>Previous</button><span>Page {page} of {Math.ceil(data.total / data.pageSize)}</span><button className="secondary-action" disabled={running || page * data.pageSize >= data.total} onClick={() => setPage(value => value + 1)}>Next</button></nav> : null; })()}

    {editing && project && <ProjectWizard token={session.accessToken} project={project} onClose={() => setEditing(false)} onExpired={onExpired} onCreated={() => { setEditing(false); setRevision(value => value + 1); }} />}

  </div></ApplicationLayout>;

}

