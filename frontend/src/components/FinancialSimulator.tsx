import { lazy, Suspense, useEffect, useState } from 'react';
import { Calculator, Check, Save } from 'lucide-react';
import { SessionExpiredError } from '@/lib/projects';
import { FinancialConflictError, getFinancials, previewFinancials, saveFinancials, type FinancialAssumptions, type FinancialResults, type FinancialScenario } from '@/lib/financials';
import './financial-simulator.css';

const FinancialCharts = lazy(() => import('./FinancialCharts').then(module => ({ default: module.FinancialCharts })));

const fields = [
  ['initialInvestment', 'Initial investment', 'One-time startup spending.'],
  ['monthlyFixedCost', 'Monthly fixed costs', 'Costs that stay the same as customer numbers change.'],
  ['revenuePerCustomer', 'Monthly revenue per paying customer', 'Your business revenue, excluding money passed on to vendors.'],
  ['variableCostPerCustomer', 'Monthly variable cost per paying customer', 'Costs that increase with each paying customer.'],
  ['monthlyCustomers', 'Expected monthly paying customers', 'Use the same customer definition for revenue and costs.'],
] as const;
type Field = typeof fields[number][0];
type Form = Record<Field, string> & { currency: string };
const empty: Form = { currency: 'USD', initialInvestment: '', monthlyFixedCost: '', revenuePerCustomer: '', variableCostPerCustomer: '', monthlyCustomers: '' };
function fromAssumptions(value: FinancialAssumptions | null): Form {
  return value ? { currency: value.currency, ...Object.fromEntries(fields.map(([key]) => [key, String(value[key])])) } as Form : { ...empty };
}
function parse(form: Form): FinancialAssumptions | null {
  const values = Object.fromEntries(fields.map(([key]) => [key, Number(form[key])])) as Record<Field, number>;
  if (fields.some(([key]) => !/^\d+(\.\d{1,2})?$/.test(form[key]) || !Number.isFinite(values[key]) || values[key] < 0 || values[key] > (key === 'monthlyCustomers' ? 1000000 : 10000000)) || !Number.isInteger(values.monthlyCustomers)) return null;
  return { currency: form.currency, ...values };
}
export function FinancialSimulator({ token, projectId, onExpired }: { token: string; projectId: string; onExpired: () => void }) {
  const [form, setForm] = useState<Form>({ ...empty });
  const [saved, setSaved] = useState<FinancialScenario | null>(null);
  const [results, setResults] = useState<FinancialResults | null>(null);
  const [loading, setLoading] = useState(true); const [calculating, setCalculating] = useState(false);
  const [saving, setSaving] = useState(false); const [conflict, setConflict] = useState(false);
  const [error, setError] = useState(''); const [previewError, setPreviewError] = useState(''); const [notice, setNotice] = useState('');
  const [revision, setRevision] = useState(0);
  const input = parse(form);
  const inputKey = input ? JSON.stringify(input) : '';
  const dirty = JSON.stringify(form) !== JSON.stringify(fromAssumptions(saved?.assumptions ?? null));
  useEffect(() => {
    const abort = new AbortController(); setLoading(true); setError('');
    getFinancials(token, projectId, abort.signal).then(value => {
      if (abort.signal.aborted) return;
      setSaved(value); setForm(fromAssumptions(value.assumptions)); setResults(value.results); setConflict(false); setNotice('');
    }).catch(failure => { if (!abort.signal.aborted) { if (failure instanceof SessionExpiredError) onExpired(); else setError('Unable to load financial assumptions. Please try again.'); } })
      .finally(() => { if (!abort.signal.aborted) setLoading(false); });
    return () => abort.abort();
  }, [token, projectId, revision, onExpired]);
  useEffect(() => {
    const abort = new AbortController();
    setResults(null); setPreviewError('');
    if (!inputKey || loading || !saved) { setCalculating(false); return () => abort.abort(); }
    if (saved.assumptions && inputKey === JSON.stringify(parse(fromAssumptions(saved.assumptions)))) {
      setResults(saved.results); setCalculating(false); return () => abort.abort();
    }
    setCalculating(true);
    const timer = window.setTimeout(() => {
      previewFinancials(token, projectId, JSON.parse(inputKey), abort.signal).then(value => { if (!abort.signal.aborted) setResults(value); })
        .catch(failure => { if (!abort.signal.aborted) { if (failure instanceof SessionExpiredError) onExpired(); else setPreviewError('Unable to update the calculation. Edit an input to retry, or save to calculate again.'); } })
        .finally(() => { if (!abort.signal.aborted) setCalculating(false); });
    }, 400);
    return () => { window.clearTimeout(timer); abort.abort(); };
  }, [inputKey, token, projectId, loading, saved, onExpired]);
  async function save() {
    if (!input || !saved || saving || conflict) return;
    setSaving(true); setError(''); setNotice('');
    try { const value = await saveFinancials(token, projectId, input, saved.version); setSaved(value); setResults(value.results); setNotice('Financial assumptions saved.'); }
    catch (failure) { if (failure instanceof SessionExpiredError) onExpired(); else { setConflict(failure instanceof FinancialConflictError); setError(failure instanceof Error ? failure.message : 'Unable to save your assumptions.'); } }
    finally { setSaving(false); }
  }
  const money = (value: number) => new Intl.NumberFormat(undefined, { style: 'currency', currency: form.currency, minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
  const number = (value: number) => new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(value);
  const metrics = results ? [
    ['Monthly revenue', money(results.monthlyRevenue)], ['Monthly operating costs', money(results.monthlyOperatingCost)],
    ['Monthly operating profit', money(results.monthlyOperatingProfit)],
    ['Break-even customers / month', results.breakEvenCustomers === null ? 'Not achievable at this price' : number(results.breakEvenCustomers)],
    ['Operating profit margin', results.profitMarginPercent === null ? 'No revenue yet' : `${number(results.profitMarginPercent)}%`],
    ['Simple payback period', results.simplePaybackMonths === null ? 'Requires positive operating profit' : `${number(results.simplePaybackMonths)} months`],
  ] : [];
  return <section className="financial-simulator" aria-labelledby="financial-title">
    <header className="financial-heading"><div><span className="financial-eyebrow"><Calculator size={16} />Financial planning</span><h2 id="financial-title">Financial Feasibility</h2><p>Explore what changes when your costs, pricing, or customer numbers change.</p></div><span className="financial-local"><Check size={14} />No AI credit needed</span></header>
    {loading ? <p role="status">Loading financial assumptions…</p> : <>
      {error && <p role="alert" className="account-error">{error}</p>}
      {!saved || conflict ? <div><p className="account-help">{conflict ? 'Reloading replaces your local inputs with the latest saved assumptions. Copy any edits you want to keep first.' : 'Your canvas is still available above.'}</p><button className="secondary-action" onClick={() => setRevision(value => value + 1)}>{conflict ? 'Reload saved assumptions' : 'Retry loading assumptions'}</button></div> : null}
      {saved && results && !calculating && <div className="financial-summary-cards"><p className="account-help">{dirty ? 'Unsaved scenario preview' : 'Saved financial scenario'}</p><dl className="financial-metrics" aria-label="Financial summary">{metrics.map(([label, value]) => <div key={label} className={label === 'Monthly operating profit' ? (results.monthlyOperatingProfit >= 0 ? 'financial-positive' : 'financial-negative') : ''}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></div>}
      {saved && <div className="financial-layout"><form onSubmit={event => { event.preventDefault(); void save(); }}>
        <fieldset disabled={saving}><legend>Monthly scenario</legend>
          <label className="financial-field">Currency<select value={form.currency} onChange={event => { setForm({ ...form, currency: event.target.value }); setResults(null); setNotice(''); }}>{['USD', 'VND', 'THB', 'EUR', 'GBP'].map(code => <option key={code}>{code}</option>)}</select><small>All amounts use this currency. Changing it does not convert values.</small></label>
          {fields.map(([key, label, hint]) => <label className="financial-field" key={key}>{label}<input type="number" min="0" max={key === 'monthlyCustomers' ? 1000000 : 10000000} step={key === 'monthlyCustomers' ? '1' : '0.01'} required value={form[key]} onChange={event => { setForm({ ...form, [key]: event.target.value }); setResults(null); setNotice(''); }} /><small>{hint}</small></label>)}
        </fieldset>
        {!input && <p className="account-help">Enter all five values, including zero where appropriate. Amounts support up to two decimal places.</p>}
        <button className="workspace-button" type="submit" disabled={!input || saving || conflict || !dirty}><Save size={16} />{saving ? 'Saving assumptions…' : 'Save assumptions'}</button>
        <p className="financial-save-state" role="status">{notice || (dirty ? 'Unsaved scenario · Save to keep these assumptions.' : saved.updatedAt ? `Saved ${new Date(saved.updatedAt).toLocaleString()}` : 'No saved assumptions yet.')}</p>
      </form><div className="financial-results" aria-busy={calculating}>
        <header><h3>Your scenario</h3><span>{dirty ? 'Preview' : 'Saved assumptions'}</span></header>
        {previewError && <p role="alert">{previewError}</p>}
        {calculating ? <p role="status">Updating your calculation…</p> : results ? <>

          <div className="financial-breakdown"><p>Variable costs: <strong>{money(results.monthlyVariableCost)} / month</strong></p><p>Contribution per customer: <strong>{money(results.contributionPerCustomer)}</strong></p></div>
          {input && <Suspense fallback={<p role="status">Loading financial charts…</p>}><FinancialCharts input={input} results={results} /></Suspense>}
          <p className="account-help">{results.contributionPerCustomer <= 0 ? 'Revenue per customer must exceed variable cost per customer to calculate a sustainable break-even target.' : results.breakEvenCustomers !== null && input && input.monthlyCustomers < results.breakEvenCustomers ? 'Your expected customer count is below the break-even target. Try adjusting your pricing, costs, or customer estimate.' : 'Compare this scenario with evidence from customers before making spending decisions.'}</p>
        </> : !previewError && <div className="financial-empty"><Calculator size={32} /><h3>Start with your assumptions</h3><p>Enter your costs, revenue, and customer estimate to explore a monthly scenario.</p></div>}
        <details className="financial-method"><summary>How these estimates work</summary><p>Revenue = monthly paying customers × revenue per customer. Operating costs = fixed costs + customers × variable cost per customer. Operating profit = revenue − operating costs.</p><p>Break-even customers = fixed costs ÷ contribution per customer, rounded up. Margin = operating profit ÷ revenue. Simple payback = initial investment ÷ positive monthly operating profit.</p><p>These estimates assume the same monthly sales and costs. They exclude taxes, financing, seasonality, and cash-flow timing. Operating profit is not net profit; payback is not guaranteed.</p></details>
      </div></div>}
    </>}
  </section>;
}
