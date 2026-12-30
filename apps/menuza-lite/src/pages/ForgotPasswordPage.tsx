import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Button } from '../components/Button';
import { TextField } from '../components/Field';
import { usePageTitle } from '../hooks/usePageTitle';
import { useSubmit } from '../hooks/useSubmit';
import { AuthLayout } from '../layouts/AuthLayout';
import { useApi } from '../services/ApiProvider';
import { emailError } from '../validation';

export default function ForgotPasswordPage() {
  usePageTitle('Reset your password');
  const api = useApi();
  const { busy, error, submit } = useSubmit();
  const [email, setEmail] = useState('');
  const [invalid, setInvalid] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const problem = emailError(email);
    setInvalid(problem);
    if (!problem) void submit(async () => {
      await api.auth.sendPasswordReset(email.trim());
      setSent(true);
    });
  };

  return (
    <AuthLayout title="Reset your password" footer={<Link to="/login">Back to sign in</Link>}>
      {sent ? <p role="status">If there is an account for <strong>{email.trim()}</strong>, we have sent it a link to choose a new password.</p> : (
        <form className="stack" onSubmit={onSubmit} noValidate>
          <TextField label="Email" type="email" autoComplete="username" value={email} error={invalid} onChange={(event) => setEmail(event.target.value)} />
          {error && <p className="form-error" role="alert">{error}</p>}
          <Button type="submit" variant="primary" busy={busy}>Send reset link</Button>
        </form>
      )}
    </AuthLayout>
  );
}
