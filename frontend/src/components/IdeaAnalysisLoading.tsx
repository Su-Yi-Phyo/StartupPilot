import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
const tips = [
  'A strong first test focuses on one customer group and one clear problem.',
  'Treat your scores as a starting point. Customer conversations help test the assumptions behind them.',
  'A small pilot can tell you more than adding more features to your first release.',
];
export function IdeaAnalysisLoading() {
  const [tip, setTip] = useState(0); const [takingLonger, setTakingLonger] = useState(false);
  useEffect(() => {
    const rotation = window.setInterval(() => setTip(value => (value + 1) % tips.length), 8000);
    const longer = window.setTimeout(() => setTakingLonger(true), 25000);
    return () => { window.clearInterval(rotation); window.clearTimeout(longer); };
  }, []);
  return <div className="idea-loading">
    <div className="idea-loading-heading" role="status"><span className="idea-loading-orb" aria-hidden="true"><Sparkles size={26} /></span><div><h3>Analyzing your startup idea</h3><p>{takingLonger ? 'Still working on your assessment. No need to start again—we’ll show it here when it’s ready.' : 'Preparing a clear assessment of your idea, with practical next steps.'}</p></div></div>
    <div className="idea-loading-preview" aria-hidden="true">{['Your idea score', 'Strengths & risks', 'Next steps'].map(label => <div key={label}><span>{label}</span><i /><i /></div>)}</div>
    <div className="idea-loading-tip" aria-live="off"><strong>While you wait</strong><p>{tips[tip]}</p></div>
  </div>;
}
