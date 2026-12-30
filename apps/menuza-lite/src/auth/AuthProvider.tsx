import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import { PageLoader } from '../components/States';
import { useApi } from '../services/ApiProvider';
import type { SessionUser } from '../types';

interface AuthState { user: SessionUser | null; loading: boolean }
const AuthContext = createContext<AuthState>({ user: null, loading: true });

export function AuthProvider({ children }: { children: ReactNode }) {
  const api = useApi();
  const [state, setState] = useState<AuthState>({ user: null, loading: true });

  useEffect(() => {
    let active = true;
    const apply = (user: SessionUser | null) => {
      if (!active) return;
      // Keep the same object while the same person is signed in, so token refreshes do not reload pages.
      setState((old) => (!old.loading && old.user?.id === user?.id ? old : { user, loading: false }));
    };
    const unsubscribe = api.auth.onChange(apply);
    api.auth.getUser().then(apply, () => apply(null));
    return () => {
      active = false;
      unsubscribe();
    };
  }, [api]);

  return <AuthContext.Provider value={useMemo(() => state, [state])}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

/** Convenience only: it decides which page to show. The database enforces who can read what. */
export function RequireAuth() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <PageLoader />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet context={user} />;
}
