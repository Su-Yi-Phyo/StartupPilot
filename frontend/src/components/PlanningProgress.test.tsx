import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PlanningProgress } from './PlanningProgress';
import type { ProjectOverview } from '@/lib/projects';

const overview: ProjectOverview = { project: { id: 'one', title: 'CampusHarvest', ideaDescription: 'Campus meals', createdAt: '2026-11-26' }, metrics: { ideaScore: 75, evaluationStale: false, canvasSections: 9, featureCount: 2, inProgressFeatures: 0, completedFeatures: 1, developmentPercent: 50, milestoneCount: 1, completedMilestones: 0 }, stages: [
  { label: 'Idea Evaluated', done: true, detail: 'Evaluation saved', route: '/validation' },
  { label: 'Business Model', done: true, detail: '9 of 9 sections', route: '/business-model' },
  { label: 'Financial Assumptions', done: false, detail: 'Save a scenario', route: '/business-model' },
  { label: 'MVP Prioritized', done: true, detail: '2 of 2 scored', route: '/mvp' },
  { label: 'Roadmap Planned', done: true, detail: '1 milestone', route: '/roadmap' },
], planningPercent: 80, history: [], nextStep: { label: 'Financial Assumptions', detail: 'Save a scenario', route: '/business-model' } };
afterEach(cleanup);
describe('Dashboard planning journey', () => {
  it('shows saved planning completeness and links each independent step to its module', () => {
    render(<PlanningProgress overview={overview} projectId="one" />);
    expect(screen.getByText('4 of 5 planning steps complete')).toBeInTheDocument();
    expect(screen.getByText('80% complete')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /MVP Prioritized/ })).toHaveAttribute('href', '#/projects/one/mvp');
    expect(screen.getByRole('link', { name: /Financial Assumptions/ })).toHaveAttribute('href', '#/projects/one/business-model');
    expect(screen.getByRole('link', { name: 'Continue' })).toHaveAttribute('href', '#/projects/one/business-model');
    fireEvent.click(screen.getByText('How planning completeness is calculated'));
    expect(screen.getByText(/Steps can be completed independently/)).toBeInTheDocument();
  });
  it('offers a progress action when every planning step is complete', () => {
    render(<PlanningProgress overview={{ ...overview, stages: overview.stages.map(stage => ({ ...stage, done: true })), planningPercent: 100, nextStep: { label: 'Track your implementation', detail: 'Update feature status as you build.', route: '/mvp' } }} projectId="one" />);
    expect(screen.getByText('Planning checklist complete')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Track progress' })).toHaveAttribute('href', '#/projects/one/mvp');
  });
});
