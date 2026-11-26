import { PlanningEvidenceService } from '../idea-validation/planning-evidence.service';
import { BadGatewayException, ConflictException, HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ProjectsService } from '../projects/projects.service';
import { CanvasGenerationClient } from './canvas-generation.client';
import { ProjectValidation } from '../idea-validation/project-validation.entity';
import { CanvasService } from './canvas.service';
import { CanvasSuggestionsDto } from './canvas.dto';
import { validateCanvasSuggestions } from './canvas-generation.schema';
@Injectable()
export class CanvasAiService {
  private readonly attempts = new Map<string, { startedAt: number; active: boolean }>();
  constructor(private readonly projects: ProjectsService, private readonly canvases: CanvasService, private readonly ai: CanvasGenerationClient, private readonly evidence: PlanningEvidenceService,
    @InjectRepository(ProjectValidation) private readonly validations: Repository<ProjectValidation>) {}
  async context(ownerId: string, projectId: string) {
    const project = await this.projects.detail(ownerId, projectId);
    const [canvas, validation, assumptionEvidence] = await Promise.all([this.canvases.get(ownerId, projectId), this.validations.findOne({ where: { projectId }, order: { createdAt: 'DESC', id: 'DESC' } }), this.evidence.get(ownerId, projectId)]);
    const brief = Object.fromEntries(['title', 'ideaDescription', 'industry', 'problemStatement', 'targetCustomers', 'proposedSolution', 'innovation'].map(key => [key, project[key as keyof typeof project]]));
    return { brief, currentNotes: canvas.sections, previousEvaluation: validation ? { submittedBrief: validation.submittedBrief, assessment: validation.result } : null, assumptionEvidence, canvasVersion: canvas.version, validationId: validation?.id ?? null };
  }
  async generate(ownerId: string, projectId: string): Promise<CanvasSuggestionsDto> {
    const project = await this.projects.detail(ownerId, projectId);
    this.ai.ensureConfigured();
    const now = Date.now();
    for (const [key, attempt] of this.attempts) if (!attempt.active && now - attempt.startedAt >= 60000) this.attempts.delete(key);
    const previous = this.attempts.get(projectId);
    if (previous?.active) throw new ConflictException('Business model generation is already running for this project.');
    if (previous) throw new HttpException({ statusCode: 429, message: 'Please wait before generating another business model.', retryAfterSeconds: Math.max(1, Math.ceil((60000 - (now - previous.startedAt)) / 1000)) }, HttpStatus.TOO_MANY_REQUESTS);
    const attempt = { startedAt: now, active: true }; this.attempts.set(projectId, attempt);
    try {
      const context = await this.context(ownerId, projectId);
      const { assumptionEvidence } = context;
      const safe = (value: unknown): unknown => typeof value === 'string' ? value.replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, 'linked finding') : Array.isArray(value) ? value.map(safe) : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key, item]) => [key, safe(item)])) : value;
      const modelEvidence = { total: assumptionEvidence.total, omitted: assumptionEvidence.omitted, records: assumptionEvidence.records.map(({ id, sourceEvaluationId, version, ...record }, index) => ({ ...record, reference: `Evidence ${index + 1}` })) };
      const generated = await this.ai.generateCanvas(safe({ brief: context.brief, currentNotes: context.currentNotes, previousEvaluation: context.previousEvaluation, assumptionEvidence: modelEvidence }));
      let sections;
      try { sections = validateCanvasSuggestions(generated.result);
        if (Object.values(sections).some(text => /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i.test(text))) throw new Error('Internal reference in notes'); }
      catch { throw new BadGatewayException('The generated business model could not be validated.'); }
      // Generation does not write to the saved canvas. The existing versioned PATCH applies reviewed sections.
      return { sections, assumptionEvidence, canvasVersion: context.canvasVersion, validationId: context.validationId, generatedAt: new Date() };
    } finally { attempt.active = false; }
  }
}
