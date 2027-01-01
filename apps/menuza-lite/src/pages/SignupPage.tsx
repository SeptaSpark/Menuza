import { useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router';
import { useAuth } from '../auth/AuthProvider';
import { Button } from '../components/Button';
import { TextField } from '../components/Field';
import { PageLoader } from '../components/States';
import { usePageTitle } from '../hooks/usePageTitle';
import { useSubmit } from '../hooks/useSubmit';
import { AuthLayout } from '../layouts/AuthLayout';
import { useApi } from '../services/ApiProvider';
import { emailError, PASSWORD_MIN, passwordError } from '../validation';

export default function SignupPage() {
  usePageTitle('Create an account');
  const api = useApi();
  const { user, loading } = useAuth();
  const { busy, error, submit } = useSubmit();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ fullName?: string | null; email?: string | null; password?: string | null }>({});
  const [confirmEmail, setConfirmEmail] = useState(false);
  const [resent, setResent] = useState(false);

  if (loading) return <PageLoader />;
  if (user) return <Navigate to="/onboarding" replace />;
  if (confirmEmail) {
    return (
      <AuthLayout title="Check your email" footer={<Link to="/login">Go to sign in</Link>}>
        <p>If <strong>{email.trim()}</strong> is new to SeptaMenu, we sent it a link. Open it to confirm your address and set up your restaurant. If you do not see it in a few minutes, look in your spam folder.</p>
        <p>Already have an account with this email? <Link to="/login">Sign in</Link> or <Link to="/forgot-password">reset your password</Link>.</p>
        {error && <p className="form-error" role="alert">{error}</p>}
        <Button busy={busy} onClick={() => void submit(async () => { setResent(false); await api.auth.resendConfirmation(email.trim()); setResent(true); })}>Send the link again</Button>
        <p role="status" className="muted">{resent ? 'If the address needs confirming, a new link is on its way.' : ''}</p>
      </AuthLayout>
    );
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const found = { fullName: fullName.trim() ? null : 'Enter your name.', email: emailError(email), password: passwordError(password) };
    setErrors(found);
    if (found.fullName || found.email || found.password) return;
    void submit(async () => {
      const { needsEmailConfirmation } = await api.auth.signUp({ email: email.trim(), password, fullName: fullName.trim() });
      if (needsEmailConfirmation) setConfirmEmail(true);
    });
  };

  return (
    <AuthLayout title="Create an account" intro="Next you will add your restaurant’s details." footer={<>Already have an account? <Link to="/login">Sign in</Link></>}>
      <form className="stack" onSubmit={onSubmit} noValidate>
        <TextField label="Your name" name="name" autoComplete="name" maxLength={120} value={fullName} error={errors.fullName} onChange={(event) => setFullName(event.target.value)} />
        <TextField label="Email" type="email" name="email" autoComplete="username" value={email} error={errors.email} onChange={(event) => setEmail(event.target.value)} />
        <TextField label="Password" type="password" name="password" autoComplete="new-password" value={password} error={errors.password}
          hint={api.mode === 'demo' ? 'The demo does not check or keep passwords. Do not use a real one.' : `At least ${PASSWORD_MIN} characters.`} onChange={(event) => setPassword(event.target.value)} />
        {error && <p className="form-error" role="alert">{error}</p>}
        <Button type="submit" variant="primary" busy={busy}>Create account</Button>
      </form>
    </AuthLayout>
  );
}
