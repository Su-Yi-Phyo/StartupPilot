import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { GenerateRoadmapDto } from '../src/roadmap/roadmap-plan.dto';

describe('Roadmap generation constraints', () => {
  const base = { acknowledgeExternalProcessing: true };
  it('accepts consent with optional valid planning constraints', async () => {
    const dto = plainToInstance(GenerateRoadmapDto, { ...base, durationWeeks: 8, startDate: '2027-02-01', teamSize: 3, sprintDurationWeeks: 2, availabilityPercent: 80, planningApproach: 'validation-first' });
    expect(await validate(dto)).toHaveLength(0);
  });
  it('keeps the existing consent-only request valid', async () => {
    expect(await validate(plainToInstance(GenerateRoadmapDto, base))).toHaveLength(0);
  });
  it.each([
    { durationWeeks: 0 }, { durationWeeks: 53 }, { teamSize: 51 }, { sprintDurationWeeks: 5 }, { availabilityPercent: 101 },
    { planningApproach: 'invented' }, { startDate: '2027-02-30' }, { unexpected: true },
  ])('rejects invalid constraint payload %j', async constraint => {
    const errors = await validate(plainToInstance(GenerateRoadmapDto, { ...base, ...constraint }), { whitelist: true, forbidNonWhitelisted: true });
    expect(errors.length).toBeGreaterThan(0);
  });
});
