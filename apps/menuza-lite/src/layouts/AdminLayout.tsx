import { lazy, Suspense, useCallback } from 'react';
import { Navigate, useOutletContext } from 'react-router';
import { useAuth } from '../auth/AuthProvider';
import { Button } from '../components/Button';
import { ErrorState, PageLoader } from '../components/States';
import { useLoad } from '../hooks/useLoad';
import type { TicketState } from '../services/api';
import { useApi } from '../services/ApiProvider';
import type { AdminOverview } from '../types';
import { WorkspaceShell, type ShellLink } from './WorkspaceShell';

const SecondStep = lazy(() => import('../pages/SecondStep'));

const LINKS: ShellLink[] = [
  { to: '/admin', label: 'Restaurants', icon: 'M4 20V9l2-5h12l2 5v11ZM4 9h16M10 20v-6h4v6' },
  { to: '/admin/templates', label: 'Templates', icon: 'M4 4h16v5H4ZM4 13h7v7H4ZM15 13h5v7h-5Z' },
  { to: '/admin/stickers', label: 'Stickers', icon: 'M4 4h6v6H4ZM14 4h6v6h-6ZM4 14h6v6H4ZM14 14h2v2h-2ZM18 18h2v2h-2Z', under: '/admin' },
  { to: '/admin/tickets', label: 'Tickets', icon: 'M4 5h16v11H11l-5 4v-4H4ZM8 9h8M8 12h5' },
  { to: '/admin/accounts', label: 'New accounts', icon: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21c0-4 3.500-6 8-6s8 2 8 6' },
  { to: '/admin/problems', label: 'Problems', icon: 'M12 4 2.5 20h19ZM12 10v4M12 17v.01' },
];

export interface AdminContext { overview: AdminOverview; showSuspended: (businessId: string, suspended: boolean) => void; showTemplates: (businessId: string, templates: string[]) => void; removeProblem: (id: string) => void; showTicket: (id: string, state: TicketState) => void }
export const useAdmin = () => useOutletContext<AdminContext>();

/** For the SeptaMenu team. This only decides what to show: the database refuses the data to everyone else. */
export default function AdminLayout() {
  // Starts from nothing for each account, so that one never sees what was loaded for another.
  return <AdminArea key={useAuth().user?.id} />;
}

function AdminArea() {
  const api = useApi();
  const { data, error, loading, reload, setData } = useLoad(useCallback(async () => {
    if (!(await api.admin.isAdmin())) return null;
    const step = await api.admin.secondStep();
    return step === 'done' ? api.admin.overview() : step;
  }, [api]));
  if (data === undefined) return error ? <main className="page-center"><ErrorState message={error} onRetry={reload} /></main> : <PageLoader />;
  if (data === null) return <Navigate to="/dashboard" replace />;
  if (typeof data === 'string') return <Suspense fallback={<PageLoader />}><SecondStep setup={data === 'setup'} onDone={reload} /></Suspense>;

  const change = (update: (old: AdminOverview) => AdminOverview) => setData((old) => (old && typeof old === 'object' ? update(old) : old));
  const context: AdminContext = {
    overview: data,
    showSuspended: (id, suspended) => change((old) => ({ ...old, businesses: old.businesses.map((row) => (row.id === id ? { ...row, suspended } : row)) })),
    showTemplates: (id, templates) => change((old) => ({ ...old, businesses: old.businesses.map((row) => (row.id === id ? { ...row, allowedTemplates: templates, template: row.template && templates.includes(row.template) ? row.template : null } : row)) })),
    removeProblem: (id) => change((old) => ({ ...old, problems: old.problems.filter((row) => row.id !== id) })),
    showTicket: (id, state) => change((old) => ({ ...old, tickets: old.tickets.map((row) => (row.id === id ? { ...row, ...state } : row)) })),
  };
  const counts: Record<string, number> = { '/admin/problems': data.problems.length, '/admin/tickets': data.tickets.filter((ticket) => ticket.status === 'open').length };
  return <WorkspaceShell label="Admin" links={LINKS.map((link) => ({ ...link, count: counts[link.to] ?? 0 }))} title={<><strong>SeptaMenu team</strong><span className="badge">Admin</span></>} actions={<Button variant="quiet" busy={loading} onClick={reload}>Refresh</Button>} notice={error && <p className="paused-notice" role="alert">The list could not be refreshed, so it may be out of date. {error}</p>} context={context} />;
}
