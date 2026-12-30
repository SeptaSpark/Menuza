/**
 * Turns what an owner types into the digits wa.me needs, or null if it cannot be a real number.
 * Ten digits, or eleven with a leading 0, are taken as Indian.
 */
export function normalizeWhatsApp(input: string): string | null {
  const text = input.trim();
  if (!/^\+?[\d\s().-]+$/.test(text)) return null;
  let digits = text.replace(/\D/g, '');
  if (text.startsWith('+')) {
    // Already international.
  } else if (digits.startsWith('00')) digits = digits.slice(2);
  else if (digits.length === 10 && !digits.startsWith('0')) digits = `91${digits}`;
  else if (digits.length === 11 && digits.startsWith('0')) digits = `91${digits.slice(1)}`;
  else if (!(digits.length === 12 && digits.startsWith('91'))) return null;

  if (!/^[1-9]\d{7,14}$/.test(digits)) return null;
  if (digits.startsWith('91') && digits.length !== 12) return null;
  return digits;
}

export function formatWhatsApp(digits: string): string {
  return /^91\d{10}$/.test(digits) ? `+91 ${digits.slice(2, 7)} ${digits.slice(7)}` : `+${digits}`;
}

export function isPhone(input: string): boolean {
  return /^\+?[0-9][0-9 ()-]{5,19}$/.test(input);
}

export function telHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, '')}`;
}
