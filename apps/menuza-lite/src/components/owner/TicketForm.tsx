import { useState, type FormEvent } from 'react';
import { errorMessage } from '../../services/api';
import { useApi } from '../../services/ApiProvider';
import type { Ticket, TicketInput } from '../../types';
import { pickKey, TICKET_CATEGORIES, TICKET_PRIORITIES } from '../../utils/tickets';
import { SUBJECT_MAX, validateTicket, type FieldErrors } from '../../validation';
import { Button } from '../Button';
import { ConfirmDialog, Dialog } from '../Dialog';
import { SelectField, TextArea, TextField } from '../Field';
import { useToast } from '../Toast';
import { LeaveGuard } from './LeaveGuard';
import { useFocusInvalid } from './useFocusInvalid';

const EMPTY: TicketInput = { subject: '', category: 'menu', priority: 'normal', message: '' };

export function TicketForm({ businessId, onSent, onClose }: { businessId: string; onSent: (ticket: Ticket) => void; onClose: () => void }) {
  const api = useApi();
  const notify = useToast();
  const { formRef, focusInvalid } = useFocusInvalid();
  // The same for every try, so that a lost answer does not send the ticket twice.
  const [id] = useState(() => crypto.randomUUID());
  const [draft, setDraft] = useState(EMPTY);
  const [errors, setErrors] = useState<FieldErrors<TicketInput>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const dirty = draft.subject.trim() !== '' || draft.message.trim() !== '';
  const change = (patch: Partial<TicketInput>) => setDraft((old) => ({ ...old, ...patch }));
  const close = () => {
    if (busy) return;
    if (dirty) setAsking(true);
    else onClose();
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setFormError(null);
    const checked = validateTicket(draft);
    if (!checked.ok) {
      setErrors(checked.errors);
      return focusInvalid();
    }
    setErrors({});
    setBusy(true);
    try {
      const sent = await api.support.create(businessId, checked.value, id);
      const asTyped = sent.subject === checked.value.subject && sent.message === checked.value.message;
      if (asTyped) notify('Your ticket is sent.');
      else notify('Your ticket was already sent at the first try, without your last changes.', 'error');
      onSent(sent);
      onClose();
    } catch (cause) {
      setFormError(errorMessage(cause));
      setBusy(false);
    }
  };

  return (
    <>
      <Dialog title="Raise a ticket" onClose={close}>
        <form ref={formRef} className="stack" noValidate onSubmit={(event) => void submit(event)}>
          <TextField label="Subject" hint="A few words, like “Sticker does not scan”." maxLength={SUBJECT_MAX} value={draft.subject} error={errors.subject} onChange={(event) => change({ subject: event.target.value })} />
          <div className="form-grid">
            <SelectField label="What is it about?" value={draft.category} onChange={(event) => change({ category: pickKey(TICKET_CATEGORIES, event.target.value, 'other') })}>
              {Object.entries(TICKET_CATEGORIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </SelectField>
            <SelectField label="Priority" value={draft.priority} onChange={(event) => change({ priority: pickKey(TICKET_PRIORITIES, event.target.value, 'normal') })}>
              {Object.entries(TICKET_PRIORITIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </SelectField>
          </div>
          <TextArea label="Message" rows={6} hint="What happened, and on which page or dish? Never write a password or a sign-in code here." value={draft.message} error={errors.message} onChange={(event) => change({ message: event.target.value })} />
          <div className="dialog-foot">
            {formError && <p className="form-error" role="alert">{formError}</p>}
            <Button disabled={busy} onClick={close}>Cancel</Button>
            <Button type="submit" variant="primary" busy={busy}>Send ticket</Button>
          </div>
        </form>
      </Dialog>
      <LeaveGuard when={dirty} />
      {asking && (
        <ConfirmDialog title="Close without sending?" confirmLabel="Discard ticket" onConfirm={async () => onClose()} onClose={() => setAsking(false)}>
          <p>What you typed has not been sent to SeptaMenu.</p>
        </ConfirmDialog>
      )}
    </>
  );
}
