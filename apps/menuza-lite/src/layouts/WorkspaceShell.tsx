import { Suspense, useEffect, type ReactNode } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { Brand } from '../components/Brand';
import { Button } from '../components/Button';
import { DemoBanner } from '../components/DemoBanner';
import { PageLoader } from '../components/States';
import '../styles/owner.css';

export interface ShellLink {
  to: string;
  label: string;
  icon: string;
  /** Something waiting there, shown when above zero. */
  count?: number;
  /** Left out of the bar on a phone, where this other link stands for it. */
  under?: string;
}
interface Props { label: string; links: ShellLink[]; title: ReactNode; actions?: ReactNode; notice?: ReactNode; context?: unknown }

/** The frame around the owner's dashboard and the admin area: navigation, top bar and the page. */
export function WorkspaceShell({ label, links, title, actions, notice, context }: Props) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const parent = links.find((link) => link.to === pathname)?.under;

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="owner-shell">
      <a className="skip-link" href="#content">Skip to content</a>
      <aside className="owner-side">
        <div className="owner-brand"><Brand light /></div>
        <nav aria-label={label}>
          {links.map((link, index) => (
            <NavLink key={link.to} to={link.to} end={index === 0} className={({ isActive }) => [isActive && 'active', link.under && 'nav-under', link.to === parent && 'nav-parent'].filter(Boolean).join(' ')}>
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={link.icon} /></svg>
              <span>{link.label}{link.count ? <b className="nav-count">{link.count}</b> : null}</span>
            </NavLink>
          ))}
        </nav>
      </aside>
      <div className="owner-main">
        <DemoBanner />
        <header className="owner-top">
          <div className="owner-restaurant">{title}</div>
          <div className="owner-top-actions">
            {actions}
            <Button variant="quiet" onClick={() => navigate('/sign-out', { state: { signOut: true } })}>Sign out</Button>
          </div>
        </header>
        {notice}
        <main id="content" className="owner-content" tabIndex={-1}>
          <Suspense fallback={<PageLoader />}><Outlet context={context} /></Suspense>
        </main>
      </div>
    </div>
  );
}
