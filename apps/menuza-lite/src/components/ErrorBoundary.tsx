import { Component, type ErrorInfo, type ReactNode } from 'react';
import { reportProblem } from '../services/problems';
import { ErrorState } from './States';

/** Last resort for a crash, or for a page file replaced by a newer release while this tab was open. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack);
    reportProblem('crash', error);
  }
  override render() {
    if (!this.state.failed) return this.props.children;
    return <main className="page-center"><ErrorState message="This page could not be shown. Check your connection and reload." onRetry={() => window.location.reload()} retryLabel="Reload" /></main>;
  }
}
