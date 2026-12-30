import { useCallback, useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { ErrorState, PageLoader } from '../components/States';
import { errorMessage } from '../services/api';
import { useApi } from '../services/ApiProvider';

/** Signing out is a page of its own so that a form with unsaved changes can ask first, as for any other link. */
export default function SignOutPage() {
  const api = useApi();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  // Only our own button brings this along: a link from elsewhere must not sign anyone out.
  const state: unknown = useLocation().state;
  const asked = typeof state === 'object' && state !== null && 'signOut' in state;

  const signOut = useCallback(() => {
    setError(null);
    api.auth.signOut().then(() => navigate('/login', { replace: true }), (cause: unknown) => setError(errorMessage(cause)));
  }, [api, navigate]);
  useEffect(() => {
    if (asked) signOut();
  }, [asked, signOut]);

  if (!asked) return <Navigate to="/" replace />;
  return error ? <main className="page-center"><ErrorState message={error} onRetry={signOut} /></main> : <PageLoader />;
}
