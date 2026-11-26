import { ArrowRight, MoreHorizontal } from 'lucide-react';
import { projectStatuses, type Project } from '@/lib/projects';

export function ProjectCard({ project, onEdit, onDelete }: { project: Project; onEdit?: () => void; onDelete?: () => void }) {
  const progress = project.progressPercent ?? 0;
  return <article className="workspace-project-card">
    <div className="project-card-heading"><h2 title={project.title}>{project.title}</h2>{onEdit && <details className="project-card-menu"><summary aria-label={`Actions for ${project.title}`}><MoreHorizontal size={20} /></summary><div><button onClick={event => { event.currentTarget.closest('details')?.removeAttribute('open'); onEdit(); }}>Edit project</button><button onClick={event => { event.currentTarget.closest('details')?.removeAttribute('open'); onDelete?.(); }}>Delete project</button></div></details>}</div>
    <div className="project-badges">{project.industry && <span className="industry-badge">{project.industry}</span>}<span className="industry-badge">{projectStatuses[project.status ?? 'draft']}</span></div>
    <p className="project-description">{project.ideaDescription}</p>
    <dl className="project-card-metrics"><div><dt>Idea Score</dt><dd>{project.ideaScore == null ? 'Not evaluated' : `${project.ideaScore}/100`}</dd>{project.evaluationStale && <small className="account-help">Earlier brief</small>}</div><div><dt>Progress</dt><dd>{project.featureCount === undefined ? 'Not tracked' : `${progress}%`}</dd></div></dl>
    <div className="project-progress-track" role="progressbar" aria-label={`Feature completion for ${project.title}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}><span style={{ width: `${progress}%` }} /></div>{project.featureCount !== undefined && <p className="account-help">{project.completedFeatures ?? 0} of {project.featureCount} features Done</p>}
    <footer className="project-card-footer"><p className="project-created">{project.updatedAt ? 'Updated' : 'Created'} {new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(project.updatedAt ?? project.createdAt))}</p><a className="workspace-button" href={`#/projects/${encodeURIComponent(project.id)}`} aria-label={`Open project ${project.title}`}>Open Project <ArrowRight size={17} aria-hidden="true" /></a></footer>
  </article>;
}
