import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { errorMessage } from '../../services/api';
import { formatInr } from '../../utils/money';
import { parsePrice } from '../../validation';
import { Button } from '../Button';

interface Props { dish: string; price: number; onSave: (price: number) => Promise<void> }

/** The price as a button; tapping it turns it into a small form. */
export function PriceEditor({ dish, price, onSave }: Props) {
  const errorId = useId();
  const button = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const wasEditing = useRef(false);
  const [text, setText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const editing = text !== null;

  useEffect(() => {
    if (editing) {
      input.current?.focus();
      input.current?.select();
    } else if (wasEditing.current) button.current?.focus();
    wasEditing.current = editing;
  }, [editing]);

  const close = () => {
    setText(null);
    setError(null);
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || text === null) return;
    const next = parsePrice(text);
    if (next === null) {
      setError('Enter a price like 120 or 120.50.');
      input.current?.focus();
      return;
    }
    if (next === price) return close();
    setBusy(true);
    try {
      await onSave(next);
      close();
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  };

  if (!editing) {
    return <button ref={button} type="button" className="price-button" aria-label={`Change price of ${dish}, now ${formatInr(price)}`} onClick={() => setText(String(price))}>{formatInr(price)}</button>;
  }
  return (
    <form className="price-form" noValidate onSubmit={(event) => void submit(event)}>
      <div className={`input-prefixed ${error ? 'price-invalid' : ''}`}>
        <span aria-hidden="true">₹</span>
        <input
          ref={input} inputMode="decimal" autoComplete="off" value={text} readOnly={busy}
          aria-label={`New price of ${dish} in rupees`} aria-invalid={error ? true : undefined} aria-describedby={error ? errorId : undefined}
          onChange={(event) => { setText(event.target.value); setError(null); }}
          onKeyDown={(event) => { if (event.key === 'Escape' && !busy) close(); }}
        />
      </div>
      <Button type="submit" variant="primary" busy={busy}>Save</Button>
      <Button variant="quiet" disabled={busy} onClick={close}>Cancel</Button>
      {error && <p className="field-error" id={errorId} role="alert">{error}</p>}
    </form>
  );
}
