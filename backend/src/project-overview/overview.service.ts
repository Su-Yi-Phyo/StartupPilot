import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Not, Repository } from 'typeorm';
import { ProjectsService } from '../projects/projects.service';
import { ProjectValidation } from '../idea-validation/project-validation.entity';
import { BusinessModelCanvas } from '../business-model/canvas.entity';
import { MvpFeature } from '../mvp/mvp.entity';
import { SavedMvpPlan } from '../mvp/mvp-plan.entity';
import { Milestone } from '../roadmap/milestone.entity';
import { SavedRoadmapPlan } from '../roadmap/roadmap-plan.entity';
import { FinancialScenario } from '../business-model/financial.entity';
@Injectable()
export class OverviewService {
  constructor(private readonly projects: ProjectsService,
    @InjectRepository(ProjectValidation) private readonly validations: Repository<ProjectValidation>,
    @InjectRepository(BusinessModelCanvas) private readonly canvases: Repository<BusinessModelCanvas>,
    @InjectRepository(MvpFeature) private readonly features: Repository<MvpFeature>,
    @InjectRepository(SavedMvpPlan) private readonly mvpPlans: Repository<SavedMvpPlan>,
    @InjectRepository(Milestone) private readonly milestones: Repository<Milestone>,
    @InjectRepository(SavedRoadmapPlan) private readonly roadmapPlans: Repository<SavedRoadmapPlan>,
    @InjectRepository(FinancialScenario) private readonly financials: Repository<FinancialScenario>) {}
  async get(owner: string, id: string) {
    const project = await this.projects.detail(owner, id);
    const [evaluations, canvas, featureCount, inProgressFeatures, completedFeatures, milestoneCount, completedMilestones, mvp, roadmap, recentFeatures, recentMilestones, financial, scoredFeatures] = await Promise.all([
      this.validations.find({ where: { projectId: id }, order: { createdAt: 'DESC', id: 'DESC' }, take: 5 }),
      this.canvases.findOneBy({ projectId: id }), this.features.countBy({ projectId: id }), this.features.countBy({ projectId: id, status: 'in_progress' }), this.features.countBy({ projectId: id, status: 'done' }),
      this.milestones.countBy({ projectId: id }), this.milestones.countBy({ projectId: id, status: 'done' }),
      this.mvpPlans.findOneBy({ projectId: id }), this.roadmapPlans.findOneBy({ projectId: id }),
      this.features.find({ where: { projectId: id }, order: { updatedAt: 'DESC', id: 'DESC' }, take: 5 }),
      this.milestones.find({ where: { projectId: id }, order: { updatedAt: 'DESC', id: 'DESC' }, take: 5 }),
      this.financials.findOneBy({ projectId: id }),
      this.features.countBy({ projectId: id, rice: Not(IsNull()) }),
    ]);
    const latest = evaluations[0];
    const evaluationStale = !!latest && ['title', 'ideaDescription', 'problemStatement', 'targetCustomers', 'industry', 'proposedSolution', 'innovation'].some(k => (project[k as keyof typeof project] || null) !== (latest.submittedBrief[k as keyof typeof latest.submittedBrief] || null));
    const canvasSections = canvas ? Object.values(canvas.sections).filter(v => typeof v === 'string' && v.trim()).length : 0;
    const stages = [
      { label: 'Idea Evaluated', done: !!latest && !evaluationStale, detail: evaluationStale ? 'Brief changed; re-evaluate' : latest ? 'Evaluation saved' : 'No evaluation yet', route: '/validation' },
      { label: 'Business Model', done: canvasSections === 9, detail: `${canvasSections} of 9 sections filled`, route: '/business-model' },
      { label: 'Financial Assumptions', done: !!financial, detail: financial ? 'Assumptions saved; profitability is not required' : 'Save a monthly financial scenario below your canvas', route: '/business-model' },
      { label: 'MVP Prioritized', done: featureCount > 0 && scoredFeatures === featureCount, detail: featureCount ? `${scoredFeatures} of ${featureCount} features have RICE estimates; manual priorities remain yours` : 'Save features and add RICE estimates to compare them', route: '/mvp' },
      { label: 'Roadmap Planned', done: milestoneCount > 0, detail: `${milestoneCount} saved milestones`, route: '/roadmap' },
    ];
    const history: { id: string; label: string; at: Date; route: string }[] = [{ id: 'created', label: 'Project created', at: project.createdAt, route: '' }];
    for (const e of evaluations) history.push({ id: e.id, label: `Idea evaluation saved · ${e.overallScore}/100`, at: e.createdAt, route: '/validation' });
    if (canvas) history.push({ id: 'canvas', label: 'Business model saved', at: canvas.updatedAt, route: '/business-model' });
    if (financial) history.push({ id: 'financial', label: 'Financial assumptions saved', at: financial.updatedAt, route: '/business-model' });
    if (mvp) history.push({ id: 'mvp', label: 'MVP plan saved', at: mvp.updatedAt, route: '/mvp' });
    if (roadmap) history.push({ id: 'roadmap', label: 'Roadmap plan saved', at: roadmap.updatedAt, route: '/roadmap' });
    for (const f of recentFeatures) history.push({ id: f.id, label: `Feature saved: ${f.title}`, at: f.updatedAt, route: '/mvp' });
    for (const m of recentMilestones) history.push({ id: m.id, label: `Milestone saved: ${m.title}`, at: m.updatedAt, route: '/roadmap' });
    history.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime() || a.id.localeCompare(b.id));
    const next = stages.find(stage => !stage.done);
    return { project, metrics: { ideaScore: latest?.overallScore ?? null, evaluationStale, canvasSections, featureCount, inProgressFeatures, completedFeatures, developmentPercent: featureCount ? Math.round(completedFeatures / featureCount * 100) : 0, milestoneCount, completedMilestones }, stages, planningPercent: Math.round(stages.filter(s => s.done).length / stages.length * 100), history: history.slice(0, 15), nextStep: next ? { label: next.label, detail: next.detail, route: next.route } : { label: 'Track your implementation', detail: 'Your planning stages have saved work. Update feature statuses and test your assumptions as you build.', route: '/mvp' } };
  }
}
