import type { TicketCategory, TicketPriority, TicketStatus } from '../types';

export const TICKET_CATEGORIES: Record<TicketCategory, string> = {
  menu: 'Menu and dishes', qr: 'QR stickers', orders: 'Orders on WhatsApp', account: 'Account and sign-in', fault: 'Something is not working', other: 'Something else',
};
export const TICKET_PRIORITIES: Record<TicketPriority, string> = { low: 'Low', normal: 'Normal', high: 'High' };
export const TICKET_STATUSES: Record<TicketStatus, string> = { open: 'Open', in_progress: 'In progress', resolved: 'Resolved', closed: 'Closed' };

export const isFinished = (status: TicketStatus) => status === 'resolved' || status === 'closed';

/** The key a <select> holds, or the fallback when the page was changed by hand. */
export const pickKey = <K extends string>(labels: Record<K, string>, value: string, fallback: K): K =>
  (Object.keys(labels) as K[]).find((key) => key === value) ?? fallback;

const URGENCY: Record<TicketPriority, number> = { high: 0, normal: 1, low: 2 };
type Queued = { status: TicketStatus; priority: TicketPriority; createdAt: string };

/** Unfinished ones first: the most urgent, then those that have waited longest. Finished ones follow, newest first. */
export function inQueueOrder<T extends Queued>(tickets: T[]): T[] {
  return [...tickets].sort((a, b) => {
    const [aDone, bDone] = [isFinished(a.status), isFinished(b.status)];
    if (aDone !== bDone) return aDone ? 1 : -1;
    if (aDone) return b.createdAt.localeCompare(a.createdAt);
    return URGENCY[a.priority] - URGENCY[b.priority] || a.createdAt.localeCompare(b.createdAt);
  });
}
