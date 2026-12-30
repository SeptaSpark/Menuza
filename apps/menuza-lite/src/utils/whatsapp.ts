import { normalizeWhatsApp } from './phone';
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

/** Written in English, using the names the restaurant manages its menu by. */
export function buildOrderMessage({ restaurantName, tableCode, lines, note }: OrderRequest): string {
  const cleanNote = note.replace(/\s+/g, ' ').trim().slice(0, NOTE_MAX)
    // Half an emoji, left by a length limit, cannot be put in a link.
    .replace(/\p{Surrogate}/gu, '');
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
