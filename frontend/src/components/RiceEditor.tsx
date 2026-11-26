import type { Rice } from '@/lib/mvp';
const hints = { reach: 'How many customers will this feature reach in one quarter?', confidence: 'How strong is the evidence behind your estimates? Use 0–100%.', effort: 'Total team effort: two people working half a month equals one person-month.' };
export function RiceEditor({ value, onChange }: { value: Rice | null; onChange: (value: Rice | null) => void }) {
  return <section className="rice-editor"><label className="rice-toggle"><input type="checkbox" checked={!!value} onChange={event => onChange(event.target.checked ? { reach: 0, impact: 1, confidence: 50, effort: 1 } : null)} />Use RICE prioritization</label><p className="account-help">Your estimates, not verified research. Use customers reached per quarter for every feature. Priority remains your decision.</p>
    {value && <div className="rice-inputs">
      {([['reach', 'Reach · customers / quarter', 0, 1000000000, 1], ['confidence', 'Confidence · %', 0, 100, 0.01], ['effort', 'Effort · person-months', 0.01, 10000, 0.01]] as const).map(([key, label, min, max, step]) => <div className="project-field" key={key}><label htmlFor={`rice-${key}`}>{label}</label><input id={`rice-${key}`} aria-describedby={`rice-${key}-help`} aria-invalid={Number.isNaN(value[key]) || !Number.isFinite(value[key]) || value[key]<min || value[key]>max || (key==='reach' ? !Number.isInteger(value[key]) : Math.abs(Math.round(value[key]*100)-value[key]*100)>0.000001)} type="number" min={min} max={max} step={step} value={Number.isNaN(value[key]) ? '' : value[key]} onChange={event => onChange({ ...value, [key]: event.target.value === '' ? NaN : Number(event.target.value) })} /><small id={`rice-${key}-help`} className="account-help">{hints[key]}</small></div>)}
      <div className="project-field"><label htmlFor="rice-impact">Impact</label><select id="rice-impact" aria-describedby="rice-impact-help" value={value.impact} onChange={event => onChange({ ...value, impact: Number(event.target.value) })}>{[[3, 'Massive'], [2, 'High'], [1, 'Medium'], [0.5, 'Low'], [0.25, 'Minimal']].map(([score, label]) => <option key={score} value={score}>{label} ({score})</option>)}</select><small id="rice-impact-help" className="account-help">Expected benefit for each customer reached, from minimal (0.25) to massive (3).</small></div>
    </div>}
    {value && <div className="rice-live-preview" aria-live="polite"><span>Unsaved score preview</span>{validRice(value) ? <><output aria-label="RICE score preview">{new Intl.NumberFormat(undefined,{maximumFractionDigits:2}).format(ricePreview(value)!)}</output><small>Calculated from your current inputs. Save the feature to persist estimates and receive the authoritative score.</small></> : <p>Complete valid estimates to preview a score: whole-number reach, confidence 0–100%, and effort 0.01–10,000 person-months. Confidence and effort support up to two decimal places.</p>}</div>}
    <p className="account-help">RICE = reach × impact × (confidence / 100) ÷ effort. Required security work and dependencies may take priority regardless of score.</p>
  </section>;
}
export function validRice(value: Rice) {
  return Number.isInteger(value.reach) && value.reach >= 0 && value.reach <= 1000000000 && [0.25, 0.5, 1, 2, 3].includes(value.impact) && Number.isFinite(value.confidence) && value.confidence >= 0 && value.confidence <= 100 && Number.isFinite(value.effort) && value.effort >= 0.01 && value.effort <= 10000 && [value.confidence, value.effort].every(number => Math.abs(Math.round(number * 100) - number * 100) < 0.000001);
}

export function ricePreview(value: Rice): number | null {
 return validRice(value) ? Math.round(value.reach * value.impact * (value.confidence / 100) / value.effort * 100) / 100 : null;
}
