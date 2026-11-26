import { CompetitorAnalysis } from '../src/competitors/competitor.schema';
export function competitorFixture(): CompetitorAnalysis {
  return { competitors: ['Existing marketplaces', 'Direct vendor sales', 'Informal student groups'].map(name => ({ name, category: 'Alternative approach', strengths: ['May have established customer relationships.'], weaknesses: ['Campus availability needs research.'] })), comparison: ['Discovery', 'Pickup', 'Audience'].map(feature => ({ feature, idea: 'Proposed campus focus', alternatives: ['Needs validation', 'Vendor-specific', 'Informal process'] })), differentiation: ['Test scheduled pickup at one campus.'], assumptions: ['Interview students and vendors to validate demand.'] };
}
