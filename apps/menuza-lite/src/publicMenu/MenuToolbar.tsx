import { useEffect, useRef, useState } from 'react';
import { FoodMark } from '../components/FoodMark';
import type { Language, PublicCategory } from '../types';
import { localized, localizedLang } from '../utils/localized';
import { BookIcon, CloseIcon, ListIcon, SearchIcon } from './Icons';
import { STRINGS } from './strings';
import { scrollBehavior } from './useScrollSpy';

interface Props {
  language: Language;
  onLanguage: (language: Language) => void;
  /** null when there is nothing to choose, as on a phone held sideways. */
  view: { current: 'list' | 'book'; onView: (view: 'list' | 'book') => void } | null;
  /** null when there are no dishes to browse; only the language choice is then shown. */
  browse: {
    categories: PublicCategory[];
    current: string | null;
    onCategory: (id: string) => void;
    vegOnly: boolean;
    onVegOnly: (vegOnly: boolean) => void;
    query: string;
    onQuery: (query: string) => void;
  } | null;
}

export function LanguageSwitch({ language, onLanguage }: Pick<Props, 'language' | 'onLanguage'>) {
  return (
    <div className="pm-segmented" role="group" aria-label={STRINGS[language].language}>
      <button type="button" lang="en" aria-pressed={language === 'en'} aria-label="English" onClick={() => onLanguage('en')}><span className="pm-wide">English</span><span className="pm-narrow">EN</span></button>
      <button type="button" lang="ta" aria-pressed={language === 'ta'} onClick={() => onLanguage('ta')}>தமிழ்</button>
    </div>
  );
}

export function MenuToolbar({ language, onLanguage, view, browse }: Props) {
  const t = STRINGS[language];
  const [searching, setSearching] = useState(false);
  const searchButton = useRef<HTMLButtonElement>(null);
  const openSearch = () => {
    setSearching(true);
    // Brings the results up to the bar, clear of the keyboard.
    browse?.onQuery('');
  };
  const closeSearch = () => {
    setSearching(false);
    browse?.onQuery('');
    searchButton.current?.focus();
  };
  return (
    <div className="pm-toolbar">
      <div className="pm-controls">
        <LanguageSwitch language={language} onLanguage={onLanguage} />
        {browse && (
          <>
            <button type="button" className="pm-veg" aria-pressed={browse.vegOnly} onClick={() => browse.onVegOnly(!browse.vegOnly)}>
              <span aria-hidden="true"><FoodMark type="veg" /></span><span className="pm-label">{t.vegOnly}</span>
            </button>
            {view && (
              <div className="pm-view-switch" role="group" aria-label={t.view}>
                <button type="button" aria-pressed={view.current === 'list'} onClick={() => view.onView('list')}><ListIcon /><span className="pm-label">{t.list}</span></button>
                <button type="button" aria-pressed={view.current === 'book'} onClick={() => view.onView('book')}><BookIcon /><span className="pm-label">{t.book}</span></button>
              </div>
            )}
            <button type="button" ref={searchButton} className="pm-icon" aria-label={t.search} aria-expanded={searching} onClick={() => (searching ? closeSearch() : openSearch())}>
              <SearchIcon />
            </button>
          </>
        )}
      </div>
      {browse && (searching ? (
        <form className="pm-search" role="search" onSubmit={(event) => { event.preventDefault(); if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); }}>
          <input
            type="search" autoFocus autoComplete="off" enterKeyHint="search" aria-label={t.search} placeholder={t.search}
            value={browse.query} onChange={(event) => browse.onQuery(event.target.value)}
            onKeyDown={(event) => { if (event.key === 'Escape') closeSearch(); }}
          />
          <button type="button" className="pm-icon" aria-label={t.closeSearch} onClick={closeSearch}><CloseIcon /></button>
        </form>
      ) : (
        <CategoryTabs categories={browse.categories} current={browse.current} onCategory={browse.onCategory} language={language} />
      ))}
    </div>
  );
}

function CategoryTabs({ categories, current, onCategory, language }: { categories: PublicCategory[]; current: string | null; onCategory: (id: string) => void; language: Language }) {
  const strip = useRef<HTMLElement>(null);

  // Scrolls the strip only. scrollIntoView would also move the page.
  useEffect(() => {
    const tab = strip.current?.querySelector<HTMLElement>('[aria-current]');
    if (tab) strip.current?.scrollTo({ left: tab.offsetLeft - 48, behavior: scrollBehavior() });
  }, [current, language]);

  return (
    <nav className="pm-tabs" ref={strip} aria-label={STRINGS[language].categories}>
      {categories.map((category) => (
        <button
          key={category.id} type="button" lang={localizedLang(language, category.nameTa)}
          aria-current={category.id === current ? 'true' : undefined} onClick={() => onCategory(category.id)}
        >
          {localized(language, category.nameEn, category.nameTa)}
        </button>
      ))}
    </nav>
  );
}
