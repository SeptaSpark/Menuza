import { useCallback } from 'react';
import { useBusiness } from '../auth/BusinessProvider';
import { BarList } from '../components/analytics/BarList';
import { Button, LinkButton } from '../components/Button';
import { DemoBanner } from '../components/DemoBanner';
import { SetupChecklist, type SetupStep } from '../components/owner/SetupChecklist';
import { Figure } from '../components/Figure';
import { PageHero } from '../components/PageHero';
import { ErrorState, ListLoader } from '../components/States';
import { useLoad } from '../hooks/useLoad';
import { usePageTitle } from '../hooks/usePageTitle';
import { useApi } from '../services/ApiProvider';
import '../styles/analytics.css';
import '../styles/owner-pages.css';
import { onOwnMenu } from '../utils/catering';
import { menuPath } from '../utils/links';

const ACTIONS = [
  { to: '/dashboard/menu?add=1', label: 'Add a dish', icon: 'M12 5v14M5 12h14' },
  { to: '/dashboard/menu?show=available', label: 'Mark sold out', icon: 'M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0M6.500 6.500l11 11' },
  { to: '/dashboard/qr', label: 'QR stickers', icon: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM18 14h2M14 18v2' },
];
const PREVIEW = 'M3 12s3.500-6 9-6 9 6 9 6-3.500 6-9 6-9-6-9-6ZM9.500 12a2.500 2.500 0 1 0 5 0 2.500 2.500 0 1 0-5 0';

function ActionIcon({ path }: { path: string }) {
  return <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={path} /></svg>;
}

export default function OverviewPage() {
  usePageTitle('Overview');
  const api = useApi();
  const { business } = useBusiness();
  const menu = useLoad(useCallback(async () => {
    const [categories, every] = await Promise.all([api.menu.listCategories(business.id), api.menu.listItems(business.id)]);
    const items = onOwnMenu(business.catering, every);
    const available = items.filter((item) => item.available).length;
    const picture = new Map(every.map((item) => [item.id, api.images.url(item.imagePath)]));
    return { picture, categories: categories.length, items: items.length, available, soldOut: items.length - available, noTamil: items.filter((item) => !item.nameTa).length };
  }, [api, business.id, business.catering]));
  const activity = useLoad(useCallback(() => api.analytics.summary(business.id, null), [api, business.id]));

  const steps: SetupStep[] = menu.data ? [
    { label: 'Add a category', detail: 'Group your dishes, like Tiffin or Beverages.', to: '/dashboard/categories', done: menu.data.categories > 0 },
    { label: 'Add a dish', detail: 'A name and a price are enough to start.', to: '/dashboard/menu?add=1', done: menu.data.items > 0 },
    { label: 'Publish your menu', detail: 'Customers can see it only after you publish.', to: '/dashboard/settings', done: business.status === 'published' },
    // Printing cannot be seen from here, but a customer opening the menu can.
    { label: 'Get your QR code', detail: 'Print it for your tables. This is ticked when the first customer opens your menu.', to: '/dashboard/qr', done: (activity.data?.menuOpens ?? 0) > 0 },
  ] : [];
  // Without the activity figures the last step is unknown, so it does not bring the list back by itself.
  const toDo = steps.some((step, index) => !step.done && (index < 3 || activity.data));

  const visible = business.status !== 'published' ? 'Your menu is a draft. Only you can see it.'
    : business.suspended ? 'Customers cannot see your menu for now.' : 'Customers can see your menu.';
  const popular = activity.data?.topItems.slice(0, 4) ?? [];
  const dishes = menu.data?.items ? ` ${menu.data.available} of ${menu.data.items} dishes can be ordered.` : '';

  return (
    <>
      <PageHero title="Overview">{visible}{business.status === 'published' && !business.suspended && dishes}</PageHero>
      {menu.error && <ErrorState message={menu.error} onRetry={menu.reload} />}
      {!menu.data && !menu.error && <ListLoader rows={3} />}
      {menu.data && (
        <>
          {toDo && <SetupChecklist steps={steps} />}
          <nav className="quick-actions" aria-label="Quick actions">
            {ACTIONS.map(({ to, label, icon }, index) => <LinkButton key={to} variant={index ? 'secondary' : 'primary'} to={to}><ActionIcon path={icon} />{label}</LinkButton>)}
            <a className="btn btn-secondary" href={menuPath(business.slug)} target="_blank" rel="noopener"><ActionIcon path={PREVIEW} />Preview</a>
          </nav>
          <section className="figures-section" aria-labelledby="menu-figures">
            <h2 id="menu-figures">Your menu</h2>
            <dl className="figures">
              <Figure label="Dishes" value={menu.data.items} to="/dashboard/menu" />
              <Figure label="Available" value={menu.data.available} to="/dashboard/menu?show=available" />
              <Figure label="Sold out" value={menu.data.soldOut} attention={menu.data.soldOut > 0} to="/dashboard/menu?show=sold_out" />
              <Figure label="No Tamil name" value={menu.data.noTamil} attention={menu.data.noTamil > 0} to="/dashboard/menu?show=no_tamil" />
            </dl>
          </section>
        </>
      )}
      <section className="figures-section" aria-labelledby="activity-figures">
        <h2 id="activity-figures">Customer activity <span className="muted">since you started</span></h2>
        {Boolean(activity.data?.menuOpens) && <DemoBanner sampleActivity />}
        {activity.data ? (
          <div className="activity">
            <div>
              <dl className="figures">
                <Figure label="Menu opens" value={activity.data.menuOpens} to="/dashboard/analytics" />
                <Figure label="WhatsApp order-request taps" value={activity.data.whatsappClicks} to="/dashboard/analytics" />
              </dl>
              <p className="muted">A tap means a customer opened WhatsApp to send you a request. It is not a confirmed order.</p>
            </div>
            {popular.length > 0 && (
              <section className="popular" aria-labelledby="popular-title">
                <h3 id="popular-title">Dishes customers look at most</h3>
                <BarList unit="views" rows={popular.map((item) => ({ key: item.itemId, label: item.nameEn, value: item.views, picture: menu.data?.picture.get(item.itemId) ?? null }))} />
              </section>
            )}
          </div>
        ) : activity.error ? (
          <div className="card figures-error" role="alert"><p>{activity.error}</p><Button onClick={activity.reload}>Try again</Button></div>
        ) : <ListLoader rows={1} />}
      </section>
    </>
  );
}
