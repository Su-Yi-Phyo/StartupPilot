import { ConflictException, HttpException, Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { ProjectsService } from '../projects/projects.service';
import { FinancialScenario } from './financial.entity';
import { FinancialAssumptionsDto, FinancialScenarioDto, SaveFinancialDto } from './financial.dto';
import { calculateFinancials } from './financial.calculator';

@Injectable()
export class FinancialService {
  private readonly logger = new Logger(FinancialService.name);
  constructor(@InjectRepository(FinancialScenario) private readonly scenarios: Repository<FinancialScenario>, private readonly projects: ProjectsService) {}
  private conflict(): never { throw new ConflictException('These assumptions changed in another session. Reload before saving.'); }
  private fail(error: unknown): never {
    if (error instanceof HttpException) throw error;
    if (error instanceof QueryFailedError && error.driverError.code === '23505') this.conflict();
    this.logger.error('Financial scenario operation failed.');
    throw new InternalServerErrorException('Unable to process your financial assumptions right now.');
  }
  private view(projectId: string, row: FinancialScenario | null): FinancialScenarioDto {
    return { projectId, assumptions: row?.assumptions ?? null, results: row ? calculateFinancials(row.assumptions) : null, version: row?.version ?? 0, updatedAt: row?.updatedAt ?? null };
  }
  async get(ownerId: string, projectId: string) {
    try { await this.projects.detail(ownerId, projectId); return this.view(projectId, await this.scenarios.findOneBy({ projectId })); }
    catch (error) { this.fail(error); }
  }
  async preview(ownerId: string, projectId: string, input: FinancialAssumptionsDto) {
    await this.projects.detail(ownerId, projectId);
    return calculateFinancials(input);
  }
  async save(ownerId: string, projectId: string, input: SaveFinancialDto) {
    try {
      await this.projects.detail(ownerId, projectId);
      const { version, ...assumptions } = input;
      // Compare-and-swap: edits from another browser cannot silently be overwritten.
      if (version === 0) await this.scenarios.insert({ projectId, assumptions, version: 1 });
      else {
        const result = await this.scenarios.update({ projectId, version }, { assumptions, version: version + 1 });
        if (!result.affected) this.conflict();
      }
      return this.view(projectId, await this.scenarios.findOneByOrFail({ projectId }));
    } catch (error) { this.fail(error); }
  }
}
