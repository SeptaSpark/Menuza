import { NavLink } from 'react-router';

const TABS = [['/dashboard/menu', 'Dishes'], ['/dashboard/categories', 'Categories'], ['/dashboard/combos', 'Combos'], ['/dashboard/catering', 'Catering']] as const;

/** On a phone the bar at the bottom has no room for these pages. Wider screens list them in the sidebar instead. */
export function MenuTabs() {
  return (
    <nav className="menu-tabs" aria-label="Menu pages">
      {TABS.map(([to, label]) => <NavLink key={to} to={to}>{label}</NavLink>)}
    </nav>
  );
}
