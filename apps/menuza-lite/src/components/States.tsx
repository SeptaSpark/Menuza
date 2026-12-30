import type { ReactNode } from 'react';
import { Button } from './Button';

export function PageLoader({ label = 'Loading' }: { label?: string }) {
  return <div className="page-center" role="status"><span className="spinner spinner-large" aria-hidden="true" /><span className="sr-only">{label}</span></div>;
}

/** Grey shapes in place of a list while it loads. */
export function ListLoader({ rows = 4 }: { rows?: number }) {
  return (
    <div role="status" className="stack">
      <span className="sr-only">Loading</span>
      {Array.from({ length: rows }, (_, index) => <div key={index} className="skeleton" aria-hidden="true" />)}
    </div>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return <div className="empty-state"><h3>{title}</h3>{children && <p>{children}</p>}{action}</div>;
}

export function ErrorState({ message, onRetry, retryLabel = 'Try again' }: { message: string; onRetry?: () => void; retryLabel?: string }) {
  return <div className="empty-state" role="alert"><p>{message}</p>{onRetry && <Button onClick={onRetry}>{retryLabel}</Button>}</div>;
}
