import { useCallback, useEffect, useState } from 'react';
import { NOTE_MAX } from '../utils/whatsapp';
import { readSession, sessionKey, writeSession } from './session';

export const QUANTITY_MAX = 50;

/** Dish id to quantity. Prices are never kept here: they always come from the freshly loaded menu. */
export type Quantities = Readonly<Record<string, number>>;
interface Cart { quantities: Quantities; note: string }

const EMPTY: Cart = { quantities: {}, note: '' };

/** Saved data may be corrupt or edited, so every value is checked. */
function readCart(businessId: string): Cart {
  try {
    const saved: unknown = JSON.parse(readSession(sessionKey(businessId, 'cart')) ?? 'null');
    if (typeof saved !== 'object' || saved === null) return EMPTY;
    const quantities: Record<string, number> = {};
    if ('quantities' in saved && typeof saved.quantities === 'object' && saved.quantities !== null) {
      for (const [id, quantity] of Object.entries(saved.quantities as Record<string, unknown>)) {
        if (typeof quantity === 'number' && Number.isInteger(quantity) && quantity > 0) quantities[id] = Math.min(quantity, QUANTITY_MAX);
      }
    }
    const note = 'note' in saved && typeof saved.note === 'string' ? saved.note.slice(0, NOTE_MAX) : '';
    return { quantities, note };
  } catch {
    return EMPTY;
  }
}

/** The callbacks never change, so a tap re-renders only the dish it touched. */
export function useCart(businessId: string) {
  const [cart, setCart] = useState(() => readCart(businessId));

  useEffect(() => writeSession(sessionKey(businessId, 'cart'), JSON.stringify(cart)), [businessId, cart]);

  const change = useCallback((id: string, by: number) => {
    setCart((current) => {
      const { [id]: quantity = 0, ...others } = current.quantities;
      const next = Math.min(QUANTITY_MAX, quantity + by);
      // Keeps the dish in its place in the list unless it is new or gone.
      return { ...current, quantities: next > 0 ? { ...current.quantities, [id]: next } : others };
    });
  }, []);
  const remove = useCallback((ids: string[]) => {
    setCart((current) => ({
      ...current,
      quantities: Object.fromEntries(Object.entries(current.quantities).filter(([id]) => !ids.includes(id))),
    }));
  }, []);
  const setNote = useCallback((note: string) => setCart((current) => ({ ...current, note: note.slice(0, NOTE_MAX) })), []);
  const clear = useCallback(() => setCart(EMPTY), []);

  return { ...cart, change, remove, setNote, clear };
}
