import { useCallback, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { Button } from '../components/Button';
import { useLoad } from '../hooks/useLoad';
import { SearchIcon } from '../publicMenu/Icons';
import { useNow } from '../publicMenu/useNow';
import { useApi } from '../services/ApiProvider';
import '../styles/directory.css';
import { isOpenAt } from '../utils/hours';
import { withTimeout } from '../utils/patience';
import { DirectoryCard } from './DirectoryCard';
import { DIRECTORY_STRINGS } from './strings';

const SHOWN = 6;
const t = DIRECTORY_STRINGS.en;

/** The restaurants on the home page, open ones first. Without any, or without a connection, the page simply goes on:
    /explore is where that is explained. */
export function HomeRestaurants() {
  const api = useApi();
  const now = useNow();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const { data: entries, loading } = useLoad(useCallback(() => withTimeout(api.directory.list()), [api]));
  if (!entries?.length && !loading) return null;

  const closed = (hours: Parameters<typeof isOpenAt>[0]) => Number(!isOpenAt(hours, now));
  const shown = [...(entries ?? [])].sort((a, b) => closed(a.openingHours) - closed(b.openingHours)).slice(0, SHOWN);
  const search = (event: FormEvent) => {
    event.preventDefault();
    void navigate(query.trim() ? `/explore?q=${encodeURIComponent(query.trim())}` : '/explore');
  };

  return (
    <section className="site-part home-restaurants" aria-labelledby="restaurants-title">
      <div className="part-head">
        <h2 id="restaurants-title">{t.title}</h2>
        <p>{t.intro}</p>
      </div>
      <form className="dir-tools" role="search" onSubmit={search}>
        <label className="dir-search">
          <span className="sr-only">{t.search}</span>
          <SearchIcon />
          <input className="input" type="search" enterKeyHint="search" placeholder={t.search} value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
        <Button type="submit" variant="primary">Search</Button>
      </form>
      {entries
        ? <ul className="dir-grid">{shown.map((entry) => <DirectoryCard key={entry.slug} entry={entry} language="en" t={t} now={now} heading="h3" />)}</ul>
        : <div role="status" className="dir-grid"><span className="sr-only">{t.loading}</span>{Array.from({ length: 3 }, (_, index) => <div key={index} className="skeleton dir-bone" aria-hidden="true" />)}</div>}
      {entries && entries.length > SHOWN && <Link className="home-all" to="/explore">See all {entries.length} restaurants</Link>}
    </section>
  );
}
