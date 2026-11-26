import { BadGatewayException, ConflictException, HttpException, HttpStatus, Injectable, InternalServerErrorException, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { Repository } from 'typeorm';
import { CreateProjectDto, ListProjectsDto } from '../projects/project.dto';
import { ProjectsService } from '../projects/projects.service';
import { EvaluationClient } from './evaluation.client';
import { overallScore, PROMPT_VERSION, SCHEMA_VERSION, validateEvaluation } from './evaluation.schema';
import { ProjectValidation } from './project-validation.entity';
import { ValidationListDto, ValidationResponseDto } from './validation.dto';

function response(record: ProjectValidation): ValidationResponseDto {
  return { id: record.id, projectId: record.projectId, submittedBrief: record.submittedBrief, result: record.result,
    overallScore: record.overallScore, model: record.model, promptVersion: record.promptVersion, schemaVersion: record.schemaVersion,
    processingAcknowledgedAt: record.processingAcknowledgedAt, createdAt: record.createdAt, isAiGenerated: true, externallyVerified: false };
}

@Injectable()
export class IdeaValidationService {
  private readonly logger = new Logger(IdeaValidationService.name);
  private readonly attempts = new Map<string, { startedAt: number; active: boolean }>();
  constructor(@InjectRepository(ProjectValidation) private readonly records: Repository<ProjectValidation>,
    private readonly projects: ProjectsService, private readonly ai: EvaluationClient) {}

  async create(ownerId: string, projectId: string): Promise<ValidationResponseDto> {
    const project = await this.projects.detail(ownerId, projectId);
    this.ai.ensureConfigured();
    const now = Date.now();
    for (const [id, attempt] of this.attempts) if (!attempt.active && now - attempt.startedAt >= 60000) this.attempts.delete(id);
    const previous = this.attempts.get(projectId);
    if (previous?.active) throw new ConflictException('An evaluation is already running for this project.');
    if (previous) throw new HttpException({ statusCode: 429, message: 'Please wait before evaluating this project again.',
      retryAfterSeconds: Math.max(1, Math.ceil((60000 - (now - previous.startedAt)) / 1000)) }, HttpStatus.TOO_MANY_REQUESTS);
    const attempt = { startedAt: now, active: true };
    this.attempts.set(projectId, attempt);
    const brief: CreateProjectDto = { title: project.title, ideaDescription: project.ideaDescription, industry: project.industry,
      problemStatement: project.problemStatement, targetCustomers: project.targetCustomers,
      proposedSolution: project.proposedSolution, innovation: project.innovation };
    const acknowledgedAt = new Date(now);
    try {
      const generated = await this.ai.evaluate(brief);
      let result;
      try { result = validateEvaluation(generated.result); }
      catch { throw new BadGatewayException('The evaluation could not be validated. Please try again.'); }
      const record = this.records.create({ id: randomUUID(), projectId, submittedBrief: brief, result,
        overallScore: overallScore(result), model: generated.model, promptVersion: PROMPT_VERSION, schemaVersion: SCHEMA_VERSION,
        processingAcknowledgedAt: acknowledgedAt });
      return response(await this.records.save(record));
    } catch (error) {
      if (error instanceof HttpException) throw error;
      this.logger.error('Idea evaluation could not be saved.');
      throw new InternalServerErrorException('Unable to save the idea evaluation.');
    } finally { attempt.active = false; }
  }

  async list(ownerId: string, projectId: string, query: ListProjectsDto): Promise<ValidationListDto> {
    await this.projects.detail(ownerId, projectId);
    try {
      const [records, total] = await this.records.findAndCount({ where: { projectId }, order: { createdAt: 'DESC', id: 'DESC' },
        skip: (query.page - 1) * query.pageSize, take: query.pageSize });
      return { items: records.map(response), total, page: query.page, pageSize: query.pageSize };
    } catch {
      this.logger.error('Idea evaluations could not be loaded.');
      throw new InternalServerErrorException('Unable to load idea evaluations.');
    }
  }
  async detail(ownerId: string, projectId: string, evaluationId: string) {
    await this.projects.detail(ownerId, projectId);
    const record = await this.records.findOneBy({ id: evaluationId, projectId });
    if (!record) throw new NotFoundException('Evaluation not found.');
    return response(record);
  }
  async history(ownerId: string, projectId: string) {
    await this.projects.detail(ownerId, projectId);
    const [points, total, initial, latest] = await Promise.all([
      this.records.find({ where: { projectId }, select: { id: true, overallScore: true, createdAt: true }, order: { createdAt: 'DESC', id: 'DESC' }, take: 200 }),
      this.records.countBy({ projectId }),
      this.records.findOne({ where: { projectId }, select: { id: true, overallScore: true, createdAt: true }, order: { createdAt: 'ASC', id: 'ASC' } }),
      this.records.findOne({ where: { projectId }, order: { createdAt: 'DESC', id: 'DESC' } }),
    ]);
    const point = (record: ProjectValidation) => ({ id: record.id, score: record.overallScore, createdAt: record.createdAt });
    return { items: points.reverse().map(point), total, initial: initial ? point(initial) : null, latest: latest ? response(latest) : null };
  }
}
