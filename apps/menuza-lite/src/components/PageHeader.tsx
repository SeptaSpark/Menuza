import type { ReactNode } from 'react';

/** Title, one line of explanation and the page's main action. */
export function PageHeader({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <header className="page-header">
      <div><h1>{title}</h1>{children && <p className="muted">{children}</p>}</div>
      {action && <div className="row">{action}</div>}
    </header>
  );
}
