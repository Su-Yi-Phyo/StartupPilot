import { useRef, useState, type FormEvent } from 'react';
import { AuthLayout } from '@/components/AuthLayout';
import { LegalDialog } from '@/components/LegalDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/PasswordInput';
import { register } from '@/lib/registration';

type Fields = 'name' | 'email' | 'password' | 'confirmPassword' | 'agreement';
type Errors = Partial<Record<Fields, string>>;

export function RegisterPage() {
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState('');
  const [createdEmail, setCreatedEmail] = useState('');
  const [pending, setPending] = useState(false);
  const submitting = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const name = String(data.get('name') ?? '').trim();
    const email = String(data.get('email') ?? '').trim().toLowerCase();
    const password = String(data.get('password') ?? '');
    const confirm = String(data.get('confirmPassword') ?? '');
    const next: Errors = {};
    if (!name || [...name].length > 100) next.name = 'Enter your full name (1–100 characters).';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) next.email = 'Enter a valid email address.';
    if ([...password].length < 12 || [...password].length > 128) next.password = 'Use between 12 and 128 characters.';
    else if (/\s/u.test(password)) next.password = 'Your password must not contain whitespace.';
    if (!confirm || password !== confirm) next.confirmPassword = 'Your passwords must match.';
    if (data.get('agreement') !== 'on') next.agreement = 'Please review and accept the terms to continue.';
    setErrors(next);
    setFailure('');
    if (Object.keys(next).length) {
      const first = form.elements.namedItem(Object.keys(next)[0]);
      if (first instanceof HTMLElement) first.focus();
      return;
    }
    submitting.current = true;
    setPending(true);
    try {
      const user = await register({ name, email, password });
      form.reset();
      if (user.verificationRequired) {
        sessionStorage.setItem('pendingVerification', JSON.stringify({ email: user.email, sent: user.verificationEmailSent !== false, sentAt: Date.now() }));
        window.location.hash = '#/verify-email';
      } else setCreatedEmail(user.email);
    } catch (error) {
      setFailure(error instanceof Error ? error.message : 'Unable to create your account. Please try again.');
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  function fieldError(field: Fields) {
    return errors[field] ? <p className="field-error" id={`${field}-error`}>{errors[field]}</p> : null;
  }

  return <AuthLayout>
    <header className="form-heading"><h1>Create your account</h1><p>Start validating your startup idea in minutes.</p></header>
    {createdEmail ? <section className="registration-success" role="status"><h2>Account created</h2><p>Your account for <strong>{createdEmail}</strong> is ready. You can now <a className="text-link" href="#/login">sign in</a>.</p></section> :
      <form onSubmit={submit} noValidate aria-label="Create your account" aria-busy={pending}>
        <fieldset disabled={pending}>
          <div className="form-field"><label htmlFor="name">Full Name</label><Input id="name" name="name" autoComplete="name" required aria-invalid={!!errors.name} aria-describedby={errors.name ? 'name-error' : undefined} />{fieldError('name')}</div>
          <div className="form-field"><label htmlFor="email">Email</label><Input id="email" name="email" type="email" autoComplete="email" required aria-invalid={!!errors.email} aria-describedby={errors.email ? 'email-error' : undefined} />{fieldError('email')}</div>
          <div className="password-row">
            <div className="form-field"><label htmlFor="password">Password</label><PasswordInput id="password" name="password" autoComplete="new-password" required aria-invalid={!!errors.password} aria-describedby={errors.password ? 'password-help password-error' : 'password-help'} />{fieldError('password')}</div>
            <div className="form-field"><label htmlFor="confirmPassword">Confirm Password</label><PasswordInput id="confirmPassword" name="confirmPassword" visibilityLabel="confirm password" autoComplete="new-password" required aria-invalid={!!errors.confirmPassword} aria-describedby={errors.confirmPassword ? 'confirmPassword-error' : undefined} />{fieldError('confirmPassword')}</div>
          </div>
          <p id="password-help" className="password-help">Use 12–128 characters without spaces. Numbers and special characters are allowed.</p>
          <div className="agreement-row"><input id="agreement" name="agreement" type="checkbox" required aria-invalid={!!errors.agreement} aria-describedby={errors.agreement ? 'agreement-error' : undefined} /><div><label htmlFor="agreement">I agree to the </label><LegalDialog document="terms" /><span> and acknowledge the </span><LegalDialog document="privacy" /><span>.</span></div></div>
          {fieldError('agreement')}
          {failure && <p role="alert" className="request-error">{failure}</p>}
          <Button type="submit" disabled={pending}>{pending ? 'Creating account…' : 'Create Account'}</Button>
        </fieldset>
      </form>}
    <p className="auth-footer">Already have an account? <a className="text-link" href="#/login">Sign in</a></p>
  </AuthLayout>;
}
