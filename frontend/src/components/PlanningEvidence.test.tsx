import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { PlanningEvidence } from './PlanningEvidence';
afterEach(cleanup);
it('shows generation-time evidence and limits without claiming that it caused every suggestion', () => {
 render(<PlanningEvidence evidence={{ total: 21, omitted: 1, records: [{ id: 'reference', sourceEvaluationId: 'source', version: 2, updatedAt: '2026-11-26T00:00:00Z', assumption: 'Vendors accept subscriptions', testingMethod: 'Five interviews', status: 'contradicted', findings: 'Four rejected the fee' }] }} />);
 expect(screen.getByText('Vendors accept subscriptions')).toBeInTheDocument();
 expect(screen.getByText(/Four rejected/)).toBeInTheDocument();
 expect(screen.getByText(/inclusion does not mean every finding changed the plan/)).toBeInTheDocument();
 expect(screen.getByText(/older records were not included/)).toBeInTheDocument();
 expect(screen.getByText(/Version 2/)).toBeInTheDocument();
});
it('handles older drafts and absent research without inventing evidence', () => {
 const view = render(<PlanningEvidence />); expect(screen.queryByRole('region')).not.toBeInTheDocument();
 view.rerender(<PlanningEvidence evidence={{ total: 0, omitted: 0, records: [] }} />);
 expect(screen.getByText(/No completed assumption tests were available/)).toBeInTheDocument();
});

it('hides internal references in the Business Model presentation while retaining meaningful outcomes', () => {
 const id='12345678-1234-1234-1234-123456789abc';
 render(<PlanningEvidence hideReferences evidence={{total:1,omitted:0,records:[{id,sourceEvaluationId:id,version:1,updatedAt:'2026-11-26T00:00:00Z',assumption:'Vendors accept subscriptions',testingMethod:'Interviews',status:'contradicted',findings:'Four declined'}]}} />);
 expect(screen.getByText('Vendors accept subscriptions')).toBeInTheDocument();
 expect(screen.getByText(/Contradicted/)).toBeInTheDocument();
 expect(screen.queryByText(new RegExp(id))).not.toBeInTheDocument();
});
