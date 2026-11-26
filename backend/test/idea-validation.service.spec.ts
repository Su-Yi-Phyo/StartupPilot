import { HttpAiProvider } from '../src/ai/http-ai.provider';
import { ConfigService } from '@nestjs/config';
import { Repository } from 'typeorm';
import { EvaluationClient } from '../src/idea-validation/evaluation.client';
import { IdeaValidationService } from '../src/idea-validation/idea-validation.service';
import { ProjectValidation } from '../src/idea-validation/project-validation.entity';
import { ProjectsService } from '../src/projects/projects.service';
import { evaluationFixture } from './evaluation.fixture';

describe('Evaluation cooldown and persistence', () => {
  let now: number;
  const records = { create: jest.fn(), save: jest.fn(), findAndCount: jest.fn() };
  const projects = { detail: jest.fn() };
  const gemini = { ensureConfigured: jest.fn(), evaluate: jest.fn() };
  let service: IdeaValidationService;
  beforeEach(() => {
    jest.resetAllMocks(); now = 100000;
    jest.spyOn(Date, 'now').mockImplementation(() => now);
    projects.detail.mockResolvedValue({ id: 'project', title: 'Test brief', ideaDescription: 'A test idea', industry: null,
      problemStatement: null, targetCustomers: null, proposedSolution: null, innovation: null });
    gemini.evaluate.mockResolvedValue({ model: 'test-model', result: evaluationFixture() });
    records.create.mockImplementation(value => value);
    records.save.mockImplementation(async value => ({ ...value, createdAt: new Date(now) }));
    service = new IdeaValidationService(records as unknown as Repository<ProjectValidation>, projects as unknown as ProjectsService,
      gemini as unknown as EvaluationClient);
  });
  afterEach(() => jest.restoreAllMocks());

  it('enforces a 60-second cooldown then saves a separate history record', async () => {
    const first = await service.create('owner', 'project');
    now += 59999;
    await expect(service.create('owner', 'project')).rejects.toMatchObject({ status: 429, response: { retryAfterSeconds: 1 } });
    now++;
    const second = await service.create('owner', 'project');
    expect(first.id).not.toBe(second.id);
    expect(records.save).toHaveBeenCalledTimes(2);
    expect(gemini.evaluate).toHaveBeenCalledTimes(2);
  });

  it('releases the active slot on failure but still applies cooldown', async () => {
    const { ServiceUnavailableException } = await import('@nestjs/common');
    gemini.evaluate.mockRejectedValueOnce(new ServiceUnavailableException('Provider unavailable.'));
    await expect(service.create('owner', 'project')).rejects.toMatchObject({ status: 503 });
    await expect(service.create('owner', 'project')).rejects.toMatchObject({ status: 429 });
    now += 60000;
    await expect(service.create('owner', 'project')).resolves.toMatchObject({ overallScore: 50 });
    expect(records.save).toHaveBeenCalledTimes(1);
  });

  it('loads existing history even if no provider key is configured', async () => {
    records.findAndCount.mockResolvedValue([[], 0]);
    await expect(service.list('owner', 'project', { page: 1, pageSize: 20 })).resolves.toEqual({ items: [], total: 0, page: 1, pageSize: 20 });
    expect(gemini.ensureConfigured).not.toHaveBeenCalled();
    expect(gemini.evaluate).not.toHaveBeenCalled();
  });

  it('rejects provider model paths and oversized model identifiers', () => {
    for (const model of ['../other', 'gemini-' + 'x'.repeat(100)]) {
      expect(() => new EvaluationClient(new HttpAiProvider(new ConfigService({ GEMINI_API_KEY: 'test-key', GEMINI_MODEL: model }))).ensureConfigured()).toThrow('not configured');
    }
  });
});
