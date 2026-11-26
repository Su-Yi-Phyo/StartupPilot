import { PlanningEvidenceService } from '../idea-validation/planning-evidence.service';
import { FinancialScenario } from '../business-model/financial.entity';
import { calculateFinancials } from '../business-model/financial.calculator';
import { riceScore } from './rice.dto';
import { BadGatewayException, BadRequestException, ConflictException, HttpException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { Repository } from 'typeorm';
import { ProjectsService } from '../projects/projects.service';
import { BusinessModelCanvas } from '../business-model/canvas.entity';
import { ProjectValidation } from '../idea-validation/project-validation.entity';
import { MvpFeature } from './mvp.entity';
import { SavedMvpPlan } from './mvp-plan.entity';
import { MvpPlanClient } from './mvp-plan.client';
import { ApplyMvpDto } from './mvp-plan.dto';
import { validateMvpPlan } from './mvp-plan.schema';
@Injectable()
export class MvpPlanService {
  private readonly attempts = new Map<string, { startedAt: number; active: boolean }>();
  constructor(private readonly projects: ProjectsService, private readonly ai: MvpPlanClient, private readonly evidence: PlanningEvidenceService,
    @InjectRepository(SavedMvpPlan) private readonly plans: Repository<SavedMvpPlan>,
    @InjectRepository(MvpFeature) private readonly features: Repository<MvpFeature>,
    @InjectRepository(BusinessModelCanvas) private readonly canvases: Repository<BusinessModelCanvas>,
    @InjectRepository(ProjectValidation) private readonly validations: Repository<ProjectValidation>,
    @InjectRepository(FinancialScenario) private readonly financials: Repository<FinancialScenario>) {}
  async get(owner: string, id: string) { await this.projects.detail(owner, id); const saved = await this.plans.findOneBy({ projectId: id }); return { projectId: id, plan: saved?.plan ?? null, version: saved?.version ?? 0, updatedAt: saved?.updatedAt ?? null }; }
  async generate(owner: string, id: string) {
    const project = await this.projects.detail(owner, id); this.ai.ensureConfigured();
    const now = Date.now(); for (const [key, a] of this.attempts) if (!a.active && now - a.startedAt >= 60000) this.attempts.delete(key);
    const previous = this.attempts.get(id);
    if (previous?.active) throw new ConflictException('MVP generation is already running.');
    if (previous) throw new HttpException({ message: 'Please wait before generating another plan.', retryAfterSeconds: Math.max(1, Math.ceil((60000 - (now - previous.startedAt)) / 1000)) }, 429);
    const attempt = { startedAt: now, active: true }; this.attempts.set(id, attempt);
    try {
      const [saved, canvas, validation, existing, total] = await Promise.all([this.plans.findOneBy({ projectId: id }), this.canvases.findOneBy({ projectId: id }), this.validations.findOne({ where: { projectId: id }, order: { createdAt: 'DESC', id: 'DESC' } }), this.features.find({ where: { projectId: id }, order: { createdAt: 'ASC', id: 'ASC' }, take: 100 }), this.features.countBy({ projectId: id })]);
      if (total > 100) throw new BadRequestException('AI planning supports up to 100 existing features. You can continue editing manually.');
      const financial = await this.financials.findOneBy({ projectId: id });
      const brief = { title: project.title, ideaDescription: project.ideaDescription, problemStatement: project.problemStatement, targetCustomers: project.targetCustomers, industry: project.industry, proposedSolution: project.proposedSolution, innovation: project.innovation };
      const assumptionEvidence = await this.evidence.get(owner, id);
      const result = await this.ai.generate({ assumptionEvidence, brief, financialScenario: financial ? { assumptions: financial.assumptions, results: calculateFinancials(financial.assumptions) } : null, canvas: canvas?.sections ?? null, evaluation: validation ? { submittedBrief: validation.submittedBrief, result: validation.result } : null, existingFeatures: existing.map(({ title, description, priority, status, rice }) => ({ title, description, priority, status, rice: rice ?? null, riceScore: riceScore(rice) })) });
      try { return { plan: validateMvpPlan(result.result), assumptionEvidence, version: saved?.version ?? 0 }; } catch { throw new BadGatewayException('The MVP suggestions could not be validated.'); }
    } finally { attempt.active = false; }
  }
  async apply(owner: string, id: string, input: ApplyMvpDto) {
    await this.projects.detail(owner, id);
    let plan; try { plan = validateMvpPlan(input.plan); } catch { throw new BadRequestException('Review the plan fields and length limits.'); }
    if (input.selected.some(i => i >= plan.features.length)) throw new BadRequestException('Invalid selected feature.');
    return this.plans.manager.transaction(async manager => {
      // Serialize applications for this project, including the first save, and reject stale retries.
      await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', ['mvp-plan:' + id]);
      const repo = manager.getRepository(SavedMvpPlan), existing = await repo.findOneBy({ projectId: id });
      if ((existing?.version ?? 0) !== input.version) throw new ConflictException('This plan changed. Reload before saving.');
      const features = manager.getRepository(MvpFeature);
      const titles = new Set((await features.find({ where: { projectId: id }, select: { title: true } })).map(f => f.title.trim().toLowerCase()));
      let added = 0;
      for (const index of input.selected) {
        const f = plan.features[index]; if (titles.has(f.title.toLowerCase())) continue;
        await features.save(features.create({ id: randomUUID(), projectId: id, title: f.title, description: `${f.description}\n\nWhy: ${f.rationale}\nAcceptance: ${f.acceptance}`, priority: f.priority, status: 'todo' })); titles.add(f.title.toLowerCase()); added++;
      }
      const saved = await repo.save(repo.create({ projectId: id, plan, version: input.version + 1 }));
      return { projectId: id, plan: saved.plan, version: saved.version, updatedAt: saved.updatedAt, added, skipped: input.selected.length - added };
    });
  }
}
