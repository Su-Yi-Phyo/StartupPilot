import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ProjectCard } from './ProjectCard';
afterEach(cleanup);
const project = { id: 'project', title: 'CampusHarvest', ideaDescription: 'Campus meals', createdAt: '2026-11-25', ideaScore: 50, featureCount: 5, completedFeatures: 2, progressPercent: 40 };
describe('Saved project card metrics', () => {
  it('renders the saved score and actual feature completion', () => {
    render(<ProjectCard project={project} />);
    expect(screen.getByText('50/100')).toBeInTheDocument(); expect(screen.getByText('40%')).toBeInTheDocument(); expect(screen.getByText('2 of 5 features Done')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '40');
  });
  it('keeps a zero score and flags evaluations from an earlier brief', () => {
    render(<ProjectCard project={{ ...project, ideaScore: 0, evaluationStale: true, progressPercent: 0, completedFeatures: 0 }} />);
    expect(screen.getByText('0/100')).toBeInTheDocument(); expect(screen.getByText('Earlier brief')).toBeInTheDocument(); expect(screen.getByText('0%')).toBeInTheDocument();
  });
});
