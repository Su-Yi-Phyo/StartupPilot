import { validateMvpPlan } from '../src/mvp/mvp-plan.schema';
import { mvpPlanFixture } from './mvp-plan.fixture';
describe('MVP plan validation', () => {
  it('accepts a complete focused plan', () => expect(validateMvpPlan(mvpPlanFixture())).toEqual(mvpPlanFixture()));
  it.each([null, {}, [], { ...mvpPlanFixture(), extra: true }, { ...mvpPlanFixture(), goal: '' }, { ...mvpPlanFixture(), features: [] }, { ...mvpPlanFixture(), journey: ['Only one'] }, { ...mvpPlanFixture(), features: Array(9).fill(mvpPlanFixture().features[0]) }, { ...mvpPlanFixture(), features: Array(2).fill(mvpPlanFixture().features[0]) }, { ...mvpPlanFixture(), features: [{ ...mvpPlanFixture().features[0], priority: 'urgent' }] }, { ...mvpPlanFixture(), successCriteria: ['x'.repeat(501)] }])('rejects invalid or unbounded plans', value => expect(() => validateMvpPlan(value)).toThrow());
});
