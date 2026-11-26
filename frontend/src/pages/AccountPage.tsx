import { useRef, useState, type FormEvent } from 'react';
import { Check, LockKeyhole, Monitor, Moon, Sun, UserRound } from 'lucide-react';
import { ApplicationLayout } from '@/components/ApplicationLayout';
import type { Session } from '@/lib/authentication';
import type { RegisteredUser } from '@/lib/registration';
import { changePassword, updateProfile } from '@/lib/account';
import { SessionExpiredError } from '@/lib/projects';
import { saveAppearance, useAppearance, type Appearance } from '@/lib/appearance';

export function AccountPage({ section, session, onLogout, onExpired, onUserUpdated }: {
  section: 'profile' | 'settings'; session: Session; onLogout: () => void; onExpired: () => void; onUserUpdated: (user: RegisteredUser) => void;
}) {
  const [name, setName] = useState(session.user.name);
  const [passwords, setPasswords] = useState({ current: '', next: '', confirm: '' });
  const [pending, setPending] = useState<'profile' | 'password' | null>(null);
  const busy = useRef(false);
  const [feedback, setFeedback] = useState({ area: '', message: '', error: false });
  const { appearance } = useAppearance();
  const initials = session.user.name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
  function fail(area: string, error: unknown) {
    if (error instanceof SessionExpiredError) onExpired();
    else setFeedback({ area, message: error instanceof Error ? error.message : 'Unable to save changes.', error: true });
  }
  async function profile(event: FormEvent) {
    event.preventDefault(); if (busy.current) return;
    if (!name.trim() || [...name.trim()].length > 100) { setFeedback({ area: 'profile', message: 'Use a name between 1 and 100 characters.', error: true }); return; }
    busy.current = true; setPending('profile'); setFeedback({ area: '', message: '', error: false });
    try { const user = await updateProfile(session.accessToken, name); onUserUpdated(user); setName(user.name); setFeedback({ area: 'profile', message: 'Profile updated.', error: false }); }
    catch (error) { fail('profile', error); } finally { busy.current = false; setPending(null); }
  }
  async function password(event: FormEvent) {
    event.preventDefault(); if (busy.current) return;
    const length = [...passwords.next].length;
    const message = !passwords.current ? 'Enter your current password.' : length < 12 || length > 128 || /\s/u.test(passwords.next) ? 'Use 12–128 characters without spaces.' : passwords.next !== passwords.confirm ? 'Your new passwords must match.' : passwords.current === passwords.next ? 'Choose a different new password.' : '';
    if (message) { setFeedback({ area: 'password', message, error: true }); return; }
    busy.current = true; setPending('password'); setFeedback({ area: '', message: '', error: false });
    try { await changePassword(session.accessToken, passwords.current, passwords.next); setPasswords({ current: '', next: '', confirm: '' }); setFeedback({ area: 'password', message: 'Password changed. Use your new password the next time you sign in.', error: false }); }
    catch (error) { fail('password', error); } finally { busy.current = false; setPending(null); }
  }
  function notice(area: string) { return feedback.area === area && <p className={feedback.error ? 'workspace-error' : 'account-success'} role={feedback.error ? 'alert' : 'status'}>{feedback.message}</p>; }
  return <ApplicationLayout user={session.user} onLogout={onLogout}>
    <div className="account-page"><header className="account-heading"><span className="account-eyebrow">YOUR WORKSPACE</span><h1>{section === 'profile' ? 'Your profile' : 'Settings'}</h1><p>{section === 'profile' ? 'A few details that make this workspace yours.' : 'Make StartupPilot comfortable for the way you work.'}</p></header>
      {section === 'profile' ? <>
        <section className="account-identity"><span className="avatar account-avatar">{initials}</span><div><h2>{session.user.name}</h2><p>{session.user.email}</p></div><span className="account-member">Member since {new Intl.DateTimeFormat(undefined, { month: 'short', year: 'numeric' }).format(new Date(session.user.createdAt))}</span></section>
        <section className="account-panel"><div className="account-section-heading"><UserRound size={21} aria-hidden="true" /><div><h2>Personal details</h2><p>Your name appears in your workspace.</p></div></div><form onSubmit={profile} noValidate><fieldset disabled={pending !== null}><div className="project-field"><label htmlFor="account-name">Full name</label><input id="account-name" autoComplete="name" value={name} maxLength={100} onChange={event => setName(event.target.value)} required /></div><div className="project-field"><label htmlFor="account-email">Email address</label><input id="account-email" type="email" value={session.user.email} readOnly aria-describedby="email-note" /><p className="account-help" id="email-note">Your sign-in email cannot be changed here.</p></div>{notice('profile')}<div className="account-form-actions"><button className="workspace-button" type="submit" disabled={pending !== null || name.trim() === session.user.name}>{pending === 'profile' ? 'Saving…' : 'Save Changes'}</button></div></fieldset></form></section>
        {<><section className="account-panel"><div className="account-section-heading"><LockKeyhole size={21} aria-hidden="true" /><div><h2>Password & security</h2><p>Keep your account protected with a password only you know.</p></div></div><form onSubmit={password} noValidate><fieldset disabled={pending !== null}><div className="project-field"><label htmlFor="current-password">Current password</label><input id="current-password" type="password" autoComplete="current-password" value={passwords.current} maxLength={128} onChange={event => setPasswords(value => ({ ...value, current: event.target.value }))} required /></div><div className="account-password-row"><div className="project-field"><label htmlFor="new-password">New password</label><input id="new-password" type="password" autoComplete="new-password" value={passwords.next} maxLength={128} aria-describedby="new-password-note" onChange={event => setPasswords(value => ({ ...value, next: event.target.value }))} required /></div><div className="project-field"><label htmlFor="confirm-password">Confirm new password</label><input id="confirm-password" type="password" autoComplete="new-password" value={passwords.confirm} maxLength={128} onChange={event => setPasswords(value => ({ ...value, confirm: event.target.value }))} required /></div></div><p className="account-help" id="new-password-note">Use 12–128 characters without spaces. Numbers and special characters are allowed.</p>{notice('password')}<div className="account-form-actions"><button className="workspace-button" type="submit" disabled={pending !== null}>{pending === 'password' ? 'Updating…' : 'Update Password'}</button></div></fieldset></form></section></>}

      </> : <section className="account-panel"><div className="account-section-heading"><Sun size={21} aria-hidden="true" /><div><h2>Appearance</h2><p>Choose a theme. Your preference is saved on this browser.</p></div></div><div className="appearance-options" role="group" aria-label="Appearance">{([
        ['light', 'Light', 'A bright, clear workspace.', Sun], ['dark', 'Dark', 'A softer view after hours.', Moon], ['system', 'System', 'Follow your device setting.', Monitor],
      ] as const).map(([value, label, description, Icon]) => <button className={`appearance-option appearance-option--${value}`} key={value} aria-label={label} aria-pressed={appearance === value} onClick={() => { const saved = saveAppearance(value as Appearance); setFeedback({ area: 'appearance', error: !saved, message: saved ? `${label} appearance saved.` : 'Appearance changed for this session. Browser storage is unavailable.' }); }}><span className="appearance-preview" aria-hidden="true"><span /><span><i /><i /><i /></span></span><span className="appearance-label"><Icon size={18} aria-hidden="true" />{label}{appearance === value && <Check size={17} aria-hidden="true" />}</span><span className="account-help">{description}</span></button>)}</div>{notice('appearance')}<p className="account-help appearance-note">Appearance applies to your signed-in workspace. Sign-in and registration keep their original design.</p></section>}
    </div>
  </ApplicationLayout>;
}
