import { ArrowRight, BadgeCheck, Blocks, CircleDollarSign, GitBranch, Lightbulb, ListChecks } from 'lucide-react';
import type { ProjectOverview } from '@/lib/projects';
import './planning-progress.css';

const stageIcons = [Lightbulb, Blocks, CircleDollarSign, ListChecks, GitBranch];
const actionLabels: Record<string, string> = {
  'Idea Evaluated': 'Evaluate idea',
  'Business Model': 'Complete business model',
  'Financial Assumptions': 'Set financial assumptions',
  'MVP Prioritized': 'Prioritize MVP features',
  'Roadmap Planned': 'Plan development roadmap',
  'Track your implementation': 'Update feature progress',
};

export function PlanningProgress({ overview, projectId }: { overview: ProjectOverview; projectId: string }) {
  const route = (suffix: string) => `#/projects/${encodeURIComponent(projectId)}${suffix}`;
  const next = overview.nextStep;
  const allComplete = overview.stages.every(stage => stage.done);
  const nextLabel = actionLabels[next.label] ?? next.label;
  return <section className="planning-dashboard" aria-labelledby="planning-heading">
    <header className="planning-journey-heading"><div><h2 id="planning-heading">Startup planning journey</h2><p>{overview.stages.filter(stage => stage.done).length} of {overview.stages.length} planning steps complete</p></div><span>{overview.planningPercent}% complete</span></header>
    <ol className="planning-journey">{overview.stages.map((stage, index) => {
      const StageIcon = stageIcons[index] ?? BadgeCheck;
      return <li key={stage.label} className={stage.done ? 'planning-done' : ''}>
        <a href={route(stage.route)} aria-label={`${stage.label}: ${stage.done ? 'complete' : 'incomplete'}. ${stage.detail}`}>
          <span className="planning-journey-icon" aria-hidden="true">{stage.done ? <BadgeCheck size={21} /> : <StageIcon size={19} />}</span>
          <strong>{stage.label}</strong><small>{stage.detail}</small>
        </a>
      </li>;
    })}</ol>
    <aside className="planning-next" aria-label={allComplete ? 'Recommended next action' : 'Next planning action'}>
      <div><span className="planning-next-eyebrow">{allComplete ? 'Planning checklist complete' : 'Recommended next step'}</span><h3>{allComplete ? 'Keep learning as you build' : nextLabel}</h3><p>{next.detail}</p></div>
      <a className="text-action" href={route(next.route)}>{allComplete ? 'Track progress' : 'Continue'} <ArrowRight size={17} aria-hidden="true" /></a>
    </aside>
    <details className="planning-rules"><summary>How planning completeness is calculated</summary><p>Each completed step contributes 20%: a saved evaluation matching the current brief; all nine canvas sections filled; a saved financial scenario; at least one feature with every saved feature given RICE estimates; and at least one saved roadmap milestone. Steps can be completed independently.</p><p>A loss-making financial scenario still counts as recorded planning. RICE estimates are assumptions, and manual priorities remain yours. This checklist does not prove demand, profitability, or implementation.</p></details>
  </section>;
}
