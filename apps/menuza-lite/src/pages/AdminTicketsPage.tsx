import { useState } from 'react';
import { AdminTicketDialog } from '../components/AdminTicketDialog';
import { Button } from '../components/Button';
import { PageHeader } from '../components/PageHeader';
import { EmptyState } from '../components/States';
import { TicketBadges } from '../components/TicketBadges';
import { usePageTitle } from '../hooks/usePageTitle';
import { useAdmin } from '../layouts/AdminLayout';
import '../styles/owner-pages.css';
import '../styles/tickets.css';
import type { TicketStatus } from '../types';
import { dateAndTime } from '../utils/dates';
import { inQueueOrder, TICKET_CATEGORIES, TICKET_STATUSES } from '../utils/tickets';

export default function AdminTicketsPage() {
  usePageTitle('Tickets');
  const { overview: { tickets }, showTicket } = useAdmin();
  const [status, setStatus] = useState<TicketStatus | ''>('');
  const [openId, setOpenId] = useState<string | null>(null);
  const shown = inQueueOrder(tickets.filter((ticket) => !status || ticket.status === status));
  const open = tickets.find((ticket) => ticket.id === openId);

  return (
    <>
      <PageHeader title="Tickets">Questions from restaurant owners, the most urgent first. Of the finished ones, the latest 200 are shown.</PageHeader>
      {tickets.length > 0 && (
        <select className="input" aria-label="Show" value={status} onChange={(event) => setStatus((Object.keys(TICKET_STATUSES) as TicketStatus[]).find((key) => key === event.target.value) ?? '')}>
          <option value="">All tickets ({tickets.length})</option>
          {(Object.keys(TICKET_STATUSES) as TicketStatus[]).map((key) => <option key={key} value={key}>{TICKET_STATUSES[key]} ({tickets.filter((ticket) => ticket.status === key).length})</option>)}
        </select>
      )}
      <p className="sr-only" role="status">{status ? `${shown.length} found.` : ''}</p>
      {!tickets.length && <EmptyState title="No tickets">When an owner asks for help, it appears here.</EmptyState>}
      {tickets.length > 0 && !shown.length && <EmptyState title="Nothing found">No ticket has this status.</EmptyState>}
      {shown.length > 0 && (
        <ul className="row-list">
          {shown.map((ticket) => (
            <li key={ticket.id} className="admin-row problem-row ticket-row">
              <div className="admin-name">
                <strong>{ticket.subject}</strong>
                <TicketBadges ticket={ticket} />
                <p className="muted">{ticket.businessName}{ticket.ownerName && `, ${ticket.ownerName}`}</p>
                <p className="muted">{TICKET_CATEGORIES[ticket.category]}, sent {dateAndTime(ticket.createdAt)}{ticket.adminReply && ', replied'}</p>
              </div>
              <Button aria-label={`Open ticket: ${ticket.subject}`} onClick={() => setOpenId(ticket.id)}>Open ticket</Button>
            </li>
          ))}
        </ul>
      )}
      {open && <AdminTicketDialog key={open.id} ticket={open} onSaved={(state) => showTicket(open.id, state)} onClose={() => setOpenId(null)} />}
    </>
  );
}
