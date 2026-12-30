import type { Language } from '../types';

/** The owner's Tamil text when there is some, otherwise the English. */
export function localized(language: Language, en: string, ta: string): string {
  return language === 'ta' && ta.trim() ? ta : en;
}

/** The language the text above is really in, for the lang attribute screen readers rely on. */
export function localizedLang(language: Language, ta: string): Language {
  return language === 'ta' && ta.trim() ? 'ta' : 'en';
}
