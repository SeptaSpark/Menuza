import { useEffect } from 'react';
import { useBlocker } from 'react-router';
import { ConfirmDialog } from '../Dialog';

/** Put this in the state of a navigation that follows a finished save, so that it is not questioned. */
export const AFTER_SAVE = { afterSave: true };
const isAfterSave = (state: unknown) => typeof state === 'object' && state !== null && 'afterSave' in state;

/**
 * Asks before unsaved work is lost by a link, the Back button, a reload or closing the tab.
 * It stays on while a save is running, because that save may still fail.
 */
export function LeaveGuard({ when }: { when: boolean }) {
  const blocker = useBlocker(({ currentLocation, nextLocation, historyAction }) =>
    // The mark stays in the browser's history, so it means nothing when Back or Forward returns to that page.
    when && currentLocation.pathname !== nextLocation.pathname && (historyAction === 'POP' || !isAfterSave(nextLocation.state)));
  useEffect(() => {
    if (!when) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [when]);
  // The save finished while the question was open: nothing is left to lose.
  useEffect(() => {
    if (!when && blocker.state === 'blocked') blocker.proceed();
  }, [when, blocker]);

  if (!when || blocker.state !== 'blocked') return null;
  let leaving = false;
  return (
    <ConfirmDialog
      title="Leave without saving?" confirmLabel="Leave page"
      onConfirm={async () => { leaving = true; blocker.proceed(); }} onClose={() => { if (!leaving) blocker.reset(); }}
    >
      <p>Your changes on this page have not been saved.</p>
    </ConfirmDialog>
  );
}
