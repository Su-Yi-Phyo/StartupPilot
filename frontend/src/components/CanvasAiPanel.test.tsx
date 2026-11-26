import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CanvasAiPanel } from './CanvasAiPanel';
import { applyCanvasSections, canvasSections, CanvasConflictError, generateCanvas, getCanvasGenerationContext, type Canvas, type CanvasSuggestions } from '@/lib/canvas';
vi.mock('@/lib/canvas', async original => ({ ...await original<typeof import('@/lib/canvas')>(), generateCanvas: vi.fn(), getCanvasGenerationContext: vi.fn(), applyCanvasSections: vi.fn() }));
const sections = Object.fromEntries(canvasSections.map(([key]) => [key, `Suggested ${key}`])) as Canvas['sections'];
const canvas: Canvas = { projectId:'project', version:2, updatedAt:null, sections:{ ...Object.fromEntries(canvasSections.map(([key]) => [key, ''])), channels:'Saved channels' } as Canvas['sections'] };
const generated: CanvasSuggestions = { sections, canvasVersion:2, validationId:null, generatedAt:'2026-11-26T00:00:00Z' };
beforeEach(() => {
 vi.resetAllMocks(); HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');}; HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
 vi.mocked(getCanvasGenerationContext).mockResolvedValue({ brief:{title:'Campus project'},currentNotes:canvas.sections,previousEvaluation:null,assumptionEvidence:{records:[],total:0,omitted:0},canvasVersion:2,validationId:null });
 vi.mocked(generateCanvas).mockResolvedValue(generated);
 vi.mocked(applyCanvasSections).mockResolvedValue({...canvas,version:3});
});
afterEach(cleanup);
async function start(value=canvas) { const saved=vi.fn(); render(<CanvasAiPanel compact token="token" canvas={value} onSaved={saved} onExpired={vi.fn()} onBusyChange={vi.fn()}/>); fireEvent.click(screen.getByRole('button',{name:'Generate with AI'})); await waitFor(()=>expect(screen.getByRole('button',{name:'Generate Business Model'})).toBeEnabled()); return saved; }
async function generate() {fireEvent.click(screen.getByRole('button',{name:'Generate Business Model'}));await screen.findByRole('dialog',{name:'Review your business model suggestions'});}
it('prepares generation without sending an AI request until the generate action',async()=>{
 await start(); expect(screen.getByRole('button',{name:'Generate Business Model'})).toBeEnabled(); expect(generateCanvas).not.toHaveBeenCalled();
 expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();expect(screen.queryByText('Review project context')).not.toBeInTheDocument();expect(screen.getByText('Turn your startup idea into a structured Business Model Canvas.')).toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Cancel'}));expect(screen.queryByRole('dialog')).not.toBeInTheDocument();expect(generateCanvas).not.toHaveBeenCalled();
});
it('applies only selected reviewed sections and preserves current filled sections by default',async()=>{
 const saved=await start();await generate();
 expect(screen.getByRole('checkbox',{name:'Channels'})).not.toBeChecked();expect(screen.getByRole('checkbox',{name:'Value Propositions'})).toBeChecked();
 fireEvent.change(screen.getByLabelText('Suggested Value Propositions'),{target:{value:'Reviewed value'}});
 expect(applyCanvasSections).not.toHaveBeenCalled();fireEvent.click(screen.getByRole('button',{name:'Apply Selected Sections'}));await waitFor(()=>expect(saved).toHaveBeenCalledOnce());
 const [,id,applied,version]=vi.mocked(applyCanvasSections).mock.calls[0];expect(id).toBe('project');expect(version).toBe(2);expect(applied).not.toHaveProperty('channels');expect(applied.valuePropositions).toBe('Reviewed value');
});
it('requires confirmation before replacing filled sections and supports Keep Current',async()=>{
 await start({...canvas,sections});await generate();
 fireEvent.click(screen.getByRole('button',{name:'Channels'}));fireEvent.click(screen.getByRole('button',{name:'Accept Suggestion'}));
 fireEvent.click(screen.getByRole('button',{name:'Keep Current'}));expect(screen.getByRole('checkbox',{name:'Channels'})).not.toBeChecked();
 fireEvent.click(screen.getByRole('button',{name:'Accept Suggestion'}));fireEvent.click(screen.getByRole('button',{name:'Apply Selected Sections'}));
 expect(screen.getByText('Replace existing notes?')).toBeInTheDocument();expect(applyCanvasSections).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'Continue reviewing'}));expect(applyCanvasSections).not.toHaveBeenCalled();fireEvent.click(screen.getByRole('button',{name:'Apply Selected Sections'}));fireEvent.click(screen.getByRole('button',{name:'Confirm replacement'}));
 await waitFor(()=>expect(applyCanvasSections).toHaveBeenCalledWith('token','project',{channels:'Suggested channels'},2));
});
it('preserves edits when closing and reopening review without saving',async()=>{
 await start();await generate();fireEvent.change(screen.getByLabelText('Suggested Value Propositions'),{target:{value:'Unsaved draft'}});fireEvent.click(screen.getByRole('button',{name:'Close dialog'}));
 fireEvent.click(screen.getByRole('button',{name:'Review suggestions'}));expect(screen.getByLabelText('Suggested Value Propositions')).toHaveValue('Unsaved draft');expect(applyCanvasSections).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'Discard suggestions'}));expect(screen.queryByRole('dialog')).not.toBeInTheDocument();expect(applyCanvasSections).not.toHaveBeenCalled();
});
it('keeps edits after an apply conflict and does not silently replace them',async()=>{
 vi.mocked(applyCanvasSections).mockRejectedValue(new CanvasConflictError());await start();await generate();fireEvent.click(screen.getByRole('button',{name:'Apply Selected Sections'}));expect(await screen.findByRole('alert')).toHaveTextContent('saved canvas changed');expect(screen.getByLabelText('Suggested Value Propositions')).toHaveValue('Suggested valuePropositions');
});
it('prevents duplicate generation and retains a compact truthful loading state',async()=>{
 let finish!:(value:CanvasSuggestions)=>void;vi.mocked(generateCanvas).mockImplementation(()=>new Promise(resolve=>{finish=resolve;}));await start();const button=screen.getByRole('button',{name:'Generate Business Model'});fireEvent.click(button);fireEvent.click(button);
 expect(generateCanvas).toHaveBeenCalledTimes(1);expect(screen.getByRole('status')).toHaveTextContent('Building your business model');finish(generated);await screen.findByRole('dialog',{name:'Review your business model suggestions'});
});
