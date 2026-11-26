import { validateCompetitorAnalysis } from '../src/competitors/competitor.schema';
import { competitorFixture } from './competitor.fixture';
describe('Competitor analysis schema', () => {
  it('accepts a complete analysis', () => expect(validateCompetitorAnalysis(competitorFixture())).toEqual(competitorFixture()));
  it.each([null, {}, [], { ...competitorFixture(), extra: true }, { ...competitorFixture(), competitors: [] }, { ...competitorFixture(), comparison: [{ feature: 'Price', idea: 'Unknown', alternatives: [] }] }, { ...competitorFixture(), differentiation: ['x'.repeat(501)] }, { ...competitorFixture(), assumptions: [''] }, { ...competitorFixture(), competitors: Array(3).fill(competitorFixture().competitors[0]) }])('rejects malformed or unbounded output', value => expect(() => validateCompetitorAnalysis(value)).toThrow());
});
