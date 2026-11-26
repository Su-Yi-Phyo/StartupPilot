import { Injectable, InternalServerErrorException, Logger, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { ILike, IsNull, QueryFailedError, Repository } from 'typeorm';
import { UsersService } from '../users/users.service';
import { CreateProjectDto, ListProjectsDto, ProjectDto, ProjectListDto, ProjectSummaryDto, UpdateProjectDto } from './project.dto';
import { Project } from './project.entity';

function publicProject(project: Project): ProjectDto {
  return { id: project.id, title: project.title, ideaDescription: project.ideaDescription, status: project.status, updatedAt: project.updatedAt,
    problemStatement: project.problemStatement, targetCustomers: project.targetCustomers,
    industry: project.industry, proposedSolution: project.proposedSolution, innovation: project.innovation, createdAt: project.createdAt };
}

@Injectable()
export class ProjectsService {
  private readonly logger = new Logger(ProjectsService.name);
  constructor(@InjectRepository(Project) private readonly projects: Repository<Project>, private readonly users: UsersService) {}

  private async cardMetrics(projects: Project[]): Promise<ProjectDto[]> {
    if (!projects.length) return [];
    const rows: { id: string; score: number | null; brief: Record<string, unknown> | null; total: number; completed: number }[] = await this.projects.query(`
      SELECT p.id, v.overall_score AS score, v.submitted_brief AS brief,
        (SELECT count(*)::int FROM mvp_features f WHERE f.project_id=p.id) AS total,
        (SELECT count(*)::int FROM mvp_features f WHERE f.project_id=p.id AND f.status='done') AS completed
      FROM projects p
      LEFT JOIN LATERAL (SELECT overall_score, submitted_brief FROM project_validations WHERE project_id=p.id ORDER BY created_at DESC, id DESC LIMIT 1) v ON true
      WHERE p.id = ANY($1::uuid[]) AND p.deleted_at IS NULL`, [projects.map(p => p.id)]);
    return projects.map(p => {
      const row = rows.find(r => r.id === p.id);
      const evaluationStale = !!row?.brief && ['title', 'ideaDescription', 'problemStatement', 'targetCustomers', 'industry', 'proposedSolution', 'innovation'].some(k => (p[k as keyof Project] || null) !== (row.brief![k] || null));
      return { ...publicProject(p), ideaScore: row?.score ?? null, evaluationStale, featureCount: row?.total ?? 0, completedFeatures: row?.completed ?? 0, progressPercent: row?.total ? Math.round(row.completed / row.total * 100) : 0 };
    });
  }

  private async checkOwner(ownerId: string) {
    if (!await this.users.findById(ownerId)) throw new UnauthorizedException('Invalid or expired access token.');
  }

  private fail(error: unknown): never {
    if (error instanceof UnauthorizedException || error instanceof NotFoundException) throw error;
    if (error instanceof QueryFailedError && error.driverError.code === '23503' && error.driverError.constraint === 'FK_projects_owner') {
      throw new UnauthorizedException('Invalid or expired access token.');
    }
    this.logger.error('Project database operation failed.');
    throw new InternalServerErrorException('Unable to process projects right now.');
  }

  async create(ownerId: string, input: CreateProjectDto): Promise<ProjectDto> {
    try {
      await this.checkOwner(ownerId);
      const project = this.projects.create({ id: randomUUID(), ownerId, title: input.title,
        ideaDescription: input.ideaDescription, problemStatement: input.problemStatement || null,
        targetCustomers: input.targetCustomers || null, industry: input.industry || null,
        proposedSolution: input.proposedSolution || null, innovation: input.innovation || null });
      return publicProject(await this.projects.save(project));
    } catch (error) { this.fail(error); }
  }

  async list(ownerId: string, query: ListProjectsDto): Promise<ProjectListDto> {
    try {
      await this.checkOwner(ownerId);
      const [projects, total] = await this.projects.findAndCount({ where: { ownerId,
        ...(query.search ? { title: ILike(`%${query.search.replace(/[\\%_]/g, '\\$&')}%`) } : {}),
        ...(query.status ? { status: query.status } : {}) },
        order: { createdAt: 'DESC', id: 'DESC' }, skip: (query.page - 1) * query.pageSize, take: query.pageSize });
      return { items: await this.cardMetrics(projects), total, page: query.page, pageSize: query.pageSize };
    } catch (error) { this.fail(error); }
  }

  async detail(ownerId: string, id: string): Promise<ProjectDto> {
    try {
      await this.checkOwner(ownerId);
      const project = await this.projects.findOneBy({ id, ownerId });
      if (!project) throw new NotFoundException('Project not found.');
      return publicProject(project);
    } catch (error) { this.fail(error); }
  }

  async summary(ownerId: string): Promise<ProjectSummaryDto> {
    try {
      await this.checkOwner(ownerId);
      const [counts, recent, evaluationHistory] = await Promise.all([
        this.projects.createQueryBuilder('project').select('project.status', 'status').addSelect('COUNT(*)', 'count')
          .where('project.ownerId = :ownerId', { ownerId }).groupBy('project.status').getRawMany<{ status: string; count: string }>(),
        this.projects.find({ where: { ownerId }, order: { updatedAt: 'DESC', id: 'DESC' }, take: 3 }),
        this.projects.query(`SELECT v.id, p.id AS "projectId", p.title AS "projectTitle", v.overall_score AS score, v.created_at AS "createdAt", v.result->'recommendations' AS recommendations,
          (v.submitted_brief->>'title' IS DISTINCT FROM p.title OR
           v.submitted_brief->>'ideaDescription' IS DISTINCT FROM p.idea_description OR
           v.submitted_brief->>'problemStatement' IS DISTINCT FROM p.problem_statement OR
           v.submitted_brief->>'targetCustomers' IS DISTINCT FROM p.target_customers OR
           v.submitted_brief->>'industry' IS DISTINCT FROM p.industry OR
           v.submitted_brief->>'proposedSolution' IS DISTINCT FROM p.proposed_solution OR
           v.submitted_brief->>'innovation' IS DISTINCT FROM p.innovation) AS stale
          FROM project_validations v JOIN projects p ON p.id=v.project_id
          WHERE p.owner_id=$1 AND p.deleted_at IS NULL ORDER BY v.created_at DESC, v.id DESC LIMIT 50`, [ownerId]),
      ]);
      const count = (status: string) => Number(counts.find(row => row.status === status)?.count ?? 0);
      const draft = count('draft'); const inProgress = count('in_progress'); const completed = count('completed');
      return { total: draft + inProgress + completed, draft, inProgress, completed, recentProjects: await this.cardMetrics(recent), evaluationHistory };
    } catch (error) { this.fail(error); }
  }

  async update(ownerId: string, id: string, input: UpdateProjectDto): Promise<ProjectDto> {
    try {
      await this.checkOwner(ownerId);
      const changes: Record<string, string | null> = {};
      for (const key of ['title', 'ideaDescription', 'problemStatement', 'targetCustomers', 'industry', 'proposedSolution', 'innovation', 'status'] as const) {
        if (input[key] !== undefined) changes[key] = input[key] || null;
      }
      // An empty patch still verifies ownership but does not change timestamps.
      if (!Object.keys(changes).length) return await this.detail(ownerId, id);
      const result = await this.projects.update({ id, ownerId, deletedAt: IsNull() }, changes);
      if (!result.affected) throw new NotFoundException('Project not found.');
      return await this.detail(ownerId, id);
    } catch (error) { this.fail(error); }
  }

  async remove(ownerId: string, id: string): Promise<void> {
    try {
      await this.checkOwner(ownerId);
      const result = await this.projects.softDelete({ id, ownerId, deletedAt: IsNull() });
      if (!result.affected) throw new NotFoundException('Project not found.');
    } catch (error) { this.fail(error); }
  }
}
