import { DIMENSIONS, Evaluation } from '../src/idea-validation/evaluation.schema';

export function evaluationFixture(): Evaluation {
  return { summary: 'A clear concept requiring customer research.',
    scores: Object.fromEntries(DIMENSIONS.map(key => [key, { score: 10, reasoning: 'The brief explains the idea but provides limited supporting evidence.' }])) as Evaluation['scores'],
    strengths: ['Identifies a customer problem.'], weaknesses: ['Demand is not externally verified.'],
    opportunities: ['Explore potential campus vendor partnerships.'], threats: ['Other purchasing options may limit adoption; validate with interviews.'],
    risks: ['Customer adoption may be limited.'], recommendations: ['Interview target customers.'], assumptions: ['Customers are willing to adopt a new service.'] };
}
