import { useRef } from 'react';
import { errorMessage } from '../../services/api';
import { useToast } from '../Toast';

/**
 * Saves a new order in the background. Taps made while a save is running are combined into one more save,
 * so the last order always wins. If a save fails, `restore` gets the last order the server accepted.
 */
export function useSaveOrder(save: (ids: string[]) => Promise<void>, restore: (ids: string[]) => void) {
  const notify = useToast();
  const queue = useRef<{ running: boolean; accepted: string[]; next: string[] | null }>({ running: false, accepted: [], next: null });

  return async (before: string[], after: string[]) => {
    const state = queue.current;
    state.next = after;
    if (state.running) return;
    state.running = true;
    state.accepted = before;
    let saved = false;
    while (state.next) {
      const ids = state.next;
      state.next = null;
      try {
        await save(ids);
        state.accepted = ids;
        saved = true;
      } catch (cause) {
        state.next = null;
        saved = false;
        restore(state.accepted);
        notify(errorMessage(cause), 'error');
      }
    }
    state.running = false;
    if (saved) notify('New order saved.');
  };
}

/** Rows that are not listed keep their place at the end. */
export function inOrder<T extends { id: string; position: number }>(rows: T[], ids: string[]): T[] {
  const place = new Map(ids.map((id, index) => [id, index]));
  return rows
    .map((row) => ({ ...row, position: place.get(row.id) ?? row.position }))
    .sort((a, b) => a.position - b.position);
}

/** The list with one entry moved a step, or null when it is already at that end. */
export function moved(ids: string[], id: string, step: -1 | 1): string[] | null {
  const from = ids.indexOf(id);
  const other = ids[from + step];
  if (from < 0 || other === undefined) return null;
  return ids.map((current) => (current === id ? other : current === other ? id : current));
}
