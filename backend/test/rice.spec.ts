import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateFeatureDto } from '../src/mvp/mvp.dto';
import { riceScore } from '../src/mvp/rice.dto';
describe('RICE estimates', () => {
  const rice = { reach: 500, impact: 2, confidence: 80, effort: 2 };
  it('uses confidence as a percentage and leaves missing estimates unscored', () => {
    expect(riceScore(rice)).toBe(400); expect(riceScore(null)).toBeNull();
    expect(riceScore({ ...rice, confidence: 0 })).toBe(0);
  });
  it.each([{ reach: -1 }, { reach: 1.5 }, { effort: 0 }, { effort: 0.001 }, { confidence: 101 }, { impact: 4 }, { reach: '500' }])('rejects invalid nested estimates %j', async change => {
    const errors = await validate(plainToInstance(CreateFeatureDto, { title: 'Test', rice: { ...rice, ...change } }), { whitelist: true, forbidNonWhitelisted: true });
    expect(errors.length).toBeGreaterThan(0);
  });
  it('accepts optional scoring and clearing it', async () => {
    for (const value of [undefined, null, rice]) expect(await validate(plainToInstance(CreateFeatureDto, { title: 'Test', rice: value }))).toHaveLength(0);
  });
});
