import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../auth/AuthProvider';
import { Button } from '../components/Button';
import { TextField } from '../components/Field';
import { QrCard } from '../components/qr/QrCard';
import { usePageTitle } from '../hooks/usePageTitle';
import { useSubmit } from '../hooks/useSubmit';
import { AuthLayout } from '../layouts/AuthLayout';
import { useApi } from '../services/ApiProvider';
import type { SecondStepSetup } from '../types';
import '../styles/qr.css';

/** A code from the administrator's phone, on top of the password. The database refuses the admin area without it. */
export default function SecondStep({ setup, onDone }: { setup: boolean; onDone: () => void }) {
  usePageTitle(setup ? 'Set up the second step' : 'Second step');
  const api = useApi();
  const { user } = useAuth();
  const { busy, error, submit } = useSubmit();
  const [secret, setSecret] = useState<SecondStepSetup | null>(null);
  const [code, setCode] = useState('');
  const [invalid, setInvalid] = useState<string | null>(null);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const digits = code.replace(/\s/g, '');
    const problem = /^\d{6}$/.test(digits) ? null : 'Enter the 6 digits the app shows.';
    setInvalid(problem);
    if (!problem) void submit(async () => {
      await api.admin.confirmSecondStep(digits, secret?.id);
      onDone();
    });
  };

  const footer = <Link to="/sign-out" state={{ signOut: true }}>Sign out</Link>;
  if (setup && !secret) {
    return (
      <AuthLayout title="Protect the admin area" intro="This account can see every restaurant’s contact details, so a password alone is not enough. You will also need a code from your phone." footer={footer}>
        <p>First install an authenticator app on your phone, such as Google Authenticator or Microsoft Authenticator. Both are free.</p>
        {error && <p className="form-error" role="alert">{error}</p>}
        <Button variant="primary" busy={busy} onClick={() => void submit(async () => setSecret(await api.admin.startSecondStep()))}>I have the app</Button>
      </AuthLayout>
    );
  }
  return (
    <AuthLayout title={setup ? 'Connect your app' : 'Enter your code'} intro={setup ? 'Scan this with the authenticator app, then type the 6 digits it shows.' : 'Open the authenticator app on your phone and type the 6 digits for SeptaMenu.'} footer={footer}>
      {secret && (
        <>
          <div className="second-step-code"><QrCard url={secret.uri} title="SeptaMenu admin" subtitle={user?.email ?? ''} /></div>
          <p>Cannot scan? Type this key into the app: <strong className="second-step-key">{secret.key.match(/.{1,4}/g)?.join(' ')}</strong></p>
          <p className="muted">Save the key in your password manager now. It gets you back in if you lose your phone, and it is shown only once.</p>
        </>
      )}
      <form className="stack" onSubmit={onSubmit} noValidate>
        <TextField label="6-digit code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} autoFocus={!setup} value={code} error={invalid} onChange={(event) => setCode(event.target.value)} />
        {error && <p className="form-error" role="alert">{error}</p>}
        <Button type="submit" variant="primary" busy={busy}>Continue</Button>
      </form>
    </AuthLayout>
  );
}
