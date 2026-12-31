import type { DirectoryEntry } from '../types';
import { isOpenAt } from './hours';

export interface DirectoryFilter { query: string; openNow: boolean; catering: boolean }

/** Every typed word must be in the name or the address, in any order: "coffee mylapore" finds a coffee house there. */
export function filterDirectory(entries: DirectoryEntry[], { query, openNow, catering }: DirectoryFilter, now: Date): DirectoryEntry[] {
  const words = query.toLowerCase().split(/[\s,]+/).filter(Boolean);
  return entries.filter((entry) => {
    const text = `${entry.name} ${entry.address}`.toLowerCase();
    return words.every((word) => text.includes(word))
      && (!openNow || isOpenAt(entry.openingHours, now))
      && (!catering || entry.catering !== 'off');
  });
}
