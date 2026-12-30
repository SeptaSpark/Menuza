import { useCallback, useState, type FormEvent } from 'react';
import { useBusiness } from '../auth/BusinessProvider';
import { Button, ExternalButton, LinkButton } from '../components/Button';
import { ConfirmDialog } from '../components/Dialog';
import { TextField } from '../components/Field';
import { FoodMark } from '../components/FoodMark';
import { ItemForm } from '../components/owner/ItemForm';
import { LeaveGuard } from '../components/owner/LeaveGuard';
import { MenuTabs } from '../components/owner/MenuTabs';
import { PackagesCard } from '../components/owner/PackagesCard';
import { PageHero } from '../components/PageHero';
import { EmptyState, ErrorState, ListLoader } from '../components/States';
import { useToast } from '../components/Toast';
import { publicOrigin } from '../config';
import { useLoad } from '../hooks/useLoad';
import { usePageTitle } from '../hooks/usePageTitle';
import { errorMessage } from '../services/api';
import { useApi } from '../services/ApiProvider';
import '../styles/owner-pages.css';
import type { Business, CateringMode, Category, MenuItem } from '../types';
import { MEMBERS_MAX, NOTICE_MAX } from '../utils/catering';
import { cateringPath, menuPath } from '../utils/links';
import { formatInr } from '../utils/money';
import { parsePrice } from '../validation';

const MODES: { mode: CateringMode; label: string; detail: string; icon: string }[] = [
  { mode: 'off', label: 'No catering', detail: 'Your menu stays exactly as it is.', icon: 'M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0M6.5 6.5l11 11' },
  { mode: 'also', label: 'Catering beside our normal menu', detail: 'Two separate menus, each with its own dishes and rates. Your restaurant menu gets a Catering button.', icon: 'M5 4v7a3 3 0 0 0 6 0V4M8 4v16M17 20v-7c-3-1-3-8 0-9v16' },
  { mode: 'only', label: 'We only do catering', detail: 'Your link and QR code open the catering menu. The prices on your Menu page are then per person.', icon: 'M3 13C6 6 14 4 21 6c0 8-6 13-13 12-3 0-5-2-5-5ZM3 13c6 0 12-2 18-7' },
];

export default function CateringPage() {
  usePageTitle('Catering');
  const api = useApi();
  const { business } = useBusiness();
  const { data, error, reload, setData } = useLoad(useCallback(async () => {
    const [categories, items, packages] = await Promise.all([api.menu.listCategories(business.id), api.menu.listItems(business.id), api.menu.listPackages(business.id)]);
    return { categories, items, packages };
  }, [api, business.id]));
  const { catering } = business;
  const visible = data?.categories.filter((category) => category.enabled) ?? [];
  const offered = data?.items.filter((item) => visible.some(({ id }) => id === item.categoryId) && (catering === 'only' ? item.available : item.guestPrice !== null)).length ?? 0;

  return (
    <>
      <MenuTabs />
      <PageHero title="Catering">
        For weddings and other functions. Customers enter the number of members, choose dishes onto a banana leaf, and get an approximate quotation to send you on WhatsApp.
      </PageHero>
      <div className="stack catering-page">
        <ModeCard />
        {catering !== 'off' && (
          <>
            <LimitsCard key={`${business.cateringMinGuests} ${business.cateringNoticeDays}`} />
            {!data && (error ? <ErrorState message={error} onRetry={reload} /> : <ListLoader />)}
            {data && <ShareCard business={business} offered={offered} />}
            {data && (catering === 'also' ? !data.categories.length : !data.items.length) && (
              <EmptyState title="Add your dishes first" action={<><LinkButton variant="primary" to="/dashboard/menu?add=1">Add a dish</LinkButton> <LinkButton to="/dashboard/scan">Scan a menu card</LinkButton></>}>
                Customers choose from the dishes on your menu.
              </EmptyState>
            )}
            {data && data.items.length > 0 && catering === 'only' && (
              <section className="card">
                <h2>Your dishes</h2>
                <p>Customers can choose from {offered === 1 ? '1 dish' : `${offered} dishes`}: everything on your Menu page that is switched on. The price there is for one person.</p>
                <p><LinkButton to="/dashboard/menu">Go to your dishes</LinkButton></p>
              </section>
            )}
            {data && data.categories.length > 0 && catering === 'also' && (
              <CateringMenuCard categories={data.categories} items={data.items} setItems={(update) => setData((old) => old && { ...old, items: update(old.items) })} />
            )}
            {data && data.items.length > 0 && (
              <PackagesCard
                businessId={business.id} mode={catering} categories={data.categories} items={data.items} packages={data.packages}
                setPackages={(update) => setData((old) => old && { ...old, packages: update(old.packages) })}
              />
            )}
          </>
        )}
      </div>
    </>
  );
}

function ModeCard() {
  const api = useApi();
  const notify = useToast();
  const { business, setBusiness } = useBusiness();
  const [asking, setAsking] = useState<CateringMode | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async (catering: CateringMode) => {
    setBusiness(await api.business.update(business.id, { catering }));
    notify(catering === 'off' ? 'Catering is switched off.' : catering === 'also' ? 'Catering is switched on, beside your menu.' : 'Your link now opens the catering menu.');
  };
  const pick = async (next: CateringMode) => {
    if (busy || next === business.catering) return;
    // Both ways change what every price on the Menu page means.
    if (next === 'only' || business.catering === 'only') return setAsking(next);
    setBusy(true);
    try {
      await save(next);
    } catch (cause) {
      notify(errorMessage(cause), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card">
      <fieldset className="plain-fieldset">
        <legend><h2>Do you cater for functions?</h2></legend>
        <div className="catering-modes">
          {MODES.map(({ mode, label, detail, icon }) => (
            <label key={mode} className="catering-mode">
              <input type="radio" name="catering" aria-label={label} aria-describedby={`mode-${mode}`} checked={business.catering === mode} onChange={() => void pick(mode)} />
              <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icon} /></svg>
              <span><strong>{label}</strong><span id={`mode-${mode}`} className="muted">{detail}</span></span>
            </label>
          ))}
        </div>
      </fieldset>
      {asking && (
        <ConfirmDialog
          title={asking === 'only' ? 'Show only the catering menu?' : 'Stop using only the catering menu?'} confirmLabel={asking === 'only' ? 'Only catering' : 'Change'}
          onConfirm={() => save(asking)} onClose={() => setAsking(null)}
        >
          {asking === 'only'
            ? <p>Customers will no longer see your normal menu, and cannot order single plates. The prices on your Menu page will be shown as prices per person, so check them first.</p>
            : <p>Your link will open a normal menu, and the prices on your Menu page will be shown as prices for one plate. Check them before customers do.</p>}
        </ConfirmDialog>
      )}
    </section>
  );
}

const whole = (text: string, min: number, max: number): number | null => {
  const clean = text.trim();
  const value = Number(clean);
  return /^\d{1,5}$/.test(clean) && value >= min && value <= max ? value : null;
};

function LimitsCard() {
  const api = useApi();
  const notify = useToast();
  const { business, setBusiness } = useBusiness();
  const [least, setLeast] = useState(String(business.cateringMinGuests));
  const [notice, setNotice] = useState(String(business.cateringNoticeDays));
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const cateringMinGuests = whole(least, 1, MEMBERS_MAX);
  const cateringNoticeDays = whole(notice, 0, NOTICE_MAX);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setTried(true);
    if (busy || cateringMinGuests === null || cateringNoticeDays === null) return;
    setBusy(true);
    try {
      setBusiness(await api.business.update(business.id, { cateringMinGuests, cateringNoticeDays }));
      notify('Saved.');
    } catch (cause) {
      notify(errorMessage(cause), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card">
      <h2>What you accept</h2>
      <form className="stack" noValidate onSubmit={(event) => void submit(event)}>
        <div className="form-grid">
          <TextField
            label="Smallest number of members" inputMode="numeric" autoComplete="off" value={least} hint="Customers cannot ask for fewer."
            error={tried && cateringMinGuests === null ? `Enter a number from 1 to ${MEMBERS_MAX.toLocaleString('en-IN')}.` : null} onChange={(event) => setLeast(event.target.value)}
          />
          <TextField
            label="Days of notice" inputMode="numeric" autoComplete="off" value={notice} hint="How many days before the function they must ask."
            error={tried && cateringNoticeDays === null ? `Enter a number from 0 to ${NOTICE_MAX}.` : null} onChange={(event) => setNotice(event.target.value)}
          />
        </div>
        <div><Button type="submit" busy={busy}>Save</Button></div>
      </form>
    </section>
  );
}

function ShareCard({ business, offered }: { business: Business; offered: number }) {
  const notify = useToast();
  // A caterer's own link is the catering menu.
  const path = business.catering === 'only' ? menuPath(business.slug) : cateringPath(business.slug);
  const url = publicOrigin() + path;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      notify('Link copied.');
    } catch {
      notify('The link could not be copied. Press and hold it instead.', 'error');
    }
  };
  return (
    <section className="card">
      <h2>Your catering link</h2>
      <p className="address-change">{url}</p>
      {!offered && <p className="combo-warning">{business.catering === 'only' ? 'You have no dishes to show yet, so customers see an empty page.' : 'No dish has a price per person yet, so customers do not see the Catering button.'}</p>}
      {(business.status !== 'published' || business.suspended) && <p className="combo-warning">Customers cannot open it until your menu is published.</p>}
      <div className="row"><Button onClick={() => void copy()}>Copy link</Button><ExternalButton href={path}>See it as a customer</ExternalButton></div>
    </section>
  );
}

interface CardProps { categories: Category[]; items: MenuItem[]; setItems: (update: (items: MenuItem[]) => MenuItem[]) => void }

/** The catering menu of a restaurant: its own dishes, and those it shares with the restaurant's menu, at the price for one person. */
function CateringMenuCard({ categories, items, setItems }: CardProps) {
  const api = useApi();
  const notify = useToast();
  const { business } = useBusiness();
  /** Only what was typed since the last save. */
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState<{ item: MenuItem | null } | null>(null);
  const [lastCategoryId, setLastCategoryId] = useState('');
  const offered = items.filter((item) => item.guestPrice !== null);
  const others = items.filter((item) => item.guestPrice === null);
  const [adding, setAdding] = useState(!offered.length);

  const saved = (item: MenuItem) => (item.guestPrice === null ? '' : String(item.guestPrice));
  const read = (text: string) => (text.trim() ? parsePrice(text) : null);
  // Without a price, a dish made only for catering would be on no menu at all.
  const wrong = (item: MenuItem) => {
    const text = typed[item.id];
    return text !== undefined && read(text) === null && (Boolean(text.trim()) || !item.onMenu);
  };
  const changed = items.filter((item) => typed[item.id] !== undefined && (wrong(item) || read(typed[item.id] ?? '') !== item.guestPrice));
  const forget = (id: string) => setTyped(({ [id]: _done, ...rest }) => rest);
  const put = (item: MenuItem) => setItems((old) => (old.some(({ id }) => id === item.id) ? old.map((row) => (row.id === item.id ? item : row)) : [...old, item]));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setTried(true);
    const form = event.currentTarget;
    if (items.some(wrong)) {
      if (others.some(wrong)) setAdding(true);
      requestAnimationFrame(() => form.querySelector<HTMLElement>('[aria-invalid]')?.focus());
      return;
    }
    setBusy(true);
    try {
      for (const item of changed) {
        const guestPrice = read(typed[item.id] ?? '');
        put(await api.menu.updateItem(item.id, { guestPrice, ...(!item.onMenu && guestPrice !== null && { price: guestPrice }) }));
        forget(item.id);
      }
      setTried(false);
      notify('Catering prices saved.');
    } catch (cause) {
      notify(`${errorMessage(cause)} What was saved so far is kept.`, 'error');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (item: MenuItem) => {
    await api.menu.deleteItem(item.id);
    if (item.imagePath) void api.images.remove(item.imagePath);
    setItems((old) => old.filter(({ id }) => id !== item.id));
    forget(item.id);
    notify(`${item.nameEn} deleted.`);
  };

  const list = (rows: MenuItem[]) => categories.map((category) => {
    const dishes = rows.filter((item) => item.categoryId === category.id);
    if (!dishes.length) return null;
    return (
      <fieldset key={category.id} className="plain-fieldset catering-group" disabled={busy}>
        <legend>{category.nameEn}{!category.enabled && <span className="badge badge-off">Hidden from menu</span>}</legend>
        {!category.enabled && <p className="combo-warning">Customers cannot choose these while the category is hidden.</p>}
        <ul className="catering-prices">
          {dishes.map((item) => {
            const bad = tried && wrong(item);
            return (
              <li key={item.id}>
                <FoodMark type={item.foodType} />
                <span className="catering-dish">{item.nameEn}<span className="muted">{item.onMenu ? `Restaurant price ${formatInr(item.price)}` : 'Only for catering'}</span></span>
                <span className={`input-prefixed ${bad ? 'price-invalid' : ''}`}>
                  <span aria-hidden="true">₹</span>
                  <input
                    inputMode="decimal" autoComplete="off" placeholder="–" aria-label={`${item.nameEn}: price per person in rupees`} aria-invalid={bad || undefined}
                    aria-describedby={bad ? 'catering-price-error' : undefined} value={typed[item.id] ?? saved(item)}
                    onChange={(event) => { const { value } = event.target; setTyped((old) => ({ ...old, [item.id]: value })); }}
                  />
                </span>
                {item.guestPrice !== null && <Button variant="quiet" aria-label={`Edit ${item.nameEn}`} onClick={() => setForm({ item })}>Edit</Button>}
              </li>
            );
          })}
        </ul>
      </fieldset>
    );
  });

  return (
    <section className="card">
      <LeaveGuard when={changed.length > 0} />
      <div className="catering-head">
        <h2>Your catering menu</h2>
        <Button variant="primary" onClick={() => setForm({ item: null })}>Add a catering dish</Button>
      </div>
      <p className="muted">These rates are for one person at a function. They are separate from your restaurant prices, and changing one never changes the other.</p>
      <form noValidate onSubmit={(event) => void submit(event)}>
        {offered.length ? list(offered) : <p>No dishes here yet. Add one made only for functions, or give a dish from your restaurant menu a price per person.</p>}
        {others.length > 0 && (
          <details className="catering-more" open={adding} onToggle={(event) => setAdding(event.currentTarget.open)}>
            <summary>Add from your restaurant menu ({others.length})</summary>
            <p className="muted">Type what one person pays and save. The dish is then on both menus. To take it off the catering menu again, empty its price.</p>
            {list(others)}
          </details>
        )}
        {tried && items.some(wrong) && <p className="form-error" id="catering-price-error" role="alert">Enter prices like 120 or 120.50. To remove a dish that is only for catering, press Edit and then Delete.</p>}
        <div className={`catering-save ${changed.length ? 'catering-unsaved' : ''}`}>
          <Button type="submit" variant="primary" busy={busy} disabled={!changed.length && !busy}>Save prices</Button>
          <span className="muted" role="status">{changed.length ? `${changed.length} not saved yet` : ''}</span>
        </div>
      </form>
      {form && (
        <ItemForm
          key={form.item?.id ?? 'new'} businessId={business.id} item={form.item} categories={categories} forCatering
          defaultCategoryId={lastCategoryId || offered.at(-1)?.categoryId || categories[0]?.id || ''}
          onSaved={(item) => { setLastCategoryId(item.categoryId); put(item); forget(item.id); }}
          onDelete={remove} onClose={() => setForm(null)}
        />
      )}
    </section>
  );
}
