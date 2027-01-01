import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { useAuth } from '../auth/AuthProvider';
import { Button } from '../components/Button';
import { TextField } from '../components/Field';
import { PageLoader } from '../components/States';
import { usePageTitle } from '../hooks/usePageTitle';
import { useSubmit } from '../hooks/useSubmit';
import { AuthLayout } from '../layouts/AuthLayout';
import { useApi } from '../services/ApiProvider';
import { emailError } from '../validation';

const DEMO_DOORS = [
  { email: 'arun@demo.menuza', label: 'Open the demo dashboard', detail: 'As a restaurant owner: dishes, prices, QR codes', icon: 'M4 10l1.500-5h13L20 10M5 10v10h14V10M4 10h16M10 20v-5h4v5' },
  { email: 'ravi@demo.menuza', label: 'See a caterer’s dashboard', detail: 'Functions only: dishes priced per person', icon: 'M3 13C6 6 14 4 21 6c0 8-6 13-13 12-3 0-5-2-5-5ZM3 13c6 0 12-2 18-7' },
  { email: 'priya@demo.menuza', label: 'See the SeptaMenu team’s view', detail: 'As super admin: all restaurants and templates', icon: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6ZM9 12l2 2 4-4' },
];

/** Only paths inside this app, never an address someone put in a link. */
function returnPath(state: unknown): string {
  const from = typeof state === 'object' && state !== null && 'from' in state ? state.from : null;
  return typeof from === 'string' && /^\/(dashboard|onboarding|admin)/.test(from) ? from : '/dashboard';
}

export default function LoginPage() {
  usePageTitle('Sign in');
  const api = useApi();
  const isDemo = api.mode === 'demo';
  const { user, loading } = useAuth();
  const location = useLocation();
  const { busy, error, submit } = useSubmit();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string | null; password?: string | null }>({});

  if (loading) return <PageLoader />;
  if (user) return <Navigate to={returnPath(location.state)} replace />;

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const found = { email: emailError(email), password: password || isDemo ? null : 'Enter your password.' };
    setErrors(found);
    if (!found.email && !found.password) void submit(() => api.auth.signIn({ email: email.trim(), password }));
  };

  return (
    <AuthLayout title="Sign in" footer={<>New to SeptaMenu? <Link to="/signup">Create an account</Link></>}>
      {isDemo && (
        <div className="demo-entry">
          <p>Look around a sample restaurant. No password needed.</p>
          {DEMO_DOORS.map((door) => (
            <Button key={door.email} className="demo-door" busy={busy} aria-label={door.label} aria-describedby={door.email} onClick={() => void submit(() => api.auth.signIn({ email: door.email, password: '' }))}>
              <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={door.icon} /></svg>
              <span>{door.label}<small id={door.email}>{door.detail}</small></span>
            </Button>
          ))}
        </div>
      )}
      <form className="stack" onSubmit={onSubmit} noValidate>
        <TextField label="Email" type="email" name="email" autoComplete="username" value={email} error={errors.email} onChange={(event) => setEmail(event.target.value)} />
        <TextField label="Password" type="password" name="password" autoComplete="current-password" value={password} error={errors.password}
          hint={isDemo ? 'Leave this empty. The demo has no passwords.' : undefined} onChange={(event) => setPassword(event.target.value)} />
        {error && <p className="form-error" role="alert">{error}</p>}
        <Button type="submit" variant="primary" busy={busy}>Sign in</Button>
        {!isDemo && <Link to="/forgot-password">Forgot your password?</Link>}
      </form>
    </AuthLayout>
  );
}
