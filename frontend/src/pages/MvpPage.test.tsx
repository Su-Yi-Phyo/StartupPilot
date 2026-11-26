vi.mock('@/components/MvpAiPanel', () => ({ MvpAiPanel: () => null }));
import { cleanup, fireEvent, within, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MvpPage } from './MvpPage';
import { getProject, listProjects, SessionExpiredError } from '@/lib/projects';
import { deleteFeature, listFeatures, saveFeature, updateFeatureStatus } from '@/lib/mvp';
vi.mock('@/lib/projects', async original => ({ ...await original<typeof import('@/lib/projects')>(), getProject: vi.fn(), listProjects: vi.fn() }));
vi.mock('@/lib/mvp', async original => ({ ...await original<typeof import('@/lib/mvp')>(), listFeatures: vi.fn(), saveFeature: vi.fn(), deleteFeature: vi.fn(), updateFeatureStatus: vi.fn() }));
const session = { accessToken: 'token', expiresAt: Date.now() + 3600000, user: { id: 'user', name: 'Alex', email: 'alex@example.com', createdAt: '2026-11-23' } };
const project = { id: 'project', title: 'Campus Meals', ideaDescription: 'Affordable meals', createdAt: '2026-11-23' };
const feature = { id: 'feature', projectId: project.id, title: 'Meal listings', description: 'Vendor offers', priority: 'must_have' as const, status: 'done' as const, createdAt: '2026-11-23', updatedAt: '2026-11-23' };
const empty = { items: [], total: 0, completed: 0, progressPercent: 0, page: 1, pageSize: 20 };
beforeEach(() => {
  vi.resetAllMocks(); vi.mocked(getProject).mockResolvedValue(project); vi.mocked(listFeatures).mockResolvedValue(empty);
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
});
afterEach(cleanup);
function start(id: string | undefined = 'project') { const expired = vi.fn(); render(<MvpPage id={id} session={session} onLogout={vi.fn()} onExpired={expired} />); return expired; }
describe('Manual MVP planner', () => {
  it('counts the complete paginated saved backlog and preserves tab keyboard navigation', async () => {
    const second={...feature,id:'second',title:'Pickup',priority:'could_have' as const,status:'in_progress' as const};
    vi.mocked(listFeatures).mockImplementation(async (_token,_id,page)=>({...empty,page,pageSize:1,total:2,items:page===1?[feature]:[second],completed:1,progressPercent:50}));
    start(); await screen.findByText('50%');
    expect(screen.getByText('Total saved features').parentElement).toHaveTextContent('2');
    expect(screen.getByText('Must-have features').parentElement).toHaveTextContent('1');
    expect(screen.getByText('Features in progress').parentElement).toHaveTextContent('1');
    fireEvent.keyDown(screen.getByRole('tab',{name:'Release Plan'}),{key:'End'});
    expect(screen.getByRole('tab',{name:'Prioritization'})).toHaveFocus();
    expect(within(screen.getByRole('tabpanel')).getByRole('table')).toHaveTextContent('Pickup');
    expect(listFeatures).toHaveBeenCalledWith('token','project',2,expect.any(AbortSignal),'rice');
  });

  it('saves user RICE estimates while preserving manual priority, and requests server ranking', async () => {
    vi.mocked(listFeatures).mockResolvedValue({ ...empty, items: [feature], total: 1, completed: 1, progressPercent: 100 });
    vi.mocked(saveFeature).mockResolvedValue(feature); start();
    fireEvent.click(await screen.findByRole('tab', { name:'Feature Backlog' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Prioritization' }));
    fireEvent.change(await screen.findByLabelText('Sort features'), { target: { value: 'rice' } });
    await waitFor(() => expect(listFeatures).toHaveBeenLastCalledWith('token', 'project', 1, expect.any(AbortSignal), 'rice'));
    fireEvent.click(await screen.findByRole('button', { name: 'Edit Meal listings' }));
    fireEvent.click(screen.getByLabelText('Use RICE prioritization'));
    fireEvent.change(screen.getByLabelText('Reach · customers / quarter'), { target: { value: '500' } });
    fireEvent.change(screen.getByLabelText('Impact'), { target: { value: '2' } });
    fireEvent.change(screen.getByLabelText('Confidence · %'), { target: { value: '80' } });
    fireEvent.change(screen.getByLabelText('Effort · person-months'), { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Feature' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('positive effort'); expect(saveFeature).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Effort · person-months'), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Feature' }));
    await waitFor(() => expect(saveFeature).toHaveBeenCalledWith('token', 'project', expect.objectContaining({ rice: { reach: 500, impact: 2, confidence: 80, effort: 2 }, priority: 'must_have', status: 'done' }), 'feature'));
  });
  it('creates a feature and displays server-calculated completion', async () => {
    vi.mocked(listFeatures).mockResolvedValueOnce(empty).mockResolvedValue({ ...empty, items: [feature], total: 1, completed: 1, progressPercent: 100 });
    vi.mocked(saveFeature).mockResolvedValue(feature); start();
    fireEvent.click(await screen.findByRole('tab', { name:'Feature Backlog' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Add Your First Feature' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save Feature' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('1–150');
    expect(saveFeature).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Feature name'), { target: { value: feature.title } });
    fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'done' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Feature' }));
    expect(await screen.findByText(feature.title)).toBeInTheDocument();
    expect(screen.getByText('100%')).toBeInTheDocument();
    expect(saveFeature).toHaveBeenCalledWith('token', project.id, expect.objectContaining({ title: feature.title, status: 'done', priority: 'must_have' }), undefined);
  });
  it('prefills edits and confirms deletion before sending', async () => {
    vi.mocked(listFeatures).mockResolvedValue({ ...empty, items: [feature], total: 1, completed: 1, progressPercent: 100 });
    vi.mocked(saveFeature).mockResolvedValue(feature); vi.mocked(deleteFeature).mockResolvedValue(); start();
    fireEvent.click(await screen.findByRole('tab', { name:'Feature Backlog' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Edit Meal listings' }));
    expect(screen.getByLabelText('Feature name')).toHaveValue(feature.title);
    fireEvent.change(screen.getByLabelText('Priority'), { target: { value: 'could_have' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Feature' }));
    await waitFor(() => expect(saveFeature).toHaveBeenCalledWith('token', project.id, expect.objectContaining({ priority: 'could_have' }), feature.id));
    fireEvent.click(await screen.findByRole('button', { name: 'Delete Meal listings' }));
    expect(deleteFeature).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Delete Feature' }));
    await waitFor(() => expect(deleteFeature).toHaveBeenCalledWith('token', project.id, feature.id));
  });
  it('preserves edits after a save error and handles expired sessions', async () => {
    vi.mocked(saveFeature).mockRejectedValueOnce(new Error('Unable to connect.')).mockRejectedValueOnce(new SessionExpiredError()); const expired = start();
    fireEvent.click(await screen.findByRole('tab', {name:'Feature Backlog'}));
    fireEvent.click(await screen.findByRole('tab', { name:'Feature Backlog' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Add Your First Feature' }));
    fireEvent.change(screen.getByLabelText('Feature name'), { target: { value: feature.title } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Feature' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to connect.');
    expect(screen.getByLabelText('Feature name')).toHaveValue(feature.title);
    fireEvent.click(screen.getByRole('button', { name: 'Save Feature' }));
    await waitFor(() => expect(expired).toHaveBeenCalledOnce());
  });
  it('shows project selection from the sidebar entry point', async () => {
    vi.mocked(listProjects).mockResolvedValue({ items: [project], total: 1, page: 1, pageSize: 12 });
    const expired = vi.fn(); render(<MvpPage session={session} onLogout={vi.fn()} onExpired={expired} />);
    expect(await screen.findByRole('link', { name: /Campus Meals/ })).toHaveAttribute('href', '#/projects/project/mvp');
    expect(listFeatures).not.toHaveBeenCalled();
  });
});

it('patches only status and updates actual saved metrics after success',async()=>{
 vi.mocked(listFeatures).mockResolvedValue({...empty,items:[{...feature,status:'todo'}],total:1});
 vi.mocked(updateFeatureStatus).mockResolvedValue(feature);
 start();fireEvent.click(await screen.findByRole('tab',{name:'Feature Backlog'}));
 fireEvent.change(await screen.findByLabelText('Status for Meal listings'),{target:{value:'done'}});
 await waitFor(()=>expect(updateFeatureStatus).toHaveBeenCalledWith('token','project','feature','done'));
 expect(await screen.findByText('Feature status saved.')).toBeInTheDocument();
 expect(screen.getByLabelText('Status for Meal listings')).toHaveValue('done');
 expect(screen.getByRole('progressbar',{name:'Development completion'})).toHaveAttribute('aria-valuenow','100');
});
it('keeps the previous status after an update error',async()=>{
 vi.mocked(listFeatures).mockResolvedValue({...empty,items:[feature],total:1});
 vi.mocked(updateFeatureStatus).mockRejectedValue(new Error('Unable to connect.'));
 start();fireEvent.click(await screen.findByRole('tab',{name:'Feature Backlog'}));
 fireEvent.change(await screen.findByLabelText('Status for Meal listings'),{target:{value:'todo'}});
 expect(await screen.findByRole('alert')).toHaveTextContent('Unable to connect.');
 expect(screen.getByLabelText('Status for Meal listings')).toHaveValue('done');
});
