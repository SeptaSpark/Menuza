import { lazy, Suspense, useRef } from 'react';
import { useMatch, useParams, useSearchParams } from 'react-router';
import { Button, LinkButton } from '../components/Button';
import { DemoBanner } from '../components/DemoBanner';
import { Kolam } from '../components/Kolam';
import { usePageTitle } from '../hooks/usePageTitle';
import '../styles/public-menu.css';
import { menuPath, normalizeTableCode } from '../utils/links';
import { cateringStrings } from './cateringStrings';
import { MenuView } from './MenuView';
import { STRINGS } from './strings';
import { usePublicMenu } from './usePublicMenu';

// Most customers only want the menu, so this is fetched when it is asked for.
const CateringView = lazy(() => import('./CateringView'));

export default function PublicMenuPage() {
  const slug = useParams().slug ?? '';
  const tableCode = normalizeTableCode(useSearchParams()[0].get('table'));
  // A different restaurant starts from nothing: no cart, language or dish may carry over.
  return <MenuLoader key={slug} slug={slug} tableCode={tableCode} />;
}

function MenuLoader({ slug, tableCode }: { slug: string; tableCode: string | null }) {
  const { data: menu, error, loading, reload, setData, fetchMenu } = usePublicMenu(slug);
  const wantsCatering = useMatch('/m/:slug/catering') !== null;
  const opened = useRef(false);
  if (menu) {
    const { catering } = menu.business;
    const props = { menu, tableCode, opened, fetchMenu, onMenu: setData };
    if (catering === 'only' || (wantsCatering && catering === 'also')) return <Suspense fallback={<MenuSkeleton />}><CateringView {...props} /></Suspense>;
    return wantsCatering ? <NoCatering path={menuPath(menu.business.slug, tableCode)} /> : <MenuView {...props} />;
  }
  if (loading) return <MenuSkeleton />;
  return error ? <Message title="loadFailedTitle" body="loadFailedBody" onRetry={reload} /> : <Message title="unavailableTitle" body="unavailableBody" />;
}

function MenuSkeleton() {
  return (
    <div className="pm pm-loading" role="status">
      <span className="sr-only">{STRINGS.en.loading}. <span lang="ta">{STRINGS.ta.loading}</span></span>
      <div className="pm-header" />
      <div className="pm-content" aria-hidden="true">
        {Array.from({ length: 5 }, (_, index) => <div key={index} className="pm-bones"><i /><i /><i /></div>)}
      </div>
    </div>
  );
}

/** A link to the catering page outlived the catering. */
function NoCatering({ path }: { path: string }) {
  const { en, ta } = cateringStrings;
  usePageTitle(en.offTitle);
  return (
    <><DemoBanner />
    <main className="pm pm-message">
      <div className="pm-message-art"><Kolam /></div>
      <h1>{en.offTitle}</h1>
      <h2 lang="ta">{ta.offTitle}</h2>
      <LinkButton variant="primary" to={path}>{en.seeMenu} · <span lang="ta">{ta.seeMenu}</span></LinkButton>
    </main></>
  );
}

type MessageKey = 'loadFailedTitle' | 'loadFailedBody' | 'unavailableTitle' | 'unavailableBody';

/** The customer's language is not known yet, so both are shown. */
function Message({ title, body, onRetry }: { title: MessageKey; body: MessageKey; onRetry?: () => void }) {
  const { en, ta } = STRINGS;
  usePageTitle(en[title]);
  return (
    <><DemoBanner />
    <main className="pm pm-message">
      <div className="pm-message-art"><Kolam /></div>
      <h1>{en[title]}</h1>
      <p>{en[body]}</p>
      <div lang="ta">
        <h2>{ta[title]}</h2>
        <p>{ta[body]}</p>
      </div>
      {onRetry && <Button variant="primary" onClick={onRetry}>{en.retry} · <span lang="ta">{ta.retry}</span></Button>}
    </main></>
  );
}
