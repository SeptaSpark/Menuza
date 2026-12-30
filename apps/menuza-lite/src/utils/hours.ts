import type { Language, OpeningHours, TimeRange } from '../types';

export const DAY_NAMES: Record<Language, string[]> = {
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  ta: ['ஞாயிறு', 'திங்கள்', 'செவ்வாய்', 'புதன்', 'வியாழன்', 'வெள்ளி', 'சனி'],
};

export function everyDay(...ranges: TimeRange[]): OpeningHours {
  return Array.from({ length: 7 }, () => ranges.map((range) => ({ ...range })));
}

const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

/** Day of week and minute of day in India, whatever the customer's phone is set to. */
function indianTime(now: Date): { day: number; minute: number } {
  const shifted = new Date(now.getTime() + 330 * 60_000);
  return { day: shifted.getUTCDay(), minute: shifted.getUTCHours() * 60 + shifted.getUTCMinutes() };
}

/** A range that closes at or before it opens runs past midnight into the next day. */
export function isOpenAt(hours: OpeningHours, now: Date): boolean {
  const { day, minute } = indianTime(now);
  const today = (hours[day] ?? []).some(({ open, close }) => {
    const from = minutes(open);
    const to = minutes(close);
    return to > from ? minute >= from && minute < to : minute >= from;
  });
  const carriedOver = (hours[(day + 6) % 7] ?? []).some(
    ({ open, close }) => minutes(close) <= minutes(open) && minute < minutes(close),
  );
  return today || carriedOver;
}

export function todayRanges(hours: OpeningHours, now: Date): TimeRange[] {
  return hours[indianTime(now).day] ?? [];
}

export function formatTime(time: string): string {
  const total = minutes(time);
  const hour = Math.floor(total / 60);
  const minute = total % 60;
  return `${hour % 12 || 12}${minute ? `:${String(minute).padStart(2, '0')}` : ''} ${hour < 12 ? 'AM' : 'PM'}`;
}

export function formatRanges(ranges: TimeRange[]): string {
  return ranges.map((range) => `${formatTime(range.open)} – ${formatTime(range.close)}`).join(', ');
}
