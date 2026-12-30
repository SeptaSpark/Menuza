import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { errorMessage } from '../services/api';
import { Button } from './Button';
import { focusPageTitle } from './focus';

interface DialogProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** "sheet" slides from the bottom on phones. */
  variant?: 'dialog' | 'sheet';
  closeLabel?: string;
  className?: string;
}

/** Mount it to open it. The browser handles focus, Escape and blocking the page behind. */
export function Dialog({ title: heading, onClose, children, variant = 'dialog', closeLabel = 'Close', className = '' }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    const returnTo = document.activeElement;
    dialog?.showModal();
    // The browser picks the close button, whose focus ring then looks like a warning. The title says where you are.
    if (document.activeElement?.hasAttribute('data-close')) title.current?.focus();
    return () => {
      dialog?.close();
      if (returnTo instanceof HTMLElement && returnTo.isConnected && returnTo !== document.body) returnTo.focus();
      // Only when the focus is really lost: another dialog may be open, or have just given it back.
      else if (document.activeElement === document.body && !document.querySelector('dialog[open]')) focusPageTitle();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      className={`dialog dialog-${variant} ${className}`.trim()}
      aria-labelledby={titleId}
      onCancel={(event) => {
        // A file picker inside the dialog also sends "cancel" when dismissed.
        if (event.target !== event.currentTarget || !event.cancelable) return;
        event.preventDefault();
        onClose();
      }}
      onClose={(event) => {
        // After repeated Escape or Back presses the browser closes a dialog without letting us refuse.
        // Show it again first, so that a form asking "discard changes?" is still there.
        if (event.target !== event.currentTarget || event.currentTarget.open) return;
        event.currentTarget.showModal();
        onClose();
      }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="dialog-body">
        <header className="dialog-head">
          <h2 id={titleId} ref={title} tabIndex={-1}>{heading}</h2>
          <button type="button" data-close className="icon-btn" onClick={onClose} aria-label={closeLabel}>✕</button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

/** For actions that cannot be undone. Stays open and shows the reason if the action fails. */
export function ConfirmDialog({ title, children, confirmLabel, onConfirm, onClose }: { title: string; children: ReactNode; confirmLabel: string; onConfirm: () => Promise<void>; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
      onClose();
    } catch (cause) {
      setError(errorMessage(cause));
      setBusy(false);
    }
  };
  return (
    <Dialog title={title} onClose={onClose}>
      <div className="stack">
        {children}
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="dialog-actions">
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="danger" busy={busy} onClick={() => void confirm()}>{confirmLabel}</Button>
        </div>
      </div>
    </Dialog>
  );
}
