import { useEffect, useState } from 'react';
import { dimensions, getEvaluation, type Evaluation, type EvaluationPoint } from '@/lib/validation';
import { SessionExpiredError } from '@/lib/projects';
import { EvaluationComparison } from './EvaluationComparison';
import { EvaluationRadar } from './EvaluationRadar';
export function SavedEvaluationComparison({ token, projectId, selected, latest, points, onLatest, onExpired }: { token: string; projectId: string; selected: Evaluation; latest: Evaluation; points: EvaluationPoint[]; onLatest: () => void; onExpired: () => void }) {
  const [choiceA, setChoiceA] = useState(''), [choiceB, setChoiceB] = useState('');
  const [pair, setPair] = useState<[Evaluation, Evaluation] | null>(null), [pending, setPending] = useState(false), [error, setError] = useState('');
  const a = choiceA || selected.id, b = choiceB || latest.id;
  const custom = !!choiceA || !!choiceB;
  useEffect(() => {
    const abort = new AbortController(); setError(''); setPair(null);
    if (!custom || a === b) { setPending(false); return () => abort.abort(); }
    setPending(true);
    const load = (id: string) => id === selected.id ? Promise.resolve(selected) : id === latest.id ? Promise.resolve(latest) : getEvaluation(token, projectId, id, abort.signal);
    Promise.all([load(a), load(b)]).then(value => { if (!abort.signal.aborted) setPair(value); }).catch(failure => { if (!abort.signal.aborted) { if (failure instanceof SessionExpiredError) onExpired(); else setError('Unable to load the comparison. Select the evaluations again.'); } }).finally(() => { if (!abort.signal.aborted) setPending(false); });
    return () => abort.abort();
  }, [a, b, custom, token, projectId, selected, latest, onExpired]);
  const options = Array.from(new Map([...points, { id: selected.id, createdAt: selected.createdAt, score: selected.overallScore }, { id: latest.id, createdAt: latest.createdAt, score: latest.overallScore }].map(item => [item.id, item])).values()).sort((x, y) => x.createdAt.localeCompare(y.createdAt) || x.id.localeCompare(y.id));
  return <><section className="overview-panel" aria-label="Choose evaluations to compare"><h2>Compare evaluations</h2><p className="account-help">Choose two saved assessments. All saved evaluations are available in the selectors. Score differences reflect AI assessments, not verified changes in business viability.</p><div className="evaluation-pair-selectors">{(['A', 'B'] as const).map((label, index) => <label key={label}>Evaluation {label}<select value={index ? b : a} onChange={event => index ? setChoiceB(event.target.value) : setChoiceA(event.target.value)}>{options.map(item => <option key={item.id} value={item.id}>{new Date(item.createdAt).toLocaleString()} · {item.score}/100</option>)}</select></label>)}</div>{custom && <button className="secondary-action" onClick={() => { setChoiceA(''); setChoiceB(''); }}>Reset to selected and latest</button>}{a === b && <p className="account-help">Choose two different evaluations to compare their scores.</p>}{pending && <p role="status">Loading comparison…</p>}{error && <p role="alert" className="workspace-error">{error}</p>}</section>
    {!custom ? <EvaluationComparison selected={selected} latest={latest} onLatest={onLatest} /> : !pending && !error && pair && a !== b && <><EvaluationComparison selected={pair[0]} latest={pair[1]} onLatest={onLatest} custom />{pair.every(item => Object.keys(dimensions).every(key => Number.isFinite(item.result?.scores?.[key as keyof typeof dimensions]?.score))) && <section className="overview-panel idea-results" aria-label="Comparison radar"><EvaluationRadar evaluation={pair[0]} latest={pair[1]} comparisonLabels={['Evaluation A', 'Evaluation B']} showScores={false} /></section>}</>}
  </>;
}
