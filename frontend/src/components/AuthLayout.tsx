import type { ReactNode } from 'react';
import { Rocket, Sparkles } from 'lucide-react';

export function AuthLayout({ children, centerForm = false }: { children: ReactNode; centerForm?: boolean }) {
  return <main className={`auth-layout${centerForm ? ' auth-layout--centered' : ''}`}>
    <section className="form-panel" aria-label="Account access">
      <div className="form-content">
        <a className="brand" href="#/login"><span className="brand-icon"><Rocket aria-hidden="true" size={25} /></span><span>StartupPilot</span></a>
        {children}
      </div>
    </section>
    <aside className="presentation-panel" aria-label="About StartupPilot">
      <div className="presentation-content">
        <div className="ai-badge"><Sparkles size={18} aria-hidden="true" /> AI-powered startup planning</div>
        <h2>Turn your idea into a <span>validated startup.</span></h2>
        <p className="presentation-description">Validate ideas, build business models, plan your MVP, and<br className="wide-break" /> create your development roadmap with AI.</p>
        <div className="feature-grid">
          <div className="feature-card"><strong>4</strong><span>AI planning tools</span></div>
          <div className="feature-card"><strong>AI-assisted</strong><span>MVP planning</span></div>
          <div className="feature-card"><strong>Structured</strong><span>Idea evaluation</span></div>
          <div className="feature-card"><strong>9</strong><span>Canvas building blocks</span></div>
        </div>
      </div>
    </aside>
  </main>;
}
