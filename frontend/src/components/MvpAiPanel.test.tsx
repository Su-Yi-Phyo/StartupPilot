import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MvpAiPanel } from './MvpAiPanel';
import { applyMvpPlan, generateMvpPlan, getMvpPlan, MvpPlanError, type MvpPlan } from '@/lib/mvp-plan';
vi.mock('@/lib/mvp-plan', async original => ({ ...await original<typeof import('@/lib/mvp-plan')>(), applyMvpPlan: vi.fn(), generateMvpPlan: vi.fn(), getMvpPlan: vi.fn() }));
const plan: MvpPlan = { goal: 'Test campus meal demand', journey: ['Browse meals', 'Reserve meals'], features: [{ title: 'Meal listings', description: 'List surplus meals', priority: 'must_have', rationale: 'Discover supply', acceptance: 'Student can browse meals' }, { title: 'Pickup reminders', description: 'Show pickup time', priority: 'could_have', rationale: 'Reduce missed pickups', acceptance: 'A pickup time appears' }], excluded: ['Delivery'], successCriteria: ['Proposed target: interview ten students'] };
beforeEach(() => { vi.resetAllMocks(); vi.mocked(getMvpPlan).mockResolvedValue({ projectId: 'project', plan: null, version: 0, updatedAt: null }); });
afterEach(cleanup);
function start() { const onApplied = vi.fn(); render(<MvpAiPanel token="token" projectId="project" onExpired={vi.fn()} onApplied={onApplied} />); return onApplied; }
async function generate() { await screen.findByRole('button', { name: 'Generate MVP Plan' }); fireEvent.click(screen.getByRole('button', { name: 'Generate MVP Plan' })); }
describe('AI MVP review', () => {
  it('offers a concise generation panel, displays loading, and saves only reviewed selections', async () => {
    let resolve!: (v: { plan: MvpPlan; version: number }) => void;
    vi.mocked(generateMvpPlan).mockImplementation(() => new Promise(done => { resolve = done; }));
    vi.mocked(applyMvpPlan).mockResolvedValue({ projectId: 'project', plan, version: 1, updatedAt: '2026-11-25', added: 1, skipped: 0 });
    const applied = start();
    expect(await screen.findByRole('button', { name: 'Generate MVP Plan' })).toBeEnabled(); expect(screen.queryByRole('checkbox')).not.toBeInTheDocument(); expect(screen.queryByText(/Uses API credit/)).not.toBeInTheDocument(); expect(generateMvpPlan).not.toHaveBeenCalled();
    await generate(); expect(await screen.findByText('Planning your first release…')).toBeInTheDocument(); resolve({ plan, version: 0 });
    const goal = await screen.findByLabelText('MVP goal'); fireEvent.change(goal, { target: { value: 'Reviewed pilot goal' } });
    expect(screen.getByLabelText('Add feature 1')).toBeChecked(); expect(screen.getByLabelText('Add feature 2')).not.toBeChecked();
    expect(applyMvpPlan).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Apply selected plan' }));
    await waitFor(() => expect(applyMvpPlan).toHaveBeenCalledWith('token', 'project', expect.objectContaining({ goal: 'Reviewed pilot goal' }), 0, [0]));
    await waitFor(() => expect(applied).toHaveBeenCalledWith('MVP plan saved. 1 feature added.'));
  });
  it('retains the editable draft when saving conflicts', async () => {
    vi.mocked(generateMvpPlan).mockResolvedValue({ plan, version: 0 }); vi.mocked(applyMvpPlan).mockRejectedValue(new MvpPlanError('A newer plan was saved.'));
    start(); await generate(); fireEvent.click(await screen.findByRole('button', { name: 'Apply selected plan' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('A newer plan was saved.'); expect(screen.getByLabelText('MVP goal')).toHaveValue(plan.goal);
  });
  it('edits saved notes without automatically selecting features to add again', async () => {
    vi.mocked(getMvpPlan).mockResolvedValue({ projectId: 'project', plan, version: 4, updatedAt: '2026-11-25' }); start();
    fireEvent.click(await screen.findByRole('button', { name: 'Edit plan notes' }));
    expect(screen.getByLabelText('Add feature 1')).not.toBeChecked(); expect(screen.getByText('0 selected')).toBeInTheDocument();
  });
});

it('preserves a compact-workspace draft when the release view is hidden',async()=>{
 vi.mocked(generateMvpPlan).mockResolvedValue({plan,version:0});
 const expired=vi.fn(),applied=vi.fn();
 const view=render(<MvpAiPanel compact showPlan token="token" projectId="project" onExpired={expired} onApplied={applied}/>);
 await screen.findByText('No release plan yet');
 expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Generate suggestions'}));
 expect(screen.getByRole('button',{name:'Generate MVP Plan'})).toBeEnabled();expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
 await generate(); fireEvent.change(await screen.findByLabelText('MVP goal'),{target:{value:'Unsaved objective'}});
 view.rerender(<MvpAiPanel compact showPlan={false} token="token" projectId="project" onExpired={expired} onApplied={applied}/>);
 expect(screen.queryByRole('textbox',{name:'MVP goal'})).not.toBeInTheDocument();
 view.rerender(<MvpAiPanel compact showPlan token="token" projectId="project" onExpired={expired} onApplied={applied}/>);
 expect(screen.getByLabelText('MVP goal')).toHaveValue('Unsaved objective');expect(applyMvpPlan).not.toHaveBeenCalled();
});

it('uses a header action and preserves modal draft edits and selections across tabs',async()=>{
 HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
 HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
 vi.mocked(generateMvpPlan).mockResolvedValue({plan,version:0});
 vi.mocked(applyMvpPlan).mockResolvedValue({projectId:'project',plan,version:1,updatedAt:'2026-11-26',added:1,skipped:0});
 const expired=vi.fn(),applied=vi.fn();
 const props={compact:true,triggerTarget:'mvp-test-header',token:'token',projectId:'project',onExpired:expired,onApplied:applied};
 const view=render(<><div id="mvp-test-header"/><MvpAiPanel {...props} showPlan/></>);
 await waitFor(()=>expect(screen.getByRole('button',{name:'Generate with AI'})).toBeEnabled());
 expect(document.getElementById('mvp-test-header')).toContainElement(screen.getByRole('button',{name:'Generate with AI'}));
 expect(screen.queryByText('AI release planning')).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Generate with AI'}));
 expect(screen.getByRole('dialog',{name:'Plan your first release'})).toBeInTheDocument();
 expect(screen.getByText(/Create a practical MVP plan from your saved startup context/)).toBeInTheDocument();
 expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();expect(screen.queryByText(/API credit|may retry once|external AI provider/)).not.toBeInTheDocument();
 await generate();
 expect(await screen.findByRole('dialog',{name:'Review your MVP plan'})).toBeInTheDocument();
 expect(applyMvpPlan).not.toHaveBeenCalled();
 fireEvent.change(screen.getByLabelText('MVP goal'),{target:{value:'Keep this reviewed goal'}});
 fireEvent.click(screen.getByLabelText('Add feature 1'));fireEvent.click(screen.getByLabelText('Add feature 2'));
 fireEvent.click(screen.getByRole('button',{name:'Close dialog'}));
 view.rerender(<><div id="mvp-test-header"/><MvpAiPanel {...props} showPlan={false}/></>);
 fireEvent.click(screen.getByRole('button',{name:'Review draft'}));
 expect(screen.getByLabelText('MVP goal')).toHaveValue('Keep this reviewed goal');
 expect(screen.getByLabelText('Add feature 1')).not.toBeChecked();expect(screen.getByLabelText('Add feature 2')).toBeChecked();
 fireEvent.click(screen.getByRole('button',{name:'Apply selected plan'}));
 await waitFor(()=>expect(applyMvpPlan).toHaveBeenCalledWith('token','project',expect.objectContaining({goal:'Keep this reviewed goal'}),0,[1]));
 await waitFor(()=>expect(applied).toHaveBeenCalledOnce());
 expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
 expect(screen.getByRole('button',{name:'Generate with AI'})).toBeInTheDocument();
});

it('renders the saved release as expandable sections without inventing backlog links or actors',async()=>{
 const longStep='Students browse the available meals and review ingredient details before reserving a meal for collection.';
 const savedPlan={...plan,goal:'Keep the full objective.\nValidate the pilot carefully.',journey:[longStep,'Collect the reserved meal'],successCriteria:['At least 70% of reservations are collected; confirm during the pilot.']};
 vi.mocked(getMvpPlan).mockResolvedValue({projectId:'project',plan:savedPlan,version:2,updatedAt:null});
 start();
 expect(await screen.findByRole('heading',{name:'Release overview'})).toBeInTheDocument();
 expect(screen.getByText(/Keep the full objective/)).toHaveTextContent('Validate the pilot carefully.');
 expect(screen.getByRole('heading',{name:'Release feature scope'})).toBeInTheDocument();
 expect(screen.getAllByText(/Proposed scope/).length).toBeGreaterThan(0);
 expect(screen.queryByText('Saved to backlog')).not.toBeInTheDocument();
 const summary=screen.getByText(longStep,{selector:'summary span'});
 fireEvent.click(summary);
 expect(screen.getByText(longStep,{selector:'details p'})).toBeVisible();
 fireEvent.click(screen.getByText('Meal listings',{selector:'strong'}));
 expect(screen.getByText('Discover supply')).toBeVisible();
 expect(screen.getByText('Student can browse meals')).toBeVisible();
 expect(screen.getByText(/At least/, {selector:'.mvp-release-targets li'})).toHaveTextContent(savedPlan.successCriteria[0]);
 expect(screen.getByRole('link',{name:'Continue to Roadmap'})).toHaveAttribute('href','#/projects/project/roadmap');
 expect(generateMvpPlan).not.toHaveBeenCalled();expect(applyMvpPlan).not.toHaveBeenCalled();
});
