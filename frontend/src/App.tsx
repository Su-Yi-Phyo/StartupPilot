import { VerifyEmailPage } from './pages/VerifyEmailPage';
import { useCallback, useEffect, useState } from 'react';
import { RegisterPage } from './pages/RegisterPage';
import { LoginPage } from './pages/LoginPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { ProjectOverviewPage } from './pages/ProjectOverviewPage';
import { AccountPage } from './pages/AccountPage';
import { DashboardPage } from './pages/DashboardPage';
import { MvpPage } from './pages/MvpPage';
import { RoadmapPage } from './pages/RoadmapPage';
import { ValidationPage } from './pages/ValidationPage';
import { BusinessModelPage } from './pages/BusinessModelPage';
import type { Session } from './lib/authentication';

export function App() {
  const [route, setRoute] = useState(window.location.hash);
  const [session, setSession] = useState<Session | null>(null);
  const [sessionMessage, setSessionMessage] = useState('');
  const endSession = useCallback((expired: boolean) => {
    setSession(null);
    setSessionMessage(expired ? 'Your session has expired. Please sign in again.' : '');
    window.location.hash = '#/login';
    setRoute('#/login');
  }, []);
  const expireSession = useCallback(() => endSession(true), [endSession]);
  useEffect(() => {
    const changed = () => setRoute(window.location.hash);
    window.addEventListener('hashchange', changed);
    return () => window.removeEventListener('hashchange', changed);
  }, []);
  useEffect(() => {
    if (!session) return;
    const timeout = window.setTimeout(expireSession, Math.max(0, session.expiresAt - Date.now()));
    return () => window.clearTimeout(timeout);
  }, [session, expireSession]);

  if (route.startsWith('#/verify-email')) return <VerifyEmailPage />;
  if (session) {
    const validation = /^#\/projects\/([^/]+)\/validation$/.exec(route);
    if (validation || route === '#/validation') return <ValidationPage key={route} id={validation?.[1]} session={session} onLogout={() => endSession(false)} onExpired={expireSession} />;
    const canvas = /^#\/projects\/([^/]+)\/business-model$/.exec(route);
    if (canvas || route === '#/business-model') return <BusinessModelPage key={route} id={canvas?.[1]} session={session} onLogout={() => endSession(false)} onExpired={expireSession} />;
    const roadmap = /^#\/projects\/([^/]+)\/roadmap$/.exec(route);
    if (roadmap || route === '#/roadmap') return <RoadmapPage key={route} id={roadmap?.[1]} session={session} onLogout={() => endSession(false)} onExpired={expireSession} />;
    const planner = /^#\/projects\/([^/]+)\/mvp$/.exec(route);
    if (planner || route === '#/mvp') return <MvpPage key={route} id={planner?.[1]} session={session} onLogout={() => endSession(false)} onExpired={expireSession} />;
    if (route === '#/dashboard') return <DashboardPage session={session} onLogout={() => endSession(false)} onExpired={expireSession} />;
    if (route === '#/profile' || route === '#/settings') return <AccountPage key={route} section={route === '#/profile' ? 'profile' : 'settings'} session={session} onLogout={() => endSession(false)} onExpired={expireSession} onUserUpdated={user => setSession(value => value ? { ...value, user } : null)} />;
    const detail = /^#\/projects\/([^/]+)$/.exec(route);
    if (detail) return <ProjectOverviewPage key={detail[1]} id={detail[1]} session={session} onLogout={() => endSession(false)} onExpired={expireSession} />;
    return <ProjectsPage session={session} onLogout={() => endSession(false)} onExpired={expireSession} />;
  }
  return route === '#/login' || route === '#/validation' || route === '#/business-model' || route === '#/roadmap' || route === '#/mvp' || route === '#/dashboard' || route === '#/profile' || route === '#/settings' || route.startsWith('#/projects') ? <>{sessionMessage && <p className="session-notice" role="status">{sessionMessage}</p>}<LoginPage onSignedIn={value => { setSessionMessage(''); setSession(value); const destination = /^#\/projects\/[^/]+(?:\/(?:mvp|roadmap|business-model|validation))?$/.test(route) || route === '#/validation' || route === '#/business-model' || route === '#/roadmap' || route === '#/mvp' || route === '#/dashboard' || route === '#/profile' || route === '#/settings' ? route : '#/dashboard'; window.location.hash = destination; setRoute(destination); }} /></> : <RegisterPage />;
}
