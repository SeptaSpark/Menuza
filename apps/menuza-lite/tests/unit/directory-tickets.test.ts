import { describe, expect, it } from 'vitest';
import type { DirectoryEntry, TicketInput } from '../../src/types';
import { filterDirectory } from '../../src/utils/directory';
import { everyDay } from '../../src/utils/hours';
import { inQueueOrder } from '../../src/utils/tickets';
import { validateTicket } from '../../src/validation';

const entry = (name: string, patch: Partial<DirectoryEntry> = {}): DirectoryEntry => ({
  slug: name.toLowerCase().replaceAll(' ', '-'), name, description: '', descriptionTa: '', address: '1 Main Road, Adyar, Chennai', openingHours: everyDay({ open: '09:00', close: '22:00' }),
  logoPath: null, coverPath: null, theme: 'burgundy', brandColor: null, catering: 'off', ...patch,
});
const ALL = [
  entry('Coffee House', { address: '4 North Mada Street, Mylapore, Chennai' }),
  entry('Night Biryani', { openingHours: everyDay({ open: '19:00', close: '02:00' }), catering: 'also' }),
  entry('Feast Makers', { openingHours: everyDay(), catering: 'only' }),
];
const NONE = { query: '', openNow: false, catering: false };
const names = (patch: Partial<typeof NONE>, at: string) => filterDirectory(ALL, { ...NONE, ...patch }, new Date(at)).map(({ name }) => name);
const NOON = '2026-12-31T12:00:00+05:30';

describe('directory filters', () => {
  it('find words of the name and the address in any order', () => {
    expect(names({ query: '  MYLAPORE coffee' }, NOON)).toEqual(['Coffee House']);
    expect(names({ query: 'adyar,' }, NOON)).toEqual(['Night Biryani', 'Feast Makers']);
    expect(names({ query: 'coffee adyar' }, NOON)).toEqual([]);
    expect(names({}, NOON)).toHaveLength(3);
  });
  it('take open now from the clock in India, also past midnight, and never from missing hours', () => {
    expect(names({ openNow: true }, NOON)).toEqual(['Coffee House']);
    expect(names({ openNow: true }, '2026-12-31T20:00:00Z')).toEqual(['Night Biryani']); // 1:30 in Chennai
    expect(names({ openNow: true }, '2026-12-31T20:30:00Z')).toEqual([]); // 2:00
  });
  it('add up', () => {
    expect(names({ catering: true }, NOON)).toEqual(['Night Biryani', 'Feast Makers']);
    expect(names({ catering: true, openNow: true, query: 'biryani' }, '2026-12-31T20:00:00+05:30')).toEqual(['Night Biryani']);
  });
});

describe('tickets', () => {
  const draft: TicketInput = { subject: ' Sticker ', category: 'qr', priority: 'normal', message: ' It opens nothing. ' };
  it('are trimmed and checked against the limits of the database', () => {
    expect(validateTicket(draft)).toEqual({ ok: true, value: { ...draft, subject: 'Sticker', message: 'It opens nothing.' } });
    expect(validateTicket({ ...draft, subject: ' a ', message: 'Help' })).toMatchObject({ ok: false, errors: { subject: expect.any(String), message: expect.any(String) } });
    expect(validateTicket({ ...draft, subject: 'x'.repeat(121), message: 'x'.repeat(2001) })).toMatchObject({ ok: false, errors: { subject: expect.stringMatching(/120/), message: expect.stringMatching(/2001/) } });
  });
  it('queue by urgency, then by waiting time, with finished ones last', () => {
    const ticket = (id: string, status: 'open' | 'in_progress' | 'resolved' | 'closed', priority: 'low' | 'normal' | 'high', day: number) => ({ id, status, priority, createdAt: `2026-12-0${day}` });
    const queue = [ticket('done-old', 'closed', 'high', 1), ticket('low', 'open', 'low', 1), ticket('new', 'open', 'normal', 5), ticket('old', 'in_progress', 'normal', 2), ticket('done-new', 'resolved', 'low', 6), ticket('urgent', 'open', 'high', 7)];
    expect(inQueueOrder(queue).map(({ id }) => id)).toEqual(['urgent', 'old', 'new', 'low', 'done-new', 'done-old']);
  });
});
