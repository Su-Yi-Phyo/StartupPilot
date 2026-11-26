import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RoadmapAiPanel } from './RoadmapAiPanel';
import { getRoadmapPlan, generateRoadmapPlan, applyRoadmapPlan, RoadmapPlanError, type RoadmapPlan } from '@/lib/roadmap-plan';
vi.mock('@/lib/roadmap-plan', async original => ({ ...await original<typeof import('@/lib/roadmap-plan')>(), getRoadmapPlan: vi.fn(), generateRoadmapPlan: vi.fn(), applyRoadmapPlan: vi.fn() }));
const features = [{ id: 'feature-1', title: 'Reservations', status: 'todo' }, { id: 'feature-2', title: 'Collection', status: 'done' }];
const plan: RoadmapPlan = { strategy: 'Build the reservation journey first.', milestones: [{ title: 'Prototype', description: 'Test reservations', featureIds: ['feature-1'], targetDate: null }, { title: 'Pilot', description: 'Test collection', featureIds: ['feature-2'], targetDate: null }], risks: ['Team capacity needs confirmation.'] };
beforeEach(() => { vi.resetAllMocks(); vi.mocked(getRoadmapPlan).mockResolvedValue({ projectId: 'project', plan: null, version: 0, updatedAt: null, features }); });
afterEach(cleanup);
function start() { const onApplied = vi.fn(); render(<RoadmapAiPanel token="token" projectId="project" onExpired={vi.fn()} onApplied={onApplied} />); return onApplied; }
async function generate() { await screen.findByRole('button', { name: 'Generate Roadmap' }); fireEvent.click(screen.getByRole('button', { name: 'Generate Roadmap' })); }
describe('Roadmap AI review', () => {
  it('offers a concise generation panel, shows loading, and applies reordered reviewed milestones', async () => {
    let resolve!: (v: { plan: RoadmapPlan; version: number }) => void;
    vi.mocked(generateRoadmapPlan).mockImplementation(() => new Promise(done => { resolve = done; }));
    vi.mocked(applyRoadmapPlan).mockResolvedValue({ projectId: 'project', plan, version: 1, updatedAt: '2026-11-25', added: 1 });
    const applied = start(); expect(await screen.findByRole('button', { name: 'Generate Roadmap' })).toBeEnabled(); expect(screen.queryByRole('checkbox')).not.toBeInTheDocument(); expect(screen.queryByText(/API credit|may retry once|external AI provider/)).not.toBeInTheDocument(); expect(generateRoadmapPlan).not.toHaveBeenCalled();
    await generate(); expect(await screen.findByText('Planning your path to release…')).toBeInTheDocument(); resolve({ plan, version: 0 });
    await screen.findByLabelText('Sequencing strategy');
    fireEvent.click(screen.getByRole('button', { name: 'Move milestone 2 up' }));
    expect(screen.getAllByLabelText('Milestone title')[0]).toHaveValue('Pilot');
    fireEvent.change(screen.getAllByLabelText('Target date (optional)')[0], { target: { value: '2027-01-10' } });
    fireEvent.click(screen.getByLabelText('Add milestone 2'));
    expect(applyRoadmapPlan).not.toHaveBeenCalled(); fireEvent.click(screen.getByRole('button', { name: 'Apply reviewed roadmap' }));
    await waitFor(() => expect(applyRoadmapPlan).toHaveBeenCalledWith('token', 'project', expect.objectContaining({ milestones: [expect.objectContaining({ title: 'Pilot', targetDate: '2027-01-10' }), expect.objectContaining({ title: 'Prototype' })] }), 0, [0]));
    await waitFor(() => expect(applied).toHaveBeenCalledWith('Roadmap plan saved. 1 milestone added.'));
  });
  it('preserves unsaved text after an assignment conflict', async () => {
    vi.mocked(generateRoadmapPlan).mockResolvedValue({ plan, version: 0 }); vi.mocked(applyRoadmapPlan).mockRejectedValue(new RoadmapPlanError('An assignment changed. Reload and review.'));
    start(); await generate(); fireEvent.change(await screen.findByLabelText('Sequencing strategy'), { target: { value: 'My reviewed strategy' } }); fireEvent.click(screen.getByRole('button', { name: 'Apply reviewed roadmap' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('An assignment changed'); expect(screen.getByLabelText('Sequencing strategy')).toHaveValue('My reviewed strategy');
  });
  it('requires saved features before AI generation', async () => {
    vi.mocked(getRoadmapPlan).mockResolvedValue({ projectId: 'project', plan: null, version: 0, updatedAt: null, features: [] }); start();
    expect(await screen.findByText(/before generating your roadmap/)).toBeInTheDocument(); expect(screen.queryByRole('button', { name: 'Generate Roadmap' })).not.toBeInTheDocument();
  });
  it('edits saved notes without selecting milestones to add again', async () => {
    vi.mocked(getRoadmapPlan).mockResolvedValue({ projectId: 'project', plan, version: 3, updatedAt: '2026-11-25', features }); start(); fireEvent.click(await screen.findByRole('button', { name: 'Edit plan notes' }));
    expect(screen.getByLabelText('Add milestone 1')).not.toBeChecked(); expect(screen.getByLabelText('Add milestone 2')).not.toBeChecked();
  });
});

it('keeps a compact draft unsaved across tab changes and labels historical notes', async () => {
  vi.mocked(generateRoadmapPlan).mockResolvedValue({ plan, version: 0 });
  const props = { token: 'token', projectId: 'project', onExpired: vi.fn(), onApplied: vi.fn() };
  const view = render(<RoadmapAiPanel {...props} compact showNotes={false}/>);
  fireEvent.click(screen.getByRole('button', { name: 'Generate roadmap' }));
  await generate();
  expect(await screen.findByText(/An unsaved roadmap draft is ready/)).toBeInTheDocument();
  expect(applyRoadmapPlan).not.toHaveBeenCalled();
  view.rerender(<RoadmapAiPanel {...props} compact showNotes/>);
  fireEvent.change(screen.getByLabelText('Sequencing strategy'), {target: {value: 'Keep my draft'}});
  view.rerender(<RoadmapAiPanel {...props} compact showNotes={false}/>);
  view.rerender(<RoadmapAiPanel {...props} compact showNotes/>);
  expect(screen.getByLabelText('Sequencing strategy')).toHaveValue('Keep my draft');
});

it('opens header setup and review dialogs and retains edits and selections when reopened',async()=>{
 HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
 HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
 vi.mocked(generateRoadmapPlan).mockResolvedValue({plan,version:0});
 vi.mocked(applyRoadmapPlan).mockResolvedValue({projectId:'project',plan,version:1,updatedAt:'2026-11-27',added:1});
 const props={token:'token',projectId:'project',onExpired:vi.fn(),onApplied:vi.fn(),compact:true,triggerTarget:'roadmap-test-header'};
 const view=render(<><div id="roadmap-test-header"/><RoadmapAiPanel {...props} showNotes={false}/></>);
 await waitFor(()=>expect(screen.getByRole('button',{name:'Generate roadmap'})).toBeEnabled());
 expect(document.getElementById('roadmap-test-header')).toContainElement(screen.getByRole('button',{name:'Generate roadmap'}));
 expect(screen.queryByText('AI roadmap planning')).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Generate roadmap'}));
 expect(screen.getByRole('dialog',{name:'Generate development roadmap'})).toBeInTheDocument();
 expect(screen.getByText(/Create an actionable delivery sequence from your saved MVP features/)).toBeInTheDocument();
 expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();expect(screen.queryByText(/API credit|may retry once|external AI provider/)).not.toBeInTheDocument();
 await generate();
 expect(await screen.findByRole('dialog',{name:'Review your roadmap'})).toBeInTheDocument();
 fireEvent.change(screen.getByLabelText('Sequencing strategy'),{target:{value:'Preserve reviewed strategy'}});
 fireEvent.click(screen.getByLabelText('Add milestone 2'));
 fireEvent.click(screen.getByRole('button',{name:'Close dialog'}));
 view.rerender(<><div id="roadmap-test-header"/><RoadmapAiPanel {...props} showNotes/></>);
 fireEvent.click(screen.getByRole('button',{name:'Review draft'}));
 expect(screen.getByLabelText('Sequencing strategy')).toHaveValue('Preserve reviewed strategy');
 expect(screen.getByLabelText('Add milestone 2')).not.toBeChecked();
 expect(applyRoadmapPlan).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'Apply reviewed roadmap'}));
 await waitFor(()=>expect(applyRoadmapPlan).toHaveBeenCalledWith('token','project',expect.objectContaining({strategy:'Preserve reviewed strategy'}),0,[0]));
 await waitFor(()=>expect(props.onApplied).toHaveBeenCalledOnce());
 expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('preserves complete saved notes and edits them without selecting new milestones',async()=>{
 const savedPlan={...plan,strategy:'Build the core first.\nConfirm capacity with the team.',risks:['Capacity is unconfirmed.\nReview weekly.','Pilot readiness depends on testing.']};
 vi.mocked(getRoadmapPlan).mockResolvedValue({projectId:'project',plan:savedPlan,version:3,updatedAt:'2026-11-27',features});
 vi.mocked(applyRoadmapPlan).mockResolvedValue({projectId:'project',plan:savedPlan,version:4,updatedAt:'2026-11-27',added:0});
 start();
 expect(await screen.findByRole('heading',{name:'Planning notes'})).toBeInTheDocument();
 expect(screen.getByText(/Confirm capacity with the team/)).toHaveTextContent('Build the core first.');
 expect(screen.getByText(/Review weekly/)).toHaveTextContent('Capacity is unconfirmed.');
 expect(screen.getByRole('heading',{name:'Historical milestone notes'})).toBeInTheDocument();
 fireEvent.click(screen.getByText('Prototype',{selector:'summary strong'}));
 expect(screen.getByText('Test reservations')).toBeVisible();
 expect(generateRoadmapPlan).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'Edit plan notes'}));
 expect(screen.getByLabelText('Sequencing strategy')).toHaveValue(savedPlan.strategy);
 expect(screen.getByLabelText('Add milestone 1')).not.toBeChecked();
 expect(screen.getByLabelText('Add milestone 2')).not.toBeChecked();
 fireEvent.change(screen.getByLabelText('Sequencing strategy'),{target:{value:'Reviewed sequencing'}});
 fireEvent.click(screen.getByRole('button',{name:'Apply reviewed roadmap'}));
 await waitFor(()=>expect(applyRoadmapPlan).toHaveBeenCalledWith('token','project',expect.objectContaining({strategy:'Reviewed sequencing',risks:savedPlan.risks}),3,[]));
});

it('sends user-entered constraints and preserves review-before-apply', async () => {
 vi.mocked(generateRoadmapPlan).mockResolvedValue({plan,version:0});
 start();
 fireEvent.click(await screen.findByText('Planning constraints'));
 fireEvent.change(screen.getByLabelText('Development duration (weeks)'),{target:{value:'8'}});
 fireEvent.change(screen.getByLabelText('Project start date'),{target:{value:'2027-02-01'}});
 fireEvent.change(screen.getByLabelText('Team size (people)'),{target:{value:'3'}});
 fireEvent.change(screen.getByLabelText('Sprint duration (weeks)'),{target:{value:'2'}});
 fireEvent.change(screen.getByLabelText('Team availability (%)'),{target:{value:'80'}});
 fireEvent.change(screen.getByLabelText('Planning approach'),{target:{value:'validation-first'}});
 fireEvent.click(screen.getByRole('button',{name:'Generate Roadmap'}));
 await waitFor(()=>expect(generateRoadmapPlan).toHaveBeenCalledWith('token','project',{durationWeeks:8,startDate:'2027-02-01',teamSize:3,sprintDurationWeeks:2,availabilityPercent:80,planningApproach:'validation-first'}));
 expect(await screen.findByLabelText('Sequencing strategy')).toBeInTheDocument();
 expect(applyRoadmapPlan).not.toHaveBeenCalled();
});
