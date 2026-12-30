import { useEffect, useMemo, useState, type CSSProperties, type RefObject } from 'react';
import { useApi } from '../services/ApiProvider';
import { lookOf } from '../templates/looks';
import type { Language, PublicBusiness } from '../types';
import { menuColours } from '../utils/colour';
import { isFramed } from '../utils/framed';
import { readSession, sessionKey, writeSession } from './session';

/**
 * The language, the activity counters and the restaurant's colours: the same on the menu and on the catering page.
 * `opened` belongs to the page around both, so that going from one to the other counts as one visit.
 */
export function useCustomer(business: PublicBusiness, tableCode: string | null, opened: RefObject<boolean>) {
  const { track } = useApi().publicMenu;
  const [language, setLanguage] = useState<Language>(() => {
    const chosen = readSession(sessionKey(business.id, 'language'));
    return chosen === 'en' || chosen === 'ta' ? chosen : business.defaultLanguage;
  });
  useEffect(() => {
    document.documentElement.lang = language;
    return () => {
      document.documentElement.lang = 'en';
    };
  }, [language]);

  // Owners looking at a draft, or at the phone preview in their dashboard, are not customers.
  const counted = business.status === 'published' && !isFramed();
  const event = { businessId: business.id, language, tableCode };
  useEffect(() => {
    if (opened.current || !counted) return;
    opened.current = true;
    void track({ type: 'menu_open', businessId: business.id, language, tableCode });
  }, [opened, counted, track, business.id, language, tableCode]);

  const switchLanguage = (next: Language) => {
    if (next === language) return;
    setLanguage(next);
    writeSession(sessionKey(business.id, 'language'), next);
    if (counted) void track({ ...event, language: next, type: 'language_select' });
  };

  const colours = useMemo(() => {
    const colour = business.brandColor ?? lookOf(business.template)?.colour;
    if (!colour) return undefined;
    const { theme, deep, wash } = menuColours(colour);
    return { '--theme': theme, '--theme-deep': deep, '--theme-wash': wash } as CSSProperties;
  }, [business.brandColor, business.template]);

  return { language, switchLanguage, counted, event, track, colours };
}
