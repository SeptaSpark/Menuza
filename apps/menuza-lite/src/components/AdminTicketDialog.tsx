import { useState, type FormEvent } from 'react';
import { errorMessage, type TicketState } from '../services/api';
import { useApi } from '../services/ApiProvider';
import type { AdminTicket, TicketAnswer } from '../types';
import { changedFields } from '../utils/changes';
import { dateAndTime } from '../utils/dates';
import { telHref } from '../utils/phone';
import { pickKey, TICKET_CATEGORIES, TICKET_PRIORITIES, TICKET_STATUSES } from '../utils/tickets';
import { MESSAGE_MAX } from '../validation';
import { Button } from './Button';
import { ConfirmDialog, Dialog } from './Dialog';
import { SelectField, TextArea } from './Field';
import { LeaveGuard } from './owner/LeaveGuard';
import { useToast } from './Toast';

/** One ticket with the owner's contact details, its status and the team's reply. */
export function AdminTicketDialog({ ticket, onSaved, onClose }: { ticket: AdminTicket; onSaved: (state: TicketState) => void; onClose: () => void }) {
  const api = useApi();
  const notify = useToast();
  const [before] = useState<TicketAnswer>({ status: ticket.status, adminReply: ticket.adminReply });
  const [answer, setAnswer] = useState(before);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  // Only what was edited is sent, so that a colleague's change to the other part stays.
  const changes = changedFields(before, { ...answer, adminReply: answer.adminReply.trim() });
  const dirty = Object.keys(changes).length > 0;
  const tooLong = answer.adminReply.trim().length > MESSAGE_MAX ? `Use at most ${MESSAGE_MAX} characters. You have ${answer.adminReply.trim().length}.` : null;
  const close = () => {
    if (busy) return;
    if (dirty) setAsking(true);
    else onClose();
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || tooLong) return;
    if (!dirty) return onClose();
    setBusy(true);
    setError(null);
    try {
      onSaved(await api.admin.updateTicket(ticket.id, changes));
      notify('Ticket saved. The owner sees it on their Support page.');
      onClose();
    } catch (cause) {
      setError(errorMessage(cause));
      setBusy(false);
    }
  };

  return (
    <>
      <Dialog title={ticket.subject} onClose={close}>
        <form className="stack" noValidate onSubmit={(event) => void submit(event)}>
          <p className="muted">{TICKET_CATEGORIES[ticket.category]}, {TICKET_PRIORITIES[ticket.priority].toLowerCase()} priority, sent {dateAndTime(ticket.createdAt)}</p>
          <p className="ticket-message ticket-words">{ticket.message}</p>
          <div className="ticket-contact">
            <strong>{ticket.businessName}{ticket.ownerName && `, ${ticket.ownerName}`}</strong>
            <span><a href={`mailto:${ticket.ownerEmail}`}>{ticket.ownerEmail}</a></span>
            <span><a href={telHref(ticket.phone)}>{ticket.phone}</a></span>
          </div>
          <SelectField label="Status" value={answer.status} onChange={(event) => setAnswer({ ...answer, status: pickKey(TICKET_STATUSES, event.target.value, before.status) })}>
            {Object.entries(TICKET_STATUSES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </SelectField>
          <TextArea label="Reply to the owner" optional rows={5} hint="There is one reply for each ticket. Changing it replaces what the owner sees." value={answer.adminReply} error={tooLong} onChange={(event) => setAnswer({ ...answer, adminReply: event.target.value })} />
          <div className="dialog-foot">
            {error && <p className="form-error" role="alert">{error}</p>}
            <Button disabled={busy} onClick={close}>Cancel</Button>
            <Button type="submit" variant="primary" busy={busy}>Save</Button>
          </div>
        </form>
      </Dialog>
      <LeaveGuard when={dirty} />
      {asking && (
        <ConfirmDialog title="Close without saving?" confirmLabel="Discard changes" onConfirm={async () => onClose()} onClose={() => setAsking(false)}>
          <p>Your changes to this ticket have not been saved.</p>
        </ConfirmDialog>
      )}
    </>
  );
}
