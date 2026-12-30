import { normalizeWhatsApp } from './phone';
import type { Quotation } from './catering';
import { formatInr, lineTotal, sumTotals } from './money';

export const NOTE_MAX = 300;

export interface OrderLine { name: string; quantity: number; price: number }
export interface OrderRequest {
  restaurantName: string;
  tableCode: string | null;
  lines: OrderLine[];
  note: string;
}

export function orderSubtotal(lines: OrderLine[]): number {
  return sumTotals(lines.map((line) => lineTotal(line.price, line.quantity)));
}

const tidyNote = (note: string) => note.replace(/\s+/g, ' ').trim().slice(0, NOTE_MAX)
  // Half an emoji, left by a length limit, cannot be put in a link.
  .replace(/\p{Surrogate}/gu, '');

export interface CateringRequest {
  restaurantName: string;
  members: number;
  /** In words, or null while the customer has not decided. */
  occasion: string | null;
  date: string | null;
  meal: string | null;
  quotation: Quotation;
  note: string;
}

/** An enquiry about a function, in English like the order below. It never says that anything is booked. */
export function buildCateringMessage({ restaurantName, members, occasion, date, meal, quotation, note }: CateringRequest): string {
  const cleanNote = tidyNote(note);
  const people = members.toLocaleString('en-IN');
  return [
    `Hello ${restaurantName},`,
    'I would like to ask about catering. This is an enquiry, not a confirmed order.',
    [`Number of members: ${people}`, `Occasion: ${occasion ?? 'Not decided'}`, `Date: ${date ?? 'Not decided'}`, `Meal: ${meal ?? 'Not decided'}`].join('\n'),
    quotation.lines.map((line, i) => `${i + 1}. ${line.name}: ${formatInr(line.perGuest)} x ${people} = ${formatInr(line.amount)}${line.includes?.length ? `\n   Package with: ${line.includes.join(', ')}` : ''}`).join('\n'),
    `Price per person: ${formatInr(quotation.perGuest)}\nApproximate total: ${formatInr(quotation.total)}`,
    ...(cleanNote ? [`Note: ${cleanNote}`] : []),
    'Please confirm the final price, the date and what is available.',
  ].join('\n\n');
}

/** Written in English, using the names the restaurant manages its menu by. */
export function buildOrderMessage({ restaurantName, tableCode, lines, note }: OrderRequest): string {
  const cleanNote = tidyNote(note);
  const parts = [
    `Hello ${restaurantName},`,
    'I would like to place an order request.',
    ...(tableCode ? [`Table: ${tableCode}`] : []),
    lines
      .map((line, i) => `${i + 1}. ${line.name} x ${line.quantity} — ${formatInr(lineTotal(line.price, line.quantity))}`)
      .join('\n'),
    `Subtotal: ${formatInr(orderSubtotal(lines))}`,
    ...(cleanNote ? [`Note: ${cleanNote}`] : []),
    'Please confirm availability and the final amount.',
  ];
  return parts.join('\n\n');
}

/** null when the saved number cannot work, so the page can offer a phone call instead of a dead link. */
export function whatsAppUrl(number: string, message: string): string | null {
  const digits = normalizeWhatsApp(`+${number.replace(/\D/g, '')}`);
  return digits ? `https://wa.me/${digits}?text=${encodeURIComponent(message)}` : null;
}
