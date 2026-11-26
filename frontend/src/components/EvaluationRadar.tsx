import { dimensions, type Evaluation } from '@/lib/validation';
const labels = [['Problem', 'clarity'], ['Target customer', 'clarity'], ['Innovation'], ['Market', 'potential'], ['Competitive', 'advantage']];
const keys = Object.keys(dimensions) as (keyof typeof dimensions)[];
const coordinate = (index: number, radius: number) => {
  const angle = -Math.PI / 2 + index * Math.PI * 2 / 5;
  return [250 + Math.cos(angle) * radius, 205 + Math.sin(angle) * radius];
};
const polygon = (radius: number) => keys.map((_, i) => coordinate(i, radius).join(',')).join(' ');
export function EvaluationRadar({ evaluation, latest, showScores = true, comparisonLabels }: { evaluation: Evaluation; latest?: Evaluation | null; showScores?: boolean; comparisonLabels?: [string, string] }) {
  const compare = latest && latest.id !== evaluation.id;
  const shape = (value: Evaluation) => keys.map((key, i) => coordinate(i, value.result.scores[key].score / 20 * 145).join(',')).join(' ');
  return <div className="evaluation-radar"><h3>Idea profile</h3><svg viewBox="0 0 500 410" role="img" aria-label={compare ? comparisonLabels ? 'Radar chart comparing saved evaluations A and B across five dimensions, each scored out of 20' : 'Radar chart comparing the selected evaluation with the latest across five dimensions, each scored out of 20' : 'Radar chart of five evaluation dimensions, each scored out of 20'}>
    {[5, 10, 15, 20].map(score => <g key={score}><polygon points={polygon(score / 20 * 145)} fill="none" stroke="currentColor" opacity=".18" /><text x="256" y={205 - score / 20 * 145 + 4} fill="currentColor" fontSize="10">{score}</text></g>)}
    {keys.map((key, i) => { const [x, y] = coordinate(i, 145); const [lx, ly] = coordinate(i, 183); return <g key={key}><line x1="250" y1="205" x2={x} y2={y} stroke="currentColor" opacity=".15" /><text x={lx} y={ly} textAnchor="middle" fill="currentColor" fontSize="12">{labels[i].map((line, n) => <tspan key={line} x={lx} dy={n ? 16 : 0}>{line}</tspan>)}</text></g>; })}
    {compare && <polygon points={shape(latest)} fill="var(--chart-latest)" fillOpacity=".07" stroke="var(--chart-latest)" strokeWidth="2" strokeDasharray="6 4" />}
    <polygon points={shape(evaluation)} fill="var(--workspace-accent)" fillOpacity=".2" stroke="var(--workspace-accent)" strokeWidth="2.5" />
    {keys.map((key, i) => { const [x, y] = coordinate(i, evaluation.result.scores[key].score / 20 * 145); return <circle key={key} cx={x} cy={y} r="4" fill="var(--workspace-accent)"><title>{dimensions[key]}: {evaluation.result.scores[key].score}/20</title></circle>; })}
  </svg><div className="evaluation-chart-legend"><span><i />{compare ? comparisonLabels?.[0] ?? 'Selected evaluation' : 'This evaluation'}</span>{compare && <span className="legend-latest"><i />{comparisonLabels?.[1] ?? 'Latest evaluation'}</span>}</div><p className="account-help">Each dimension uses the same 0–20 scale.{showScores ? ' Exact scores are listed below.' : ''}</p>
    {showScores && <dl className="radar-score-values">{keys.map(key => <div key={key}><dt>{dimensions[key]}</dt><dd>{evaluation.result.scores[key].score}/20</dd></div>)}</dl>}
  </div>;
}
