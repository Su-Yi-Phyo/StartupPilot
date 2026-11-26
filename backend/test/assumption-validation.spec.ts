import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { validate } from 'class-validator';
import { AssumptionValidationService } from '../src/idea-validation/assumption-validation.service';
import { CreateAssumptionValidationDto, UpdateAssumptionValidationDto } from '../src/idea-validation/assumption-validation.dto';
describe('Assumption validation ownership and persistence', () => {
  let service: AssumptionValidationService;
  const records = { create: jest.fn((v: unknown) => v), save: jest.fn(async (v: unknown) => v), findOneBy: jest.fn(), update: jest.fn(), findOneByOrFail: jest.fn() };
  const evaluations = { findOneBy: jest.fn() }, projects = { detail: jest.fn() };
  beforeEach(() => { jest.clearAllMocks(); projects.detail.mockResolvedValue({ id: 'p' }); evaluations.findOneBy.mockResolvedValue({ id: 'e', result: { assumptions: ['Saved source text'] } }); service = new AssumptionValidationService(records as any, evaluations as any, projects as any); });
  it('copies the saved assumption and scopes its source to the owned project', async () => {
    const result = await service.create('owner', 'p', { sourceEvaluationId: 'e', sourceAssumptionIndex: 0 });
    expect(projects.detail).toHaveBeenCalledWith('owner', 'p'); expect(evaluations.findOneBy).toHaveBeenCalledWith({ id: 'e', projectId: 'p' });
    expect(result).toMatchObject({ assumptionText: 'Saved source text', status: 'untested', version: 1 });
  });
  it('blocks other owners before reading or writing records', async () => {
    projects.detail.mockRejectedValue(new NotFoundException());
    await expect(service.create('other', 'p', { sourceEvaluationId: 'e', sourceAssumptionIndex: 0 })).rejects.toThrow(NotFoundException);
    await expect(service.update('other', 'p', 'r', {} as any)).rejects.toThrow(NotFoundException);
    await expect(service.list('other', 'p', {} as any)).rejects.toThrow(NotFoundException);
    expect(evaluations.findOneBy).not.toHaveBeenCalled(); expect(records.update).not.toHaveBeenCalled();
  });
  it('rejects foreign evaluations and invalid assumption indices', async () => {
    await expect(service.create('owner', 'p', { sourceEvaluationId: 'e', sourceAssumptionIndex: 5 })).rejects.toThrow(BadRequestException);
    evaluations.findOneBy.mockResolvedValue(null);
    await expect(service.create('owner', 'p', { sourceEvaluationId: 'other', sourceAssumptionIndex: 0 })).rejects.toThrow(NotFoundException);
  });
  it('requires evidence and methods for conclusions and scopes versioned updates', async () => {
    records.findOneBy.mockResolvedValue({ id: 'r' });
    const input = { testingMethod: 'Interview vendors', evidenceFindings: '', status: 'supported' as const, version: 1 };
    await expect(service.update('owner', 'p', 'r', input)).rejects.toThrow(BadRequestException);
    records.update.mockResolvedValue({ affected: 1 }); records.findOneByOrFail.mockResolvedValue({ id: 'r', version: 2 });
    await service.update('owner', 'p', 'r', { ...input, evidenceFindings: '8 of 10 agreed' });
    expect(records.update).toHaveBeenCalledWith({ id: 'r', projectId: 'p', version: 1 }, { testingMethod: input.testingMethod, evidenceFindings: '8 of 10 agreed', status: 'supported', version: 2 });
    records.update.mockResolvedValue({ affected: 0 });
    await expect(service.update('owner', 'p', 'r', { ...input, evidenceFindings: 'Evidence' })).rejects.toThrow(ConflictException);
  });
  it('validates IDs, indices, statuses and text limits', async () => {
    expect((await validate(Object.assign(new CreateAssumptionValidationDto(), { sourceEvaluationId: 'bad', sourceAssumptionIndex: -1 }))).length).toBe(2);
    expect((await validate(Object.assign(new UpdateAssumptionValidationDto(), { status: 'invalid', version: 0, testingMethod: 'x'.repeat(2001), evidenceFindings: 'x'.repeat(10001) }))).length).toBe(4);
  });
});
