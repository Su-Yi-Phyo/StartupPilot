import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { QueryFailedError, Repository } from 'typeorm';
import { ProjectsService } from '../projects/projects.service';
import { ListProjectsDto } from '../projects/project.dto';
import { ProjectValidation } from './project-validation.entity';
import { AssumptionValidation, assumptionStatuses } from './assumption-validation.entity';
import { CreateAssumptionValidationDto, UpdateAssumptionValidationDto } from './assumption-validation.dto';
@Injectable()
export class AssumptionValidationService {
  constructor(@InjectRepository(AssumptionValidation) private readonly records: Repository<AssumptionValidation>, @InjectRepository(ProjectValidation) private readonly evaluations: Repository<ProjectValidation>, private readonly projects: ProjectsService) {}
  async list(ownerId: string, projectId: string, query: ListProjectsDto) {
    await this.projects.detail(ownerId, projectId);
    const [items, total] = await this.records.findAndCount({ where: { projectId }, order: { createdAt: 'DESC', id: 'DESC' }, skip: (query.page - 1) * query.pageSize, take: query.pageSize });
    const rows = await this.records.createQueryBuilder('record').select('record.status', 'status').addSelect('COUNT(*)::int', 'count').where('record.projectId = :projectId', { projectId }).groupBy('record.status').getRawMany<{ status: string; count: number }>();
    const counts = Object.fromEntries(assumptionStatuses.map(status => [status, Number(rows.find(row => row.status === status)?.count ?? 0)]));
    return { items, total, page: query.page, pageSize: query.pageSize, counts, concluded: counts.supported + counts.contradicted };
  }
  async create(ownerId: string, projectId: string, input: CreateAssumptionValidationDto) {
    await this.projects.detail(ownerId, projectId);
    const source = await this.evaluations.findOneBy({ id: input.sourceEvaluationId, projectId });
    if (!source) throw new NotFoundException('Source evaluation not found.');
    const text = source.result.assumptions[input.sourceAssumptionIndex];
    if (typeof text !== 'string' || !text.trim()) throw new BadRequestException('Select an assumption from the saved evaluation.');
    try {
      return await this.records.save(this.records.create({ id: randomUUID(), projectId, sourceEvaluationId: source.id, sourceAssumptionIndex: input.sourceAssumptionIndex, assumptionText: text, testingMethod: '', evidenceFindings: '', status: 'untested', version: 1 }));
    } catch (error) {
      if (error instanceof QueryFailedError && error.driverError.code === '23505') throw new ConflictException('This assumption is already tracked. Refresh the tracker to view it.');
      throw error;
    }
  }
  async update(ownerId: string, projectId: string, id: string, input: UpdateAssumptionValidationDto) {
    await this.projects.detail(ownerId, projectId);
    if (!await this.records.findOneBy({ id, projectId })) throw new NotFoundException('Validation record not found.');
    const testingMethod = input.testingMethod.trim(), evidenceFindings = input.evidenceFindings.trim();
    if (input.status !== 'untested' && !testingMethod) throw new BadRequestException('Add a testing method before updating the status.');
    if (['supported', 'contradicted'].includes(input.status) && !evidenceFindings) throw new BadRequestException('Record evidence and findings before saving a conclusion.');
    const result = await this.records.update({ id, projectId, version: input.version }, { testingMethod, evidenceFindings, status: input.status, version: input.version + 1 });
    if (!result.affected) throw new ConflictException('This record changed in another session. Reload before saving.');
    return this.records.findOneByOrFail({ id, projectId });
  }
}
