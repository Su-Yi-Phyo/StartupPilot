import { PlanningEvidenceService } from '../idea-validation/planning-evidence.service';
import { riceScore } from '../mvp/rice.dto';
import { BadGatewayException, BadRequestException, ConflictException, HttpException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { In, Repository } from 'typeorm';
import { ProjectsService } from '../projects/projects.service';
import { MvpFeature } from '../mvp/mvp.entity';
import { SavedMvpPlan } from '../mvp/mvp-plan.entity';
import { Milestone } from './milestone.entity';
import { SavedRoadmapPlan } from './roadmap-plan.entity';
import { RoadmapPlanClient } from './roadmap-plan.client';
import { ApplyRoadmapDto, GenerateRoadmapDto } from './roadmap-plan.dto';
import { validateRoadmapPlan } from './roadmap-plan.schema';
@Injectable()
export class RoadmapPlanService {
  private readonly attempts = new Map<string, { startedAt: number; active: boolean }>();
  constructor(private readonly projects: ProjectsService, private readonly ai: RoadmapPlanClient, private readonly evidence: PlanningEvidenceService,
    @InjectRepository(SavedRoadmapPlan) private readonly plans: Repository<SavedRoadmapPlan>,
    @InjectRepository(MvpFeature) private readonly features: Repository<MvpFeature>,
    @InjectRepository(Milestone) private readonly milestones: Repository<Milestone>,
    @InjectRepository(SavedMvpPlan) private readonly mvpPlans: Repository<SavedMvpPlan>) {}
  async get(owner: string, id: string) {
    await this.projects.detail(owner, id);
    const [saved, features] = await Promise.all([this.plans.findOneBy({ projectId: id }), this.features.find({ where: { projectId: id }, select: { id: true, title: true, status: true }, order: { createdAt: 'ASC', id: 'ASC' }, take: 101 })]);
    return { projectId: id, plan: saved?.plan ?? null, version: saved?.version ?? 0, features, updatedAt: saved?.updatedAt ?? null };
  }
  async generate(owner: string, id: string, constraints: GenerateRoadmapDto) {
    const project = await this.projects.detail(owner, id);
    const [saved, mvp, features, milestones] = await Promise.all([this.plans.findOneBy({ projectId: id }), this.mvpPlans.findOneBy({ projectId: id }), this.features.find({ where: { projectId: id }, order: { createdAt: 'ASC', id: 'ASC' }, take: 101 }), this.milestones.find({ where: { projectId: id }, relations: { features: true }, take: 101 })]);
    if (!features.length) throw new BadRequestException('Save MVP features before generating a roadmap.');
    if (features.length > 100 || milestones.length > 100) throw new BadRequestException('AI roadmap planning supports up to 100 features and milestones.');
    const assigned = new Set(milestones.flatMap(m => m.features.map(f => f.id)));
    const available = features.filter(f => !assigned.has(f.id));
    if (!available.length) throw new BadRequestException('All features are already assigned. Edit existing milestones or add new MVP features.');
    this.ai.ensureConfigured(); const now = Date.now();
    for (const [key, a] of this.attempts) if (!a.active && now - a.startedAt >= 60000) this.attempts.delete(key);
    const previous = this.attempts.get(id); if (previous?.active) throw new ConflictException('Roadmap generation is already running.');
    if (previous) throw new HttpException({ message: 'Please wait before generating another roadmap.', retryAfterSeconds: Math.max(1, Math.ceil((60000 - (now - previous.startedAt)) / 1000)) }, 429);
    const attempt = { startedAt: now, active: true }; this.attempts.set(id, attempt);
    try {
      const brief = { title: project.title, ideaDescription: project.ideaDescription, problemStatement: project.problemStatement, targetCustomers: project.targetCustomers, proposedSolution: project.proposedSolution, innovation: project.innovation, industry: project.industry };
      const assumptionEvidence = await this.evidence.get(owner, id);
      const generated = await this.ai.generate({ constraints: { durationWeeks: constraints.durationWeeks ?? null, startDate: constraints.startDate ?? null, teamSize: constraints.teamSize ?? null, sprintDurationWeeks: constraints.sprintDurationWeeks ?? null, availabilityPercent: constraints.availabilityPercent ?? null, planningApproach: constraints.planningApproach ?? null }, assumptionEvidence, brief, mvpPlan: mvp?.plan ?? null, availableFeatures: available.map(({ id, title, description, priority, status, rice }) => ({ id, title, description, priority, status, rice: rice ?? null, riceScore: riceScore(rice) })), existingMilestones: milestones.map(({ title, description, targetDate, status }) => ({ title, description, targetDate, status })) });
      try {
        const plan = validateRoadmapPlan(generated.result); const ids = plan.milestones.flatMap(m => m.featureIds);
        if (ids.length !== available.length || ids.some(id => !available.some(f => f.id === id))) throw new Error('Invalid assignment');
        const dated = plan.milestones.map(m => m.targetDate).filter((date): date is string => !!date);
        if (!constraints.startDate && dated.length) throw new Error('Dates require a supplied start date');
        if (constraints.startDate && dated.some(date => date < constraints.startDate!)) throw new Error('Target date precedes supplied start date');
        const scheduleStart = constraints.startDate, durationWeeks = constraints.durationWeeks;
        if (scheduleStart && durationWeeks && dated.some(date => date > new Date(new Date(`${scheduleStart}T00:00:00Z`).getTime() + (durationWeeks * 7 - 1) * 86400000).toISOString().slice(0, 10))) throw new Error('Target date exceeds supplied duration');
        return { plan, assumptionEvidence, version: saved?.version ?? 0 };
      } catch { throw new BadGatewayException('The roadmap suggestions could not be validated.'); }
    } finally { attempt.active = false; }
  }
  async apply(owner: string, id: string, input: ApplyRoadmapDto) {
    await this.projects.detail(owner, id); let plan;
    try { plan = validateRoadmapPlan(input.plan); } catch { throw new BadRequestException('Review the milestone fields, assignments, dates, and length limits.'); }
    if (input.selected.some(i => i >= plan.milestones.length)) throw new BadRequestException('Invalid milestone selection.');
    return this.plans.manager.transaction(async manager => {
      await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', ['roadmap-plan:' + id]);
      const repo = manager.getRepository(SavedRoadmapPlan), saved = await repo.findOneBy({ projectId: id });
      if ((saved?.version ?? 0) !== input.version) throw new ConflictException('This plan changed. Reload before saving.');
      const ids = plan.milestones.flatMap(m => m.featureIds);
      const features = await manager.getRepository(MvpFeature).find({ where: { projectId: id, id: In(ids) }, lock: { mode: 'pessimistic_read' } });
      if (features.length !== ids.length) throw new BadRequestException('A referenced feature is missing or belongs to another project. Reload your features.');
      const milestoneRepo = manager.getRepository(Milestone), existing = await milestoneRepo.find({ where: { projectId: id }, relations: { features: true } });
      const assigned = new Set(existing.flatMap(m => m.features.map(f => f.id))), titles = new Set(existing.map(m => m.title.trim().toLowerCase()));
      const selected = new Set(input.selected); let added = 0;
      for (const [index, m] of plan.milestones.entries()) {
        if (!selected.has(index)) continue;
        if (titles.has(m.title.toLowerCase()) || m.featureIds.some(id => assigned.has(id))) throw new ConflictException('A selected title or feature is already used by an existing milestone. Reload and review your draft.');
        await milestoneRepo.save(milestoneRepo.create({ id: randomUUID(), projectId: id, title: m.title, description: m.description, targetDate: m.targetDate, status: 'todo', sortOrder: existing.reduce((max, item) => Math.max(max, item.sortOrder), 0) + index + 1, features: m.featureIds.map(id => features.find(f => f.id === id)!) }));
        added++;
      }
      const updated = await repo.save(repo.create({ projectId: id, plan, version: input.version + 1 }));
      return { projectId: id, plan: updated.plan, version: updated.version, updatedAt: updated.updatedAt, added };
    });
  }
}
