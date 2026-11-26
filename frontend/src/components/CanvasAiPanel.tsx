import { createPortal } from 'react-dom';
import { useEffect, useRef, useState } from 'react';
import { LoaderCircle, Sparkles } from 'lucide-react';
import { PlanningEvidence } from './PlanningEvidence';
import { CanvasDialog } from './CanvasDialog';
import { canvasOrder } from './BusinessCanvasView';
import { applyCanvasSections, canvasSections, CanvasConflictError, CanvasGenerationError, generateCanvas, getCanvasGenerationContext, readableCanvasText, type Canvas, type CanvasKey, type CanvasSuggestions, type CanvasGenerationContext } from '@/lib/canvas';
import { SessionExpiredError } from '@/lib/projects';
export function CanvasAiPanel({ token, canvas, onSaved, onExpired, onBusyChange, compact = false, triggerTarget }: { compact?: boolean; triggerTarget?: string; token: string; canvas: Canvas; onSaved: (value: Canvas) => void; onExpired: () => void; onBusyChange: (value: boolean) => void }) {
 const [setupOpen, setSetupOpen] = useState(!compact), [reviewOpen, setReviewOpen] = useState(false), [active, setActive] = useState<CanvasKey>('valuePropositions');
 const [context, setContext] = useState<CanvasGenerationContext | null>(null), [contextError, setContextError] = useState(''), [contextRevision, setContextRevision] = useState(0);
 const [generating, setGenerating] = useState(false), [applying, setApplying] = useState(false), [confirmReplace, setConfirmReplace] = useState(false);
 const [preview, setPreview] = useState<CanvasSuggestions | null>(null), [selected, setSelected] = useState<CanvasKey[]>([]), [error, setError] = useState(''), [cooldown, setCooldown] = useState(0);
 const busy = useRef(false), mounted = useRef(true);
 const [portalTarget,setPortalTarget] = useState<HTMLElement | null>(null);
 useEffect(() => {setPortalTarget(triggerTarget ? document.getElementById(triggerTarget) : null);},[triggerTarget]);
 useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
 useEffect(() => { if (!cooldown) return; const timer = setInterval(() => setCooldown(value => Math.max(0, value - 1)), 1000); return () => clearInterval(timer); }, [cooldown > 0]);
 useEffect(() => {
  if (!setupOpen) return;
  const abort = new AbortController(); setContext(null); setContextError('');
  getCanvasGenerationContext(token, canvas.projectId, abort.signal).then(value => { if (!abort.signal.aborted) setContext(value); }).catch(failure => { if (!abort.signal.aborted) { if (failure instanceof SessionExpiredError) onExpired(); else setContextError('Unable to load the saved context. Try again before generating.'); } });
  return () => abort.abort();
 }, [setupOpen, token, canvas.projectId, contextRevision, onExpired]);
  async function generate() {
    if (busy.current || cooldown || !context || preview) return;
    const started = Date.now(); busy.current = true; setGenerating(true); onBusyChange(true); setError('');
    try {
      const result = await generateCanvas(token, canvas.projectId);
      if (!mounted.current) return;
      setPreview(result); setReviewOpen(true); setSetupOpen(false); setSelected(canvasSections.filter(([key]) => !canvas.sections[key].trim()).map(([key]) => key));
    } catch (failure) {
      if (!mounted.current) return;
      if (failure instanceof SessionExpiredError) onExpired(); else { setError(failure instanceof Error ? failure.message : 'Unable to generate business model suggestions.'); if (failure instanceof CanvasGenerationError && failure.retryAfterSeconds) setCooldown(failure.retryAfterSeconds); }
    } finally { busy.current = false; if (mounted.current) { setGenerating(false); onBusyChange(false); setCooldown(value => Math.max(value, Math.max(0, Math.ceil((60000 - (Date.now() - started)) / 1000)))); } }
  }
  async function apply(confirmed = false) {
    if (!preview || !selected.length || busy.current || preview.canvasVersion !== canvas.version) return;
    const sections = Object.fromEntries(selected.map(key => [key, preview.sections[key].trim()]));
    if (Object.values(sections).some(value => !value || [...value].length > 3000)) { setError('Selected sections need 1–3,000 characters each.'); return; }
    if (!confirmed && selected.some(key => canvas.sections[key].trim())) { setConfirmReplace(true); return; }
    setConfirmReplace(false); busy.current = true; setApplying(true); onBusyChange(true); setError('');
    try { const saved = await applyCanvasSections(token, canvas.projectId, sections, preview.canvasVersion); if (mounted.current) { setPreview(null); setReviewOpen(false); setSelected([]); onSaved(saved); } }
    catch (failure) { if (!mounted.current) return; if (failure instanceof SessionExpiredError) onExpired(); else setError(failure instanceof CanvasConflictError ? 'Your saved canvas changed. Keep a copy of your draft, then reload the canvas and review the changes before applying suggestions.' : failure instanceof Error ? failure.message : 'Unable to apply suggestions.'); }
    finally { busy.current = false; if (mounted.current) { setApplying(false); onBusyChange(false); } }
  }
  const changed = preview && preview.canvasVersion !== canvas.version;
  const title = canvasSections.find(([key]) => key === active)![1];
  const closeSetup = () => { if (!busy.current) { setSetupOpen(false); } };
  const trigger = <button type="button" className="workspace-button" disabled={generating || applying} onClick={() => preview ? setReviewOpen(true) : setSetupOpen(true)}><Sparkles size={17} aria-hidden="true" />{preview ? 'Review suggestions' : 'Generate with AI'}</button>;
  const target = portalTarget;
  return <section className="canvas-ai-panel canvas-ai-panel--workspace" aria-label="AI business model suggestions">
    {target ? createPortal(trigger, target) : <div className="canvas-ai-toolbar">{trigger}</div>}
    {!setupOpen && !reviewOpen && error && <p role="alert" className="workspace-error">{error}</p>}
    {generating && <p className="canvas-generation-status" role="status"><LoaderCircle size={18} className="validation-spinner" aria-hidden="true" />Building your business model… Your saved canvas is unchanged.</p>}
    {setupOpen && <CanvasDialog title="Generate your business model" onClose={closeSetup} busy={generating}><div className="canvas-dialog-body canvas-generation-intro"><p>Turn your startup idea into a structured Business Model Canvas.</p>
      <p>Using your saved brief, existing canvas notes, latest assessment, and recorded validation findings, generate suggestions for all nine sections—from customer segments and value propositions to costs and revenue streams.</p>
      <p>Review and refine each suggestion, then apply only the sections you choose. Your saved canvas stays unchanged until you apply your selections.</p>
      {contextError ? <p role="alert">{contextError}<button className="secondary-action" onClick={() => setContextRevision(value => value + 1)}>Try again</button></p> : !context ? <p role="status">Preparing your business model workspace…</p> : null}
      {error && <p role="alert" className="workspace-error">{error}</p>}</div><footer className="canvas-dialog-footer"><button className="secondary-action" disabled={generating} onClick={closeSetup}>Cancel</button><button className="workspace-button" onClick={generate} disabled={generating || !context || cooldown > 0}>{generating ? 'Generating…' : cooldown ? `Generate again in ${cooldown}s` : 'Generate Business Model'}</button></footer></CanvasDialog>}
    {preview && reviewOpen && <CanvasDialog title="Review your business model suggestions" onClose={() => { if (!applying) { setReviewOpen(false); setConfirmReplace(false); } }} busy={applying} wide>
      {confirmReplace ? <div className="canvas-dialog-body"><h3>Replace existing notes?</h3><p>Applying will replace saved content in {selected.filter(key => canvas.sections[key].trim()).length} filled section(s). Unselected sections stay unchanged.</p><div className="canvas-dialog-footer"><button className="secondary-action" onClick={() => setConfirmReplace(false)}>Continue reviewing</button><button className="workspace-button" onClick={() => void apply(true)}>Confirm replacement</button></div></div> : <><p className="canvas-review-count">{selected.length} of 9 selected · Existing filled sections are not selected automatically.</p><div className="canvas-review-workspace"><nav aria-label="Generated canvas sections">{canvasOrder.map(key => { const label = canvasSections.find(([k]) => k === key)![1]; return <div key={key}><input type="checkbox" aria-label={label} checked={selected.includes(key)} disabled={applying} onChange={event => setSelected(value => event.target.checked ? [...value,key] : value.filter(k => k !== key))} /><button type="button" aria-current={active === key ? 'true' : undefined} onClick={() => setActive(key)}>{label}</button></div>; })}</nav><section className="canvas-review-section" aria-label={`Review ${title}`}><h3>{title}</h3><div className="canvas-compare-notes"><section><h4>Current saved content</h4><p>{readableCanvasText(canvas.sections[active]) || 'No saved notes yet.'}</p></section><label>Suggested {title}<textarea aria-label={`Suggested ${title}`} rows={10} maxLength={3000} disabled={applying} value={preview.sections[active]} onChange={event => setPreview(value => value ? { ...value, sections:{ ...value.sections,[active]:event.target.value } } : value)} /></label></div><div className="canvas-review-actions"><button className="secondary-action" disabled={applying} onClick={() => setSelected(value => value.filter(key => key !== active))}>Keep Current</button><button className="secondary-action" disabled={applying} onClick={() => setSelected(value => value.includes(active) ? value : [...value,active])}>Accept Suggestion</button><span>{selected.includes(active) ? 'Selected to apply' : 'Keeping current notes'}</span></div></section></div><details className="canvas-review-evidence"><summary>Evidence supplied for this draft</summary><p className="account-help">The response does not provide verified links between individual sections and findings. The following context was supplied for the draft as a whole.</p><PlanningEvidence hideReferences evidence={preview.assumptionEvidence} /></details>
      {changed && <p role="alert" className="workspace-error">The saved canvas changed. Preserve your draft edits, then reload and review before applying.</p>}{error && <p role="alert" className="workspace-error">{error}</p>}<footer className="canvas-dialog-footer"><button className="secondary-action" disabled={applying} onClick={() => { setPreview(null); setReviewOpen(false); setSelected([]); setError(''); }}>Discard suggestions</button><button className="workspace-button" disabled={applying || !selected.length || !!changed} onClick={() => void apply()}>{applying ? 'Applying suggestions…' : 'Apply Selected Sections'}</button></footer></>}
    </CanvasDialog>}
  </section>;
}
