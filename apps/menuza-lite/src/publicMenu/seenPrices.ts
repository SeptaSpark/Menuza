import type { PublicMenu } from '../types';
import type { CartChange, Seen } from './menuModel';
import { readSession, sessionKey, writeSession } from './session';
import type { Quantities } from './useCart';

const toSeen = (value: unknown): Partial<Seen> => {
  if (typeof value !== 'object' || value === null) return {};
  const { price, itemIds } = value as Record<string, unknown>;
  return {
    ...(typeof price === 'number' && Number.isFinite(price) && price >= 0 && { price }),
    ...(Array.isArray(itemIds) && { itemIds: itemIds.filter((id) => typeof id === 'string') }),
  };
};

/** The menu with the prices and combo dishes this customer last saw for their order, to compare after a reload. */
export function asLastSeen(menu: PublicMenu): PublicMenu {
  let seen: Partial<Record<string, unknown>> = {};
  try {
    const saved: unknown = JSON.parse(readSession(sessionKey(menu.business.id, 'prices')) ?? 'null');
    if (typeof saved === 'object' && saved !== null) seen = { ...saved };
  } catch {
    // Damaged data: nothing to compare with.
  }
  return {
    ...menu,
    items: menu.items.map((row) => ({ ...row, price: toSeen(seen[row.id]).price ?? row.price })),
    combos: menu.combos.map((row) => ({ ...row, ...toSeen(seen[row.id]) })),
  };
}

/** A change the customer has not accepted yet still counts as unseen. Never used to work out a total. */
export function saveSeenPrices(menu: PublicMenu, quantities: Quantities, pending: CartChange[]): void {
  const waiting = new Map(pending.flatMap((change) => (change.kind === 'changed' ? [[change.id, change.from] as const] : [])));
  const rows: (Seen & { id: string })[] = [...menu.items, ...menu.combos];
  const seen = rows.filter(({ id }) => quantities[id]).map(({ id, price, itemIds }) => [id, waiting.get(id) ?? { price, itemIds }]);
  writeSession(sessionKey(menu.business.id, 'prices'), JSON.stringify(Object.fromEntries(seen)));
}
