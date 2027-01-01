import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '../auth/AuthProvider';
import { Button } from '../components/Button';
import { TextField } from '../components/Field';
import { PageLoader } from '../components/States';
import { useToast } from '../components/Toast';
import { usePageTitle } from '../hooks/usePageTitle';
import { useSubmit } from '../hooks/useSubmit';
import { AuthLayout } from '../layouts/AuthLayout';
import { ApiError } from '../services/api';
import { useApi } from '../services/ApiProvider';
import { PASSWORD_MIN, passwordError } from '../validation';
import SecondStep from './SecondStep';

/** Opened from the emailed link, which signs the owner in before this page shows. */
export default function ResetPasswordPage() {
  usePageTitle('Choose a new password');
  const api = useApi();
  const notify = useToast();
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const { busy, error, submit } = useSubmit();
  const [password, setPassword] = useState('');
  const [invalid, setInvalid] = useState<string | null>(null);
  const [needsCode, setNeedsCode] = useState(false);

  if (loading) return <PageLoader />;
  if (!user) {
    return (
      <AuthLayout title="This link does not work any more" footer={<Link to="/login">Back to sign in</Link>}>
        <p>Reset links can be used once and expire after a while. <Link to="/forgot-password">Send a new link</Link></p>
      </AuthLayout>
    );
  }
  const save = async () => {
    await api.auth.updatePassword(password);
    notify('Password changed');
    navigate('/dashboard', { replace: true });
  };
  // The SeptaMenu team's accounts need the code from the phone as well: the emailed link alone is refused.
  if (needsCode) return <SecondStep setup={false} onDone={() => { setNeedsCode(false); void submit(save); }} />;
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const problem = passwordError(password);
    setInvalid(problem);
    if (!problem) void submit(() => save().catch((cause: unknown) => {
      if (!(cause instanceof ApiError && cause.code === 'forbidden')) throw cause;
      setNeedsCode(true);
    }));
  };
  return (
    <AuthLayout title="Choose a new password">
      <form className="stack" onSubmit={onSubmit} noValidate>
        <TextField label="New password" type="password" autoComplete="new-password" hint={`At least ${PASSWORD_MIN} characters.`} value={password} error={invalid} onChange={(event) => setPassword(event.target.value)} />
        {error && <p className="form-error" role="alert">{error}</p>}
        <Button type="submit" variant="primary" busy={busy}>Save password</Button>
      </form>
    </AuthLayout>
  );
}
