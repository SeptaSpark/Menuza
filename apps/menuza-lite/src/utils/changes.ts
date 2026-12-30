/**
 * Only the fields that differ. Saving just these keeps what was changed meanwhile in another
 * window or by quick buttons, such as a dish marked sold out while its form was open.
 */
export function changedFields<T extends object>(before: T, after: T): Partial<T> {
  const changed: Partial<T> = {};
  for (const field of Object.keys(after) as (keyof T)[]) {
    if (JSON.stringify(before[field]) !== JSON.stringify(after[field])) changed[field] = after[field];
  }
  return changed;
}
