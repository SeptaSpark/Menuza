import { useCallback, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Brand } from '../components/Brand';
import { Button } from '../components/Button';
import { DemoBanner } from '../components/DemoBanner';
import { EmptyState } from '../components/States';
import { DirectoryCard } from '../directory/DirectoryCard';
import { DIRECTORY_STRINGS } from '../directory/strings';
import { useLoad } from '../hooks/useLoad';
import { usePageTitle } from '../hooks/usePageTitle';
import { SearchIcon } from '../publicMenu/Icons';
import { readSession, writeSession } from '../publicMenu/session';
import { STRINGS } from '../publicMenu/strings';
import { useNow } from '../publicMenu/useNow';
import { useApi } from '../services/ApiProvider';
import '../styles/directory.css';
import type { Language } from '../types';
import { filterDirectory, type DirectoryFilter } from '../utils/directory';
import { withTimeout } from '../utils/patience';

const LANGUAGE_KEY = 'menuza.explore.language';
const LANGUAGES: [Language, string][] = [['en', 'English'], ['ta', 'தமிழ்']];

function firstLanguage(): Language {
  const saved = readSession(LANGUAGE_KEY);
  if (saved === 'en' || saved === 'ta') return saved;
  return navigator.language.startsWith('ta') ? 'ta' : 'en';
}

/** Every restaurant that has published its menu and agreed to be listed. For anyone, without an account. */
export default function DirectoryPage() {
  const api = useApi();
  const now = useNow();
  const { data: entries, error, loading, reload } = useLoad(useCallback(() => withTimeout(api.directory.list()), [api]));
  const [language, setLanguage] = useState(firstLanguage);
  // Also in the address, so that Back from a menu returns to the same list.
  const [params, setParams] = useSearchParams();
  const [filter, setFilter] = useState<DirectoryFilter>(() => ({ query: params.get('q') ?? '', openNow: params.has('open'), catering: params.has('catering') }));
  const t = DIRECTORY_STRINGS[language];
  usePageTitle(t.title);

  const change = (patch: Partial<DirectoryFilter>) => {
    const next = { ...filter, ...patch };
    setFilter(next);
    setParams({ ...(next.query.trim() && { q: next.query.trim() }), ...(next.openNow && { open: '1' }), ...(next.catering && { catering: '1' }) }, { replace: true, preventScrollReset: true });
  };
  const shown = useMemo(() => filterDirectory(entries ?? [], filter, now), [entries, filter, now]);

  return (
    <div className="dir" lang={language}>
      <DemoBanner />
      <header className="dir-top">
        <div className="dir-bar">
          <Link to="/" aria-label="SeptaMenu home" lang="en"><Brand light /></Link>
          <div className="dir-languages" role="group" aria-label={t.language}>
            {LANGUAGES.map(([code, label]) => (
              <button key={code} type="button" lang={code} aria-pressed={language === code} onClick={() => { setLanguage(code); writeSession(LANGUAGE_KEY, code); }}>{label}</button>
            ))}
          </div>
        </div>
        <h1>{t.title}</h1>
        <p>{t.intro}</p>
      </header>
      <main className="dir-main">
        {entries && entries.length > 0 && (
          <div className="dir-tools" role="search">
            <label className="dir-search">
              <span className="sr-only">{t.search}</span>
              <SearchIcon />
              <input className="input" type="search" enterKeyHint="search" placeholder={t.search} value={filter.query} onChange={(event) => change({ query: event.target.value })} />
            </label>
            <div className="dir-chips" role="group" aria-label={t.filters}>
              <button type="button" aria-pressed={filter.openNow} onClick={() => change({ openNow: !filter.openNow })}>{t.openNow}</button>
              <button type="button" aria-pressed={filter.catering} onClick={() => change({ catering: !filter.catering })}>{t.catering}</button>
            </div>
          </div>
        )}
        {entries && entries.length > 0 && <p className="dir-found muted" role="status">{t.found(shown.length)}</p>}
        {loading && !entries && (
          <div role="status" className="dir-grid">
            <span className="sr-only">{t.loading}</span>
            {Array.from({ length: 3 }, (_, index) => <div key={index} className="skeleton dir-bone" aria-hidden="true" />)}
          </div>
        )}
        {error && !loading && (
          <div className="empty-state" role="alert"><h2>{t.failed}</h2><p>{STRINGS[language].loadFailedBody}</p><Button variant="primary" onClick={reload}>{STRINGS[language].retry}</Button></div>
        )}
        {entries?.length === 0 && <EmptyState title={t.emptyTitle}>{t.emptyBody}</EmptyState>}
        {entries && entries.length > 0 && !shown.length && (
          <EmptyState title={t.noMatches} action={<Button onClick={() => change({ query: '', openNow: false, catering: false })}>{t.showAll}</Button>}>{t.noMatchesBody}</EmptyState>
        )}
        {shown.length > 0 && <ul className="dir-grid">{shown.map((entry) => <DirectoryCard key={entry.slug} entry={entry} language={language} t={t} now={now} />)}</ul>}
      </main>
      <footer className="dir-foot">
        <span>{t.forOwners} <Link to="/signup">{t.createMenu}</Link></span>
        <Link to="/privacy">{STRINGS[language].privacy}</Link>
      </footer>
    </div>
  );
}
