import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Compass, FolderKanban, GitBranch, LayoutDashboard, ListChecks, LogOut, Menu, X, Rocket, Settings, Sparkles, UserRound } from 'lucide-react';
import type { RegisteredUser } from '@/lib/registration';
import { useAppearance } from '@/lib/appearance';

const tools = [
  [Sparkles, 'Validation'], [Compass, 'Business Model'], [ListChecks, 'MVP Planner'], [GitBranch, 'Roadmap'],
] as const;
const toolRoutes: Record<string, string> = { Validation: 'validation', 'Business Model': 'business-model', 'MVP Planner': 'mvp', Roadmap: 'roadmap' };

export function ApplicationLayout({ user, onLogout, children }: { user: RegisteredUser; onLogout: () => void; children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const logoutDialog = useRef<HTMLDialogElement>(null);
  const logoutTitle = useId();
  useEffect(() => {
    if (!logoutOpen) return;
    const previous = document.activeElement as HTMLElement | null;
    const dialog = logoutDialog.current!;
    dialog.showModal();
    return () => { dialog.close(); previous?.focus(); };
  }, [logoutOpen]);
  const menuId = useId();
  const contentId = useId();
  const { theme } = useAppearance();
  const toolSection = /^#\/(?:projects\/[^/]+\/)?(validation|business-model|mvp|roadmap)$/.exec(window.location.hash)?.[1];
  const section = toolSection ?? (window.location.hash === '#/dashboard' ? 'dashboard' : window.location.hash === '#/profile' ? 'profile' : window.location.hash === '#/settings' ? 'settings' : 'projects');
  const initials = user.name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
  return <div className="workspace" data-theme={theme}>
    <a className="workspace-skip-link" href={`#${contentId}`} onClick={e => { e.preventDefault(); document.getElementById(contentId)?.focus(); }}>Skip to content</a>
    <aside className={`workspace-sidebar${menuOpen ? ' mobile-menu-open' : ''}`} aria-label="Application sidebar">
      <div className="workspace-mobile-heading"><div className="workspace-brand"><span><Rocket size={25} aria-hidden="true" /></span>StartupPilot</div><button className="workspace-menu-toggle" aria-label={menuOpen ? 'Close navigation' : 'Open navigation'} aria-expanded={menuOpen} aria-controls={menuId} onClick={() => setMenuOpen(v => !v)}>{menuOpen ? <X size={22} /> : <Menu size={22} />}</button></div>
      <div className="workspace-navigation" id={menuId} onKeyDown={e => { if (e.key === 'Escape') { setMenuOpen(false); e.currentTarget.parentElement?.querySelector<HTMLButtonElement>('.workspace-menu-toggle')?.focus(); } }} onClick={e => { if ((e.target as Element).closest('a')) setMenuOpen(false); }}>
      <nav aria-label="Main navigation">
        <a href="#/dashboard" aria-current={section === 'dashboard' ? 'page' : undefined}><LayoutDashboard size={19} />Dashboard</a>
        <a href="#/projects" aria-current={section === 'projects' ? 'page' : undefined}><FolderKanban size={19} />My Projects</a>
        <p className="nav-heading">AI TOOLS</p>
        {tools.map(([Icon, title]) => toolRoutes[title] ? <a href={`#/${toolRoutes[title]}`} key={title} aria-current={section === toolRoutes[title] ? 'page' : undefined}><Icon size={19} />{title}</a> : <button key={title} disabled title={`${title} is not implemented yet`}><Icon size={19} />{title}</button>)}
      </nav>
      <div className="sidebar-bottom">
        <a href="#/settings" aria-current={section === 'settings' ? 'page' : undefined}><Settings size={19} />Settings</a>
        <a href="#/profile" aria-current={section === 'profile' ? 'page' : undefined}><UserRound size={19} />Profile</a>
        <button onClick={() => setLogoutOpen(true)}><LogOut size={19} />Logout</button>
        <div className="sidebar-profile"><span className="avatar">{initials}</span><div><strong>{user.name}</strong><span title={user.email}>{user.email}</span></div></div>
      </div>
      </div>
    </aside>
    <div className="workspace-body">
      <main className="workspace-main" id={contentId} tabIndex={-1}>{children}</main>
    </div>
    {logoutOpen && <dialog ref={logoutDialog} className="project-dialog logout-dialog" aria-labelledby={logoutTitle} onCancel={event => { event.preventDefault(); setLogoutOpen(false); }}>
      <div className="logout-dialog-content"><span className="logout-dialog-icon"><LogOut size={24} aria-hidden="true" /></span><h2 id={logoutTitle}>Log out of StartupPilot?</h2><p>You’ll return to the sign-in page. Any unsaved changes may be lost.</p></div>
      <footer className="wizard-footer"><button className="secondary-action" autoFocus onClick={() => setLogoutOpen(false)}>Stay signed in</button><button className="workspace-button" onClick={() => { setLogoutOpen(false); onLogout(); }}>Yes, log out</button></footer>
    </dialog>}
  </div>;
}
