import type { Ticket } from '../types';
import { isFinished, TICKET_STATUSES } from '../utils/tickets';

/** How far a ticket is, and whether it is urgent. */
export function TicketBadges({ ticket: { status, priority } }: { ticket: Pick<Ticket, 'status' | 'priority'> }) {
  return (
    <p className="ticket-badges">
      <span className={`badge ${isFinished(status) ? '' : 'badge-off'}`}><span className="sr-only">Status: </span>{TICKET_STATUSES[status]}</span>
      {priority === 'high' && <span className="badge badge-high">High priority</span>}
      {priority === 'low' && <span className="badge badge-low">Low priority</span>}
    </p>
  );
}
