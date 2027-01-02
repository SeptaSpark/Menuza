import { useState, type MouseEvent } from 'react';
import { Link } from 'react-router';
import { useBusiness } from '../auth/BusinessProvider';
import { MenuPreview } from '../components/owner/MenuPreview';
import { menuPath } from '../utils/links';
import { WorkspaceShell, type ShellLink } from './WorkspaceShell';

const LINKS: ShellLink[] = [
  { to: '/dashboard', label: 'Overview', icon: 'M4 11 12 4l8 7v9h-5v-6H9v6H4Z' },
  { to: '/dashboard/menu', label: 'Menu', icon: 'M5 4h14v16H5ZM9 9h6M9 13h6' },
  { to: '/dashboard/categories', label: 'Categories', icon: 'M4 6h16M4 12h16M4 18h10', under: '/dashboard/menu' },
  { to: '/dashboard/combos', label: 'Combos', icon: 'M4 4h11v11H4ZM9 19h11V8', under: '/dashboard/menu' },
  { to: '/dashboard/catering', label: 'Catering', icon: 'M3 12C6 5 14 4 21 6c0 8-6 13-13 12-3 0-5-3-5-6ZM3 12c6 0 12-2 18-6M9 11l1 6M14 9l1 6', under: '/dashboard/menu' },
  { to: '/dashboard/scan', label: 'Scan menu card', icon: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5M8 12h8', under: '/dashboard/menu' },
  { to: '/dashboard/qr', label: 'QR stickers', icon: 'M4 4h6v6H4ZM14 4h6v6h-6ZM4 14h6v6H4ZM14 14h2v2h-2ZM18 18h2v2h-2Z' },
  { to: '/dashboard/studio', label: 'Promo studio', icon: 'M4 5h16v14H4ZM8 9h8M8 13h5M15 13h1v2h-1Z' },
  { to: '/dashboard/analytics', label: 'Analytics', icon: 'M5 20v-7M12 20V5M19 20v-10' },
  { to: '/dashboard/templates', label: 'Templates', icon: 'M4 4h16v5H4ZM4 13h7v7H4ZM15 13h5v7h-5Z', under: '/dashboard/settings' },
  { to: '/dashboard/support', label: 'Support', icon: 'M4 5h16v11H11l-5 4v-4H4ZM8 9h8M8 12h5', under: '/dashboard/settings' },
  { to: '/dashboard/settings', label: 'Settings', icon: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4' },
];

export default function DashboardLayout() {
  const { business } = useBusiness();
  const live = business.status === 'published' && !business.suspended;
  const [previewing, setPreviewing] = useState(false);
  const path = menuPath(business.slug);
  // A phone already shows the menu at a phone's size, so there the link simply opens it.
  const openPreview = (event: MouseEvent) => {
    if (window.innerWidth < 800 || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    setPreviewing(true);
  };
  return (
    <>
      <WorkspaceShell
        label="Dashboard" links={LINKS}
        title={(
          <>
            <strong>{business.name}</strong>
            <span className={`badge ${live ? '' : 'badge-off'}`}>{business.suspended ? 'Paused' : live ? 'Published' : 'Draft'}</span>
          </>
        )}
        actions={<a className="btn btn-secondary" href={path} target="_blank" rel="noopener" onClick={openPreview}>{live ? 'View menu' : 'Preview menu'}</a>}
        notice={business.suspended && (
          <p className="paused-notice" role="note"><strong>Your menu is paused.</strong> Customers cannot see it now. You can still change it here. To have it switched on again, <Link to="/dashboard/support">ask the SeptaMenu team</Link>.</p>
        )}
      />
      {previewing && <MenuPreview path={path} onClose={() => setPreviewing(false)} />}
    </>
  );
}
