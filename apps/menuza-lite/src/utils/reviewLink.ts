/**
 * Google's own review and map addresses. The database applies the same rule. Left out on purpose:
 * share.google and maps.google.com/url, which can forward to any site, and "/..", which leads out of the allowed part.
 */
const GOOGLE = /^https:\/\/(?!.*\/(\.|%2[eE]))(g\.page\/|maps\.app\.goo\.gl\/|goo\.gl\/maps\/|maps\.google\.com\/(\?|maps[/?]|place\/)|search\.google\.com\/local\/|www\.google\.(com|co\.in)\/(maps|search)[/?])[^\s<>"\\]+$/;
const MAX = 300;

/** '' for no link, the address to save, or null when it is not a Google review link. */
export function normalizeReviewLink(text: string): string | null {
  const clean = text.trim();
  if (!clean) return '';
  const link = `https://${clean.replace(/^https?:\/\//i, '')}`;
  return GOOGLE.test(link) && link.length <= MAX ? link : null;
}
