import { useCallback, useState } from 'react';
import { useBusiness } from '../auth/BusinessProvider';
import { Button } from '../components/Button';
import { TicketForm } from '../components/owner/TicketForm';
import { PageHeader } from '../components/PageHeader';
import { EmptyState, ErrorState, ListLoader } from '../components/States';
import { TicketBadges } from '../components/TicketBadges';
import { useLoad } from '../hooks/useLoad';
import { usePageTitle } from '../hooks/usePageTitle';
import { MAX_OPEN_TICKETS, TOO_MANY_TICKETS } from '../services/api';
import { useApi } from '../services/ApiProvider';
import '../styles/owner-pages.css';
import '../styles/tickets.css';
import { dateAndTime } from '../utils/dates';
import { isFinished, TICKET_CATEGORIES } from '../utils/tickets';

export default function SupportPage() {
  usePageTitle('Support');
  const api = useApi();
  const { business } = useBusiness();
  const { data: tickets, error, reload, setData } = useLoad(useCallback(() => api.support.list(business.id), [api, business.id]));
  const [writing, setWriting] = useState(false);
  const full = (tickets?.filter((ticket) => !isFinished(ticket.status)).length ?? 0) >= MAX_OPEN_TICKETS;

  return (
    <>
      <PageHeader title="Support" action={tickets && !full && <Button variant="primary" onClick={() => setWriting(true)}>Raise a ticket</Button>}>
        Ask the SeptaMenu team for help. The answer appears here, so look in again. Only you and the team can read it.
      </PageHeader>
      {full && <p className="ticket-note" role="note">{TOO_MANY_TICKETS}</p>}
      {error && <ErrorState message={error} onRetry={reload} />}
      {!tickets && !error && <ListLoader rows={3} />}
      {tickets?.length === 0 && <EmptyState title="No tickets yet">When something does not work, or you are not sure how to do it, raise a ticket.</EmptyState>}
      {tickets && tickets.length > 0 && (
        <ul className="ticket-list" aria-label="Your tickets">
          {tickets.map((ticket) => (
            <li key={ticket.id} className="card ticket">
              <TicketBadges ticket={ticket} />
              <h2>{ticket.subject}</h2>
              <p className="muted">{TICKET_CATEGORIES[ticket.category]}, sent {dateAndTime(ticket.createdAt)}</p>
              <p className="ticket-words">{ticket.message}</p>
              {ticket.adminReply
                ? <div className="ticket-reply"><h3>Reply from SeptaMenu</h3><p className="ticket-words">{ticket.adminReply}</p></div>
                : <p className="muted">{isFinished(ticket.status) ? 'Finished without a written reply.' : 'No reply yet.'}</p>}
            </li>
          ))}
        </ul>
      )}
      {writing && <TicketForm businessId={business.id} onSent={(sent) => setData((old) => [sent, ...(old ?? [])])} onClose={() => setWriting(false)} />}
    </>
  );
}
