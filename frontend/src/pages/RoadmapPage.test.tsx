vi.mock('@/components/RoadmapAiPanel', () => ({ RoadmapAiPanel: () => null }));
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RoadmapPage } from './RoadmapPage';
import { getProject, listProjects, SessionExpiredError } from '@/lib/projects';
import { listFeatures } from '@/lib/mvp';
import { deleteMilestone, listMilestones, saveMilestone, type Milestone } from '@/lib/roadmap';
vi.mock('@/lib/projects', async original => ({ ...await original<typeof import('@/lib/projects')>(), getProject: vi.fn(), listProjects: vi.fn() }));
vi.mock('@/lib/mvp', async original => ({ ...await original<typeof import('@/lib/mvp')>(), listFeatures: vi.fn() }));
vi.mock('@/lib/roadmap', async original => ({ ...await original<typeof import('@/lib/roadmap')>(), listMilestones: vi.fn(), saveMilestone: vi.fn(), deleteMilestone: vi.fn() }));
const session = { accessToken: 'token', expiresAt: Date.now() + 3600000, user: { id: 'user', name: 'Alex', email: 'alex@example.com', createdAt: '2026-11-23' } };
const project = { id: 'project', title: 'Campus Meals', ideaDescription: 'Affordable meals', createdAt: '2026-11-23' };
const feature = { id: 'feature', projectId: project.id, title: 'Meal listings', description: null, priority: 'must_have' as const, status: 'done' as const, createdAt: '2026-11-23', updatedAt: '2026-11-23' };
const milestone: Milestone = { id: 'milestone', projectId: project.id, title: 'Prototype', description: 'Test the essentials', targetDate: '2026-12-15', status: 'in_progress', features: [feature], completedFeatures: 1, progressPercent: 100, createdAt: '2026-11-23', updatedAt: '2026-11-23' };
const empty = { items: [], total: 0, page: 1, pageSize: 20 };
beforeEach(() => {
  vi.resetAllMocks(); vi.mocked(getProject).mockResolvedValue(project); vi.mocked(listMilestones).mockResolvedValue(empty);
  vi.mocked(listFeatures).mockResolvedValue({ ...empty, items: [feature], total: 1, completed: 1, progressPercent: 100 });
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
});
afterEach(cleanup);
function start(id: string | undefined = 'project') { const expired = vi.fn(); render(<RoadmapPage id={id} session={session} onLogout={vi.fn()} onExpired={expired} />); return expired; }
describe('Manual roadmap', () => {
  it('creates a dated milestone with selected MVP features and displays progress', async () => {
    vi.mocked(listMilestones).mockResolvedValueOnce(empty).mockResolvedValue({ ...empty, items: [milestone], total: 1 });
    vi.mocked(saveMilestone).mockResolvedValue(milestone); start();
    fireEvent.click(await screen.findByRole('button', { name: 'Add Your First Milestone' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save Milestone' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('1–150'); expect(saveMilestone).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Milestone name'), { target: { value: milestone.title } });
    fireEvent.change(screen.getByLabelText(/Target date/), { target: { value: milestone.targetDate } });
    fireEvent.click(await screen.findByRole('checkbox', { name: /Meal listings/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Save Milestone' }));
    expect(await screen.findByRole('heading', { name: milestone.title })).toBeInTheDocument();
    expect(saveMilestone).toHaveBeenCalledWith('token', project.id, expect.objectContaining({ targetDate: milestone.targetDate, featureIds: [feature.id] }), undefined);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
  });
  it('preserves assignments on edit, supports clearing them, and confirms milestone deletion', async () => {
    vi.mocked(listMilestones).mockResolvedValue({ ...empty, items: [milestone], total: 1 });
    vi.mocked(saveMilestone).mockResolvedValue(milestone); vi.mocked(deleteMilestone).mockResolvedValue(); start();
    fireEvent.click(await screen.findByRole('button', { name: 'Edit Prototype' }));
    expect(await screen.findByRole('checkbox', { name: /Meal listings/ })).toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: 'Clear assignments' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save Milestone' }));
    await waitFor(() => expect(saveMilestone).toHaveBeenCalledWith('token', project.id, expect.objectContaining({ featureIds: [] }), milestone.id));
    fireEvent.click(await screen.findByRole('button', { name: 'Delete Prototype' }));
    expect(deleteMilestone).not.toHaveBeenCalled();
    expect(screen.getByText(/Its MVP features will be kept/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Delete Milestone' }));
    await waitFor(() => expect(deleteMilestone).toHaveBeenCalledWith('token', project.id, milestone.id));
  });
  it('retains unsaved input after a failure and handles session expiry', async () => {
    vi.mocked(saveMilestone).mockRejectedValueOnce(new Error('Unable to connect.')).mockRejectedValueOnce(new SessionExpiredError()); const expired = start();
    fireEvent.click(await screen.findByRole('button', { name: 'Add Your First Milestone' }));
    fireEvent.change(screen.getByLabelText('Milestone name'), { target: { value: milestone.title } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Milestone' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to connect.');
    expect(screen.getByLabelText('Milestone name')).toHaveValue(milestone.title);
    fireEvent.click(screen.getByRole('button', { name: 'Save Milestone' }));
    await waitFor(() => expect(expired).toHaveBeenCalledOnce());
  });
  it('lets users choose a project from the sidebar entry point', async () => {
    vi.mocked(listProjects).mockResolvedValue({ items: [project], total: 1, page: 1, pageSize: 12 });
    render(<RoadmapPage session={session} onLogout={vi.fn()} onExpired={vi.fn()} />);
    expect(await screen.findByRole('link', { name: /Campus Meals/ })).toHaveAttribute('href', '#/projects/project/roadmap');
    expect(listMilestones).not.toHaveBeenCalled();
  });
});

it('counts unique assigned features across pages and preserves selection across tabs', async () => {
  const second = { ...milestone, id: 'second', title: 'Pilot', targetDate: null, status: 'done' as const };
  vi.mocked(listMilestones).mockImplementation(async (_token, _id, page) => ({ items: page === 1 ? [milestone] : [second], total: 2, page, pageSize: 1 }));
  start();
  const metrics = await screen.findByText('Feature coverage');
  expect(metrics.nextElementSibling).toHaveTextContent('1 / 1');
  expect(screen.getByText('Total milestones').nextElementSibling).toHaveTextContent('2');
  expect(screen.getByText('1 completed')).toBeInTheDocument();
  expect(screen.getByText('Scheduling').nextElementSibling).toHaveTextContent('0 / 2');
  expect(screen.getByText('Assigned-feature completion').nextElementSibling).toHaveTextContent('100%');
  fireEvent.click(screen.getByRole('button', { name: 'Select milestone 2: Pilot' }));
  expect(screen.getByRole('heading', { name: 'Pilot' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('tab', { name: 'Milestones' }));
  expect(screen.getByRole('heading', { name: 'Unassigned MVP features' })).toBeInTheDocument();
  expect(screen.getByText('0 saved features are not linked to any milestone.')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('tab', { name: 'Timeline' }));
  expect(screen.getByRole('heading', { name: 'Pilot' })).toBeInTheDocument();
  expect(listMilestones).toHaveBeenCalledWith('token', 'project', 2, expect.any(AbortSignal));
});
it('shows zero completion for empty milestones and keeps manual status independent', async () => {
  vi.mocked(listMilestones).mockResolvedValue({ ...empty, items: [{ ...milestone, features: [], completedFeatures: 0, progressPercent: 0, status: 'done' }], total: 1 });
  start();
  await screen.findByRole('heading', { name: 'Prototype' });
  expect(screen.getByText('Assigned-feature completion').nextElementSibling).toHaveTextContent('0%');
  expect(screen.getByText('1 completed')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('tab', { name: 'Milestones' }));
  const panel = screen.getByRole('tabpanel');
  expect(within(panel).getByText('Meal listings')).toBeInTheDocument();
});

it('separates unscheduled milestones and opens the matching saved feature by ID',async()=>{
 const unscheduled={...milestone,id:'later',title:'Later pilot',targetDate:null,features:[],completedFeatures:0,progressPercent:0};
 vi.mocked(listMilestones).mockResolvedValue({...empty,items:[milestone,unscheduled],total:2});
 vi.mocked(listFeatures).mockResolvedValue({...empty,items:[feature,{...feature,id:'different',description:'Other feature with the same title'}],total:2,completed:2,progressPercent:100});
 start();
 await screen.findByRole('heading',{name:'Prototype'});
 fireEvent.click(screen.getByRole('button',{name:'Target-date timeline'}));
 expect(screen.getByRole('region',{name:'Saved target dates'})).toBeInTheDocument();
 expect(screen.getByRole('button',{name:/Prototype: start unset to 2026-12-15, duration unknown/})).toBeInTheDocument();
 expect(screen.getByRole('button',{name:'Schedule Later pilot'})).toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Schedule Later pilot'}));
 expect(screen.getByLabelText(/Target date/)).toHaveValue('');
 fireEvent.click(screen.getByRole('button',{name:'Cancel'}));
 fireEvent.click(screen.getByRole('tab',{name:'Milestones'}));
 expect(screen.getByRole('navigation',{name:'Milestone navigation'})).toBeInTheDocument();
 expect(screen.getByRole('heading',{name:'Deliverable and validation checkpoint'})).toBeVisible();
 expect(within(screen.getByRole('tabpanel')).getByText('Test the essentials')).toBeVisible();
 fireEvent.click(within(screen.getByRole('tabpanel').querySelector('.roadmap-selected') as HTMLElement).getByRole('button',{name:'Meal listings'}));
 const modal=screen.getByRole('dialog',{name:'Meal listings'});
 expect(within(modal).getByText('No description recorded.')).toBeInTheDocument();
 expect(within(modal).queryByText('Other feature with the same title')).not.toBeInTheDocument();
 expect(screen.queryByRole('button',{name:'Edit feature'})).not.toBeInTheDocument();
});
it('offers scheduling without fabricating a timeline for undated milestones',async()=>{
 vi.mocked(listMilestones).mockResolvedValue({...empty,items:[{...milestone,targetDate:null}],total:1});
 start();await screen.findByRole('heading',{name:'Prototype'});
 fireEvent.click(screen.getByRole('button',{name:'Target-date timeline'}));
 expect(screen.getByText('No target dates set yet. Schedule a milestone to begin your timeline.')).toBeInTheDocument();
 expect(screen.getByRole('button',{name:'Schedule Prototype'})).toBeInTheDocument();
 expect(screen.queryByRole('heading',{name:'December 2026'})).not.toBeInTheDocument();
});

it('renders actual inclusive schedule bars and rejects reversed form dates',async()=>{
 const scheduled={...milestone,startDate:'2026-12-01',targetDate:'2026-12-15'};
 const overlap={...scheduled,id:'overlap',title:'Parallel work',startDate:'2026-12-10',targetDate:'2026-12-20'};
 vi.mocked(listMilestones).mockResolvedValue({...empty,items:[scheduled,overlap],total:2});
 start();await screen.findByRole('heading',{name:'Prototype'});
 fireEvent.click(screen.getByRole('button',{name:'Target-date timeline'}));
 expect(screen.getByRole('button',{name:'Prototype: 2026-12-01 to 2026-12-15, 15 calendar days'})).toBeInTheDocument();
 expect(screen.getByRole('button',{name:'Parallel work: 2026-12-10 to 2026-12-20, 11 calendar days'})).toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Edit Prototype'}));
 expect(screen.getByLabelText(/Start date/)).toHaveValue('2026-12-01');
 fireEvent.change(screen.getByLabelText(/Start date/),{target:{value:'2026-12-16'}});
 fireEvent.click(screen.getByRole('button',{name:'Save Milestone'}));
 expect(screen.getByRole('alert')).toHaveTextContent('Start date must not be later');
 expect(saveMilestone).not.toHaveBeenCalled();
 fireEvent.change(screen.getByLabelText(/Start date/),{target:{value:'2026-12-05'}});
 vi.mocked(saveMilestone).mockResolvedValue({...scheduled,startDate:'2026-12-05'});
 fireEvent.click(screen.getByRole('button',{name:'Save Milestone'}));
 await waitFor(()=>expect(saveMilestone).toHaveBeenCalledWith('token','project',expect.objectContaining({startDate:'2026-12-05',targetDate:'2026-12-15'}),'milestone'));
});
