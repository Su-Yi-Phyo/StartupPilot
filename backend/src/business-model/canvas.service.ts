import { ConflictException, HttpException, Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { ProjectsService } from '../projects/projects.service';
import { BusinessModelCanvas } from './canvas.entity';
import { CanvasDto, canvasKeys, emptySections, UpdateCanvasDto } from './canvas.dto';
function publicCanvas(projectId: string, row: BusinessModelCanvas | null): CanvasDto {
  return { projectId, sections: Object.fromEntries(canvasKeys.map(key => [key, row?.sections[key] ?? ''])) as CanvasDto['sections'], version: row?.version ?? 0, updatedAt: row?.updatedAt ?? null };
}
@Injectable()
export class CanvasService {
  private readonly logger = new Logger(CanvasService.name);
  constructor(@InjectRepository(BusinessModelCanvas) private readonly canvases: Repository<BusinessModelCanvas>, private readonly projects: ProjectsService) {}
  private fail(error: unknown): never {
    if (error instanceof HttpException) throw error;
    if (error instanceof QueryFailedError && error.driverError.code === '23505') throw new ConflictException('This canvas changed in another session. Reload it before saving.');
    this.logger.error('Business model canvas operation failed.');
    throw new InternalServerErrorException('Unable to process your business model right now.');
  }
  async get(ownerId: string, projectId: string): Promise<CanvasDto> {
    try { await this.projects.detail(ownerId, projectId); return publicCanvas(projectId, await this.canvases.findOneBy({ projectId })); }
    catch (error) { this.fail(error); }
  }
  async update(ownerId: string, projectId: string, input: UpdateCanvasDto): Promise<CanvasDto> {
    try {
      await this.projects.detail(ownerId, projectId);
      const existing = await this.canvases.findOneBy({ projectId });
      if ((existing?.version ?? 0) !== input.version) throw new ConflictException('This canvas changed in another session. Reload it before saving.');
      const changes = Object.fromEntries(canvasKeys.filter(key => input.sections[key] !== undefined).map(key => [key, input.sections[key]]));
      if (!Object.keys(changes).length) return publicCanvas(projectId, existing);
      const sections = { ...emptySections(), ...existing?.sections, ...changes };
      if (!existing) await this.canvases.insert({ projectId, sections, version: 1 });
      else {
        const result = await this.canvases.update({ projectId, version: input.version }, { sections, version: input.version + 1 });
        if (!result.affected) throw new ConflictException('This canvas changed in another session. Reload it before saving.');
      }
      return publicCanvas(projectId, await this.canvases.findOneByOrFail({ projectId }));
    } catch (error) { this.fail(error); }
  }
}
