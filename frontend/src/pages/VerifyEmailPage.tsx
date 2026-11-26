import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Mail, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { AuthLayout } from '@/components/AuthLayout';
import { confirmEmail, resendVerification } from '@/lib/identity';
function pendingEmail(): { email: string; sent: boolean; sentAt: number } {
  try { const value = JSON.parse(sessionStorage.getItem('pendingVerification') ?? '{}'); return { email: typeof value.email === 'string' ? value.email : '', sent: value.sent !== false, sentAt: Number(value.sentAt) || 0 }; } catch { return { email: '', sent: true, sentAt: 0 }; }
}
export function VerifyEmailPage() {
  const [initial] = useState(pendingEmail);
  const [email, setEmail] = useState(initial.email); const [code, setCode] = useState('');
  const [pending, setPending] = useState(false); const [success, setSuccess] = useState(false);
  const [error, setError] = useState(''); const [notice, setNotice] = useState(initial.email ? (initial.sent ? 'We sent a confirmation code to your email. Check your inbox and spam folder.' : 'Your registration is pending, but we could not send the code. Please request a new code below.') : 'Enter the email address you registered with, then request a code.');
  const [cooldown, setCooldown] = useState(Math.max(0, Math.ceil((initial.sentAt + 60000 - Date.now()) / 1000)));
  const busy = useRef(false);
  useEffect(() => { if (!cooldown) return; const timer = window.setTimeout(() => setCooldown(value => Math.max(0, value - 1)), 1000); return () => window.clearTimeout(timer); }, [cooldown]);
  async function confirm(event: FormEvent) {
    event.preventDefault(); if (busy.current) return;
    if (!/^\d{6}$/.test(code)) { setError('Enter the six-digit code from your email.'); return; }
    busy.current = true; setPending(true); setError('');
    try { await confirmEmail(email, code); setSuccess(true); setCode(''); sessionStorage.removeItem('pendingVerification'); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Unable to confirm your email. Please try again.'); }
    finally { busy.current = false; setPending(false); }
  }
  async function resend() {
    if (busy.current || cooldown) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setError('Enter a valid email address first.'); return; }
    busy.current = true; setPending(true); setError(''); setNotice('');
    try { const result = await resendVerification(email.trim().toLowerCase()); setNotice(result.message); setCode(''); setCooldown(60); sessionStorage.setItem('pendingVerification', JSON.stringify({ email: email.trim().toLowerCase(), sent: true, sentAt: Date.now() })); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Unable to send a new code.'); }
    finally { busy.current = false; setPending(false); }
  }
  return <AuthLayout centerForm><div className="verification-icon">{success ? <CheckCircle2 size={25} /> : <Mail size={25} />}</div><header className="form-heading"><h1>{success ? 'Your account is ready' : 'Confirm your email'}</h1><p>{success ? 'Your email is confirmed. Sign in with your email and password to start planning.' : 'One last step. Enter the six-digit code from your email to complete your registration.'}</p></header>
    {success ? <a href="#/login" className="primary-button auth-signin-link">Continue to sign in</a> : <><form onSubmit={confirm} aria-label="Confirm your email" aria-busy={pending}><fieldset disabled={pending}>
      <div className="form-field"><label htmlFor="verification-email">Email address</label><input className="form-input" id="verification-email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={event => { setEmail(event.target.value); setCode(''); setNotice(''); }} /></div>
      <div className="form-field"><label htmlFor="verification-code">Confirmation code</label><input className="form-input verification-code" id="verification-code" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={event => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} aria-describedby="code-help" /><p id="code-help" className="password-help">Expires in 10 minutes. Up to five attempts per code.</p></div>
      {error && <p role="alert" className="request-error">{error}</p>}<button className="primary-button" type="submit" disabled={pending || code.length !== 6}>{pending ? 'Please wait…' : 'Confirm email'}</button>
    </fieldset></form>{notice && <p role="status" className="verification-notice">{notice}</p>}<div className="verification-resend"><span>Need another code?</span><button className="text-link" disabled={pending || cooldown > 0} onClick={resend}>{cooldown ? `Resend in ${cooldown}s` : 'Resend code'}</button></div><p className="auth-footer"><a href="#/login" className="text-link"><ArrowLeft size={15} aria-hidden="true" /> Back to sign in</a></p></>}
  </AuthLayout>;
}
