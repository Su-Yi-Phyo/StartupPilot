import { DIMENSIONS, overallScore, validateEvaluation } from '../src/idea-validation/evaluation.schema';
import { evaluationFixture } from './evaluation.fixture';

describe('Evaluation schema and scoring', () => {
  it('validates and calculates the score independently', () => {
    const result = validateEvaluation(evaluationFixture());
    expect(overallScore(result)).toBe(50);
    for (const key of DIMENSIONS) result.scores[key].score = 20;
    expect(overallScore(result)).toBe(100);
    for (const key of DIMENSIONS) result.scores[key].score = 0;
    expect(overallScore(result)).toBe(0);
  });
  it.each([-1, 21, 2.5, '10', null])('rejects an invalid score %j', score => {
    const result = evaluationFixture();
    (result.scores.problemClarity as { score: unknown }).score = score;
    expect(() => validateEvaluation(result)).toThrow('Invalid evaluation');
  });
  it.each([null, [], {}, { ...evaluationFixture(), extra: true }, { ...evaluationFixture(), overallScore: 100 },
    { ...evaluationFixture(), scores: {} }, { ...evaluationFixture(), summary: ' ' }, { ...evaluationFixture(), summary: 'x'.repeat(1501) },
    { ...evaluationFixture(), strengths: [] }, { ...evaluationFixture(), risks: Array(9).fill('risk') },
    { ...evaluationFixture(), recommendations: ['x'.repeat(601)] }, { ...evaluationFixture(), assumptions: [null] }])('rejects malformed content', value => {
    expect(() => validateEvaluation(value)).toThrow('Invalid evaluation');
  });
  it('rejects missing, oversized, or additional dimension reasoning', () => {
    for (const entry of [{ score: 10 }, { score: 10, reasoning: 'x'.repeat(1001) }, { score: 10, reasoning: 'valid', extra: 'field' }]) {
      expect(() => validateEvaluation({ ...evaluationFixture(), scores: { ...evaluationFixture().scores, problemClarity: entry } })).toThrow('Invalid evaluation');
    }
  });
  it('requires external SWOT opportunities and threats for new generations', () => {
    for (const key of ['opportunities', 'threats'] as const) {
      expect(() => validateEvaluation({ ...evaluationFixture(), [key]: [] })).toThrow('Invalid evaluation');
      const result: Record<string, unknown> = { ...evaluationFixture() }; delete result[key];
      expect(() => validateEvaluation(result)).toThrow('Invalid evaluation');
    }
  });
});
