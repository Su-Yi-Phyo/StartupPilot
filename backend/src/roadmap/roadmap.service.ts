import { BadRequestException, HttpException, Injectable, InternalServerErrorException, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { ProjectsService } from '../projects/projects.service';
import { ListFeaturesDto } from '../mvp/mvp.dto';
import { MvpFeature } from '../mvp/mvp.entity';
import { Milestone } from './milestone.entity';
import { CreateMilestoneDto, MilestoneDto, MilestoneListDto, UpdateMilestoneDto } from './roadmap.dto';
function publicMilestone(row: Milestone): MilestoneDto {
  const { id, projectId, title, description, startDate, targetDate, status, createdAt, updatedAt } = row;
  const features = (row.features ?? []).map(({ id, title, status }) => ({ id, title, status })).sort((a, b) => a.id.localeCompare(b.id));
  const completedFeatures = features.filter(feature => feature.status === 'done').length;
  return { id, projectId, title, description, startDate, targetDate, status, features, completedFeatures, progressPercent: features.length ? Math.round(completedFeatures / features.length * 100) : 0, createdAt, updatedAt };
}
@Injectable()
export class RoadmapService {
  private readonly logger = new Logger(RoadmapService.name);
  constructor(@InjectRepository(Milestone) private readonly milestones: Repository<Milestone>, private readonly projects: ProjectsService, private readonly database: DataSource) {}
  private fail(error: unknown): never {
    if (error instanceof HttpException) throw error;
    this.logger.error('Roadmap operation failed.');
    throw new InternalServerErrorException('Unable to process your roadmap right now.');
  }
  private validateSchedule(start?: string | null, end?: string | null) {
    if (start && end && start > end) throw new BadRequestException('Start date must not be later than target date.');
  }
  private async assigned(manager: EntityManager, projectId: string, ids: string[]) {
    if (!ids.length) return [];
    const features = await manager.getRepository(MvpFeature).findBy({ projectId, id: In(ids) });
    if (features.length !== ids.length) throw new BadRequestException('Selected features must exist in this project.');
    return features;
  }
  async list(ownerId: string, projectId: string, query: ListFeaturesDto): Promise<MilestoneListDto> {
    try {
      await this.projects.detail(ownerId, projectId);
      const [items, total] = await this.milestones.findAndCount({ where: { projectId }, relations: { features: true }, order: { targetDate: 'ASC', sortOrder: 'ASC', createdAt: 'ASC', id: 'ASC' }, skip: (query.page - 1) * query.pageSize, take: query.pageSize });
      return { items: items.map(publicMilestone), total, page: query.page, pageSize: query.pageSize };
    } catch (error) { this.fail(error); }
  }
  async create(ownerId: string, projectId: string, input: CreateMilestoneDto): Promise<MilestoneDto> {
    try {
      await this.projects.detail(ownerId, projectId);
      return await this.database.transaction(async manager => {
        await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', ['roadmap-plan:' + projectId]);
        this.validateSchedule(input.startDate, input.targetDate);
        const features = await this.assigned(manager, projectId, input.featureIds ?? []);
        const repo = manager.getRepository(Milestone);
        return publicMilestone(await repo.save(repo.create({ id: randomUUID(), projectId, title: input.title, description: input.description || null, startDate: input.startDate ?? null, targetDate: input.targetDate ?? null, status: input.status ?? 'todo', features })));
      });
    } catch (error) { this.fail(error); }
  }
  async update(ownerId: string, projectId: string, id: string, input: UpdateMilestoneDto): Promise<MilestoneDto> {
    try {
      await this.projects.detail(ownerId, projectId);
      return await this.database.transaction(async manager => {
        await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', ['roadmap-plan:' + projectId]);
        const repo = manager.getRepository(Milestone);
        const row = await repo.findOne({ where: { id, projectId }, lock: { mode: 'pessimistic_write' } });
        if (!row) throw new NotFoundException('Milestone not found.');
        for (const key of ['title', 'description', 'startDate', 'targetDate', 'status'] as const) if (input[key] !== undefined) (row as unknown as Record<string, unknown>)[key] = input[key] || null;
        this.validateSchedule(row.startDate, row.targetDate);
        if (input.featureIds !== undefined) row.features = await this.assigned(manager, projectId, input.featureIds);
        await repo.save(row);
        const saved = await repo.findOneOrFail({ where: { id, projectId }, relations: { features: true } });
        return publicMilestone(saved);
      });
    } catch (error) { this.fail(error); }
  }
  async remove(ownerId: string, projectId: string, id: string): Promise<void> {
    try {
      await this.projects.detail(ownerId, projectId);
      const result = await this.milestones.delete({ id, projectId });
      if (!result.affected) throw new NotFoundException('Milestone not found.');
    } catch (error) { this.fail(error); }
  }
}
