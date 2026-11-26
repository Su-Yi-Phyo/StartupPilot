import { useRef, useState, type FormEvent } from 'react';
import { AuthLayout } from '@/components/AuthLayout';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/PasswordInput';
import { Button } from '@/components/ui/button';
import { signIn, type Session } from '@/lib/authentication';

export function LoginPage({ onSignedIn }: { onSignedIn: (session: Session) => void }) {
  const [rememberedEmail] = useState(() => { try { return localStorage.getItem('startuppilot.rememberedEmail') ?? ''; } catch { return ''; } });
  const [remember, setRemember] = useState(!!rememberedEmail);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const submitting = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const email = String(data.get('email') ?? '').trim();
    const password = String(data.get('password') ?? '');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || [...password].length < 12 || [...password].length > 128) {
      setError('Enter a valid email and a password of 12–128 characters.');
      return;
    }
    submitting.current = true;
    setPending(true);
    setError('');
    try {
      const session = await signIn(email, password);
      try { if (remember) localStorage.setItem('startuppilot.rememberedEmail', email.toLowerCase()); else localStorage.removeItem('startuppilot.rememberedEmail'); } catch { /* Sign-in remains available when browser storage is blocked. */ }
      form.reset();
      onSignedIn(session);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Unable to sign in. Please try again.');
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  return <AuthLayout centerForm>
    <header className="form-heading"><h1>Sign in to StartupPilot</h1><p>Continue building and validating your startup ideas.</p></header>
    <form aria-label="Sign in" onSubmit={submit} noValidate aria-busy={pending}>
      <fieldset disabled={pending}>
        <div className="form-field"><label htmlFor="login-email">Email</label><Input id="login-email" name="email" type="email" autoComplete="username" defaultValue={rememberedEmail} required /></div>
        <div className="form-field"><label htmlFor="login-password">Password</label><PasswordInput id="login-password" name="password" autoComplete="current-password" required /></div>
        <label className="login-remember"><input type="checkbox" checked={remember} onChange={event => { setRemember(event.target.checked); if (!event.target.checked) { try { localStorage.removeItem('startuppilot.rememberedEmail'); } catch { /* Storage may be unavailable. */ } } }} />Remember me</label>
        <p className="login-remember-help">Remember my email on this device. Your browser can securely save and autofill your password.</p>
        {error && <p role="alert" className="request-error">{error}{error.includes('Confirm your email') && <> <a className="text-link" href="#/verify-email">Confirm email</a></>}</p>}
        <Button type="submit" disabled={pending}>{pending ? 'Signing in…' : 'Sign In'}</Button>
      </fieldset>
    </form>
    <p className="auth-footer">Don’t have an account? <a className="text-link" href="#/register">Sign up</a></p>
  </AuthLayout>;
}
