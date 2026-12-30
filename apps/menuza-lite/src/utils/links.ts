/** Table identifiers are short and plain because they are printed, typed and put in URLs. */
export function normalizeTableCode(raw: string | null | undefined): string | null {
  const code = raw?.trim().toUpperCase() ?? '';
  return /^[A-Z0-9]([A-Z0-9-]{0,10}[A-Z0-9])?$/.test(code) ? code : null;
}

export function menuPath(slug: string, tableCode?: string | null): string {
  const path = `/m/${encodeURIComponent(slug)}`;
  return tableCode ? `${path}?table=${encodeURIComponent(tableCode)}` : path;
}

/** Where customers choose dishes for a function. */
export function cateringPath(slug: string, tableCode?: string | null): string {
  return menuPath(slug, tableCode).replace(/(?=\?|$)/, '/catering');
}

export function menuUrl(origin: string, slug: string, tableCode?: string | null): string {
  return origin.replace(/\/+$/, '') + menuPath(slug, tableCode);
}

/** T2 before T10. */
export const byTableCode = (a: string, b: string) => a.localeCompare(b, 'en', { numeric: true });
