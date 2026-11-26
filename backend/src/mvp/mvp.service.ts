import { HttpException, Injectable, InternalServerErrorException, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { Repository } from 'typeorm';
import { ProjectsService } from '../projects/projects.service';
import { MvpFeature } from './mvp.entity';
import { CreateFeatureDto, FeatureDto, FeatureListDto, ListFeaturesDto, UpdateFeatureDto } from './mvp.dto';
import { riceScore } from './rice.dto';
function publicFeature(feature: MvpFeature): FeatureDto {
  const { id, projectId, title, description, priority, status, createdAt, updatedAt } = feature;
  return { id, projectId, title, description, priority, status, createdAt, updatedAt, rice: feature.rice ?? null, riceScore: riceScore(feature.rice) };
}
@Injectable()
export class MvpService {
  private readonly logger = new Logger(MvpService.name);
  constructor(@InjectRepository(MvpFeature) private readonly features: Repository<MvpFeature>, private readonly projects: ProjectsService) {}
  private fail(error: unknown): never {
    if (error instanceof HttpException) throw error;
    this.logger.error('MVP feature operation failed.');
    throw new InternalServerErrorException('Unable to process MVP features right now.');
  }
  async list(ownerId: string, projectId: string, query: ListFeaturesDto): Promise<FeatureListDto> {
    try {
      await this.projects.detail(ownerId, projectId);
      const rows = this.features.createQueryBuilder('feature').where('feature.projectId = :projectId', { projectId });
      if (query.sort === 'rice') rows.orderBy("CASE WHEN feature.rice IS NULL THEN NULL ELSE ROUND(((feature.rice->>'reach')::numeric * (feature.rice->>'impact')::numeric * (feature.rice->>'confidence')::numeric / 100 / (feature.rice->>'effort')::numeric), 2) END", 'DESC', 'NULLS LAST');
      else rows.orderBy('feature.createdAt', 'ASC');
      rows.addOrderBy('feature.createdAt', 'ASC').addOrderBy('feature.id', 'ASC');
      const [[items, total], completed] = await Promise.all([
        rows.skip((query.page - 1) * query.pageSize).take(query.pageSize).getManyAndCount(),
        this.features.countBy({ projectId, status: 'done' }),
      ]);
      return { items: items.map(publicFeature), total, completed, progressPercent: total ? Math.round(completed / total * 100) : 0, page: query.page, pageSize: query.pageSize };
    } catch (error) { this.fail(error); }
  }
  async create(ownerId: string, projectId: string, input: CreateFeatureDto): Promise<FeatureDto> {
    try {
      await this.projects.detail(ownerId, projectId);
      return publicFeature(await this.features.save(this.features.create({ id: randomUUID(), projectId, title: input.title,
        description: input.description || null, priority: input.priority ?? 'must_have', status: input.status ?? 'todo', rice: input.rice ?? null })));
    } catch (error) { this.fail(error); }
  }
  async update(ownerId: string, projectId: string, id: string, input: UpdateFeatureDto): Promise<FeatureDto> {
    try {
      await this.projects.detail(ownerId, projectId);
      const changes: Partial<MvpFeature> = {};
      if (input.rice !== undefined) changes.rice = input.rice;
      for (const key of ['title', 'description', 'priority', 'status'] as const) if (input[key] !== undefined) Object.assign(changes, { [key]: input[key] || null });
      if (Object.keys(changes).length) {
        const result = await this.features.update({ id, projectId }, changes);
        if (!result.affected) throw new NotFoundException('Feature not found.');
      }
      const feature = await this.features.findOneBy({ id, projectId });
      if (!feature) throw new NotFoundException('Feature not found.');
      return publicFeature(feature);
    } catch (error) { this.fail(error); }
  }
  async remove(ownerId: string, projectId: string, id: string): Promise<void> {
    try {
      await this.projects.detail(ownerId, projectId);
      const result = await this.features.delete({ id, projectId });
      if (!result.affected) throw new NotFoundException('Feature not found.');
    } catch (error) { this.fail(error); }
  }
}
