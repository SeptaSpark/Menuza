import { isFramed } from '../utils/framed';

/** Session storage that behaves as if empty when the browser blocks it, and in the owner's preview, which would share it with the dashboard. */
export function readSession(key: string): string | null {
  if (isFramed()) return null;
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeSession(key: string, value: string): void {
  if (isFramed()) return;
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    // The page keeps working from memory; the choice just does not survive a reload.
  }
}

/** By the restaurant's id, because its web address may change while a customer is choosing. */
export const sessionKey = (businessId: string, name: 'language' | 'cart' | 'prices' | 'view' | 'catering') => `menuza.menu.${businessId}.${name}`;
