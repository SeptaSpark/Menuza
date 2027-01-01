import { useEffect, useRef, useState, type FormEvent, type ReactNode, type RefObject } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { Button, ExternalButton } from '../components/Button';
import { DemoBanner } from '../components/DemoBanner';
import { TextArea, TextField } from '../components/Field';
import { FoodMark } from '../components/FoodMark';
import { Kolam } from '../components/Kolam';
import { EmptyState } from '../components/States';
import { usePageTitle } from '../hooks/usePageTitle';
import '../styles/catering.css';
import { lookOf } from '../templates/looks';
import type { Language, PublicBusiness, PublicMenu } from '../types';
import {
  cateringOffers, cateringPacks, choose, choosePack, dateProblem, decodePlan, DISHES_MAX, EMPTY_PLAN, encodePlan, indianDay, lastDay, longDate, MEALS, MEMBERS_MAX, membersProblem,
  OCCASIONS, packChange, parseMembers, planChanges, quote, readPlan, updatedPlan, type Meal, type Occasion, type Offer, type ChosenPack, type Pack, type PackChange, type Plan, type PlanChange,
} from '../utils/catering';
import { isFramed } from '../utils/framed';
import { cateringPath, menuPath } from '../utils/links';
import { localized, localizedLang } from '../utils/localized';
import { formatInr } from '../utils/money';
import { isPhone, telHref } from '../utils/phone';
import { buildCateringMessage, NOTE_MAX, whatsAppUrl } from '../utils/whatsapp';
import { BananaLeaf } from './BananaLeaf';
import { cateringStrings, type CateringStrings } from './cateringStrings';
import { ChevronIcon, PhoneIcon, WhatsAppIcon } from './Icons';
import { ContactLinks } from './MenuHeader';
import { MenuImage } from './MenuImage';
import { Packages } from './Packages';
import { buildSections } from './menuModel';
import { LanguageSwitch } from './MenuToolbar';
import { readSession, sessionKey, writeSession } from './session';
import { STRINGS } from './strings';
import { useCustomer } from './useCustomer';
import { useFreshOrder } from './useFreshOrder';
import { useNow } from './useNow';
import { scrollBehavior } from './useScrollSpy';

const STEPS = ['plan', 'dishes', 'quote'] as const;
type Step = (typeof STEPS)[number];
const count = (value: number) => value.toLocaleString('en-IN');

interface Props {
  menu: PublicMenu;
  tableCode: string | null;
  opened: RefObject<boolean>;
  fetchMenu: () => Promise<PublicMenu | null>;
  onMenu: (menu: PublicMenu | null) => void;
}

/** A customer says how many people will eat, fills a banana leaf with dishes, and gets an estimate to share or to send. */
export default function CateringView({ menu, tableCode, opened, fetchMenu, onMenu }: Props) {
  const { business } = menu;
  const { language, switchLanguage, counted, event, track, colours } = useCustomer(business, tableCode, opened);
  const t = cateringStrings[language];
  const s = STRINGS[language];
  const offers = cateringOffers(menu);
  const packs = cateringPacks(menu, offers);
  const now = useNow().getTime();
  const navigate = useNavigate();
  const { pathname, search, hash } = useLocation();
  const only = business.catering === 'only';

  const [plan, setPlan] = useState<Plan>(() => decodePlan(hash, offers, packs) ?? readPlan(readSession(sessionKey(business.id, 'catering'))));
  const change = (patch: Partial<Plan>) => setPlan((old) => ({ ...old, ...patch }));
  useEffect(() => writeSession(sessionKey(business.id, 'catering'), JSON.stringify(plan)), [business.id, plan]);
  const [tried, setTried] = useState(false);
  const [sent, setSent] = useState(false);
  usePageTitle(`${t.title} · ${business.name}`);

  const problems = { members: membersProblem(plan.members, business.cateringMinGuests), date: dateProblem(plan.date, business.cateringNoticeDays, now) };
  const planReady = !problems.members && !problems.date;
  const members = parseMembers(plan.members) ?? 0;
  const changes = planChanges(plan.dishes, offers);
  const changedPack = packChange(plan.pack, packs);
  const pack = packs.find((candidate) => candidate.id === plan.pack?.id);
  const inPack = pack?.dishes ?? [];
  const chosenNothing = !plan.pack && !plan.dishes.length;
  const onLeaf = [...inPack, ...plan.dishes.filter((dish) => !pack?.itemIds.includes(dish.id))].flatMap((dish) => offers.find((offer) => offer.id === dish.id) ?? []);

  // The step is in the address, so that the phone's Back button goes one step back.
  const params = new URLSearchParams(search);
  const asked = STEPS.find((step) => step === params.get('step')) ?? 'plan';
  const step: Step = !planReady ? 'plan' : asked === 'quote' && chosenNothing ? 'dishes' : asked;
  const addressOf = (next: Step) => {
    const query = new URLSearchParams(search);
    if (next === 'plan') query.delete('step');
    else query.set('step', next);
    return `${pathname}${query.size ? `?${query.toString()}` : ''}`;
  };
  const heading = useRef<HTMLHeadingElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const go = (next: Step) => {
    if (next !== 'plan' && !planReady) {
      setTried(true);
      if (step !== 'plan') void navigate(addressOf('plan'));
      requestAnimationFrame(() => form.current?.querySelector<HTMLElement>('[aria-invalid]')?.focus());
      return;
    }
    if (addressOf(next) !== addressOf(step)) void navigate(addressOf(next));
  };
  const shownStep = useRef(step);
  useEffect(() => {
    if (shownStep.current === step) return;
    shownStep.current = step;
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [step]);

  // A shared leaf opens at its quotation. The link is then taken out of the address, so that a reload keeps what the family changes.
  const latest = useRef({ offers, packs, addressOf });
  useEffect(() => {
    latest.current = { offers, packs, addressOf };
  });
  useEffect(() => {
    const shared = hash ? decodePlan(hash, latest.current.offers, latest.current.packs) : null;
    if (!shared) return;
    setPlan(shared);
    setTried(true);
    void navigate(latest.current.addressOf('quote'), { replace: true });
  }, [hash, navigate]);

  const toggle = (offer: Offer) => setPlan((old) => {
    if (old.dishes.some((dish) => dish.id === offer.id)) return { ...old, dishes: old.dishes.filter((dish) => dish.id !== offer.id) };
    return inPack.length + old.dishes.length < DISHES_MAX ? { ...old, dishes: [...old.dishes, choose(offer)] } : old;
  });
  const pickPack = (next: Pack) => setPlan((old) => {
    if (old.pack?.id === next.id) return { ...old, pack: null };
    return { ...old, pack: choosePack(next), dishes: old.dishes.filter((dish) => !next.itemIds.includes(dish.id)).slice(0, DISHES_MAX - next.itemIds.length) };
  });
  const openPack = () => {
    change({ pack: null, dishes: [...inPack.map(choose), ...plan.dishes] });
    heading.current?.focus();
  };
  const notice = (changes.length > 0 || changedPack) && <Changes changes={changes} pack={plan.pack && changedPack && { chosen: plan.pack, change: changedPack, price: pack?.price ?? 0 }} language={language} t={t} onAccept={() => { change(updatedPlan(plan, offers, packs)); heading.current?.focus(); }} />;
  const quotation = quote(plan.dishes, members, plan.pack, inPack);

  return (
    <div className="pm ct" data-theme={business.theme} data-style={lookOf(business.template)?.style} style={colours}>
      <DemoBanner short />
      {business.status === 'draft' && <p className="pm-preview" role="note">{s.preview}</p>}
      <header className={`ct-head ${step === 'plan' ? 'ct-head-open' : ''}`}>
        <Kolam />
        <div className="ct-head-row">
          {!only && <Link to={menuPath(business.slug, tableCode)} className="ct-back"><ChevronIcon />{t.backToMenu}</Link>}
          {step !== 'plan' && <p className="ct-head-name" lang="en">{business.name}</p>}
          <LanguageSwitch language={language} onLanguage={switchLanguage} />
        </div>
        {step === 'plan' ? <Welcome business={business} offers={offers} language={language} t={t} /> : <h1 className="sr-only" lang="en">{business.name}</h1>}
      </header>
      {!offers.length && chosenNothing ? <main className="ct-main"><EmptyState title={t.emptyTitle}>{t.emptyBody}</EmptyState><CallLink business={business} language={language} /></main> : (
        <>
          <nav className="ct-steps" aria-label={t.steps}>
            <ol>
              {STEPS.map((name, index) => (
                <li key={name}>
                  <button type="button" aria-current={name === step ? 'step' : undefined} disabled={name === 'quote' && chosenNothing} onClick={() => go(name)}>
                    <b aria-hidden="true">{index + 1}</b>{t.stepNames[name]}
                  </button>
                </li>
              ))}
            </ol>
          </nav>
          {step === 'plan' && (
            <main className="ct-main">
              <h2 ref={heading} tabIndex={-1}>{t.planTitle}</h2>
              <PlanForm form={form} plan={plan} problems={problems} tried={tried} business={business} now={now} language={language} t={t} onChange={change} onDone={() => go('dishes')} />
              <Packages packs={packs} chosenId={plan.pack?.id} language={language} t={t} onPick={(next) => { pickPack(next); if (next.id !== plan.pack?.id) go('dishes'); }} />
            </main>
          )}
          {step === 'dishes' && (
            <DishesStep
              heading={heading} menu={menu} offers={offers} onLeaf={onLeaf} plan={plan} members={members} perGuest={quotation.perGuest} total={quotation.total} packs={packs} pack={pack} count={onLeaf.length} nothing={chosenNothing} onPickPack={pickPack} onOpenPack={openPack}
              language={language} t={t} notice={notice} onToggle={toggle} onDone={() => go('quote')}
            />
          )}
          {step === 'quote' && (
            <QuoteStep
              heading={heading} business={business} plan={plan} members={members} quotation={quotation} inPack={inPack} onLeaf={onLeaf} language={language} t={t} notice={notice} sent={sent}
              path={only ? menuPath(business.slug) : cateringPath(business.slug)} fetchMenu={fetchMenu} onMenu={onMenu} onChange={change} onStep={go}
              onSend={() => { setSent(true); if (counted) void track({ ...event, type: 'whatsapp_click' }); }}
              onStartAgain={() => { setPlan(EMPTY_PLAN); setSent(false); setTried(false); void navigate(addressOf('plan')); }}
            />
          )}
        </>
      )}
      <footer className="pm-footer">
        <span>{s.menuBy} <Link to="/" lang="en" target={isFramed() ? '_blank' : undefined}>SeptaMenu</Link></span>
        <Link to="/explore" target={isFramed() ? '_blank' : undefined}>{s.restaurants}</Link>
        <Link to="/privacy" target={isFramed() ? '_blank' : undefined}>{s.privacy}</Link>
      </footer>
    </div>
  );
}

/** The first screen: who cooks, with a few of the dishes. */
function Welcome({ business, offers, language, t }: { business: PublicBusiness; offers: Offer[]; language: Language; t: CateringStrings }) {
  const about = localized(language, business.description, business.descriptionTa);
  const pictures = [...new Set(offers.flatMap((offer) => offer.imagePath ?? []))].slice(0, 3);
  return (
    <div className="ct-welcome">
      <div className="ct-welcome-text">
        <p className="ct-kind">{t.title}</p>
        <h1 lang="en">{business.name}</h1>
        {about && <p lang={localizedLang(language, business.descriptionTa)}>{about}</p>}
      </div>
      {pictures.length > 0 && <div className="ct-pictures" aria-hidden="true">{pictures.map((path) => <MenuImage key={path} path={path} width={96} height={96} className="ct-picture" eager />)}</div>}
      <ContactLinks business={business} t={STRINGS[language]} />
    </div>
  );
}

interface ChipsProps<T extends string> { label: string; name: string; value: T | ''; options: readonly T[]; names: Record<T, string>; none: string; onChange: (value: T | '') => void }

/** One choice out of a few, all in sight. */
function Chips<T extends string>({ label, name, value, options, names, none, onChange }: ChipsProps<T>) {
  return (
    <fieldset className="plain-fieldset ct-chips">
      <legend>{label}</legend>
      <div>
        {(['', ...options] as const).map((option) => (
          <label key={option} className="ct-chip"><input type="radio" name={name} checked={value === option} onChange={() => onChange(option)} /><span>{option ? names[option] : none}</span></label>
        ))}
      </div>
    </fieldset>
  );
}

const COMMON = [50, 100, 250, 500, 1000];

interface PlanFormProps {
  form: RefObject<HTMLFormElement | null>;
  plan: Plan;
  problems: { members: ReturnType<typeof membersProblem>; date: ReturnType<typeof dateProblem> };
  tried: boolean;
  business: PublicBusiness;
  now: number;
  language: Language;
  t: CateringStrings;
  onChange: (patch: Partial<Plan>) => void;
  onDone: () => void;
}

function PlanForm({ form, plan, problems, tried, business, now, language, t, onChange, onDone }: PlanFormProps) {
  const [left, setLeft] = useState(false);
  const least = count(business.cateringMinGuests);
  const membersError = { missing: t.membersMissing, few: t.membersFew(least), many: t.membersMany(count(MEMBERS_MAX)) };
  const first = indianDay(now, business.cateringNoticeDays);
  const dateError = { soon: t.dateSoon(longDate(language, first)), far: t.dateFar, unreadable: t.dateUnreadable };
  const showMembers = problems.members && (tried || (left && problems.members !== 'missing'));
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onDone();
  };
  return (
    <form ref={form} className="stack" noValidate onSubmit={submit}>
      <div className="ct-members">
        <TextField
          label={t.members} hint={t.membersHint(least)} inputMode="numeric" autoComplete="off" required maxLength={9} value={plan.members}
          error={showMembers && problems.members ? membersError[problems.members] : null} onBlur={() => setLeft(true)} onChange={(event) => onChange({ members: event.target.value })}
        />
        <div className="ct-quick" role="group" aria-label={t.quick}>
          {COMMON.filter((members) => members >= business.cateringMinGuests).map((members) => (
            <button key={members} type="button" aria-pressed={parseMembers(plan.members) === members} onClick={() => onChange({ members: String(members) })}>{count(members)}</button>
          ))}
        </div>
      </div>
      <div className="ct-card">
      <p className="ct-later">{t.later}</p>
      <Chips<Occasion> label={t.occasion} name="occasion" value={plan.occasion} options={OCCASIONS} names={t.occasions} none={t.notDecided} onChange={(occasion) => onChange({ occasion })} />
      <Chips<Meal> label={t.meal} name="meal" value={plan.meal} options={MEALS} names={t.meals} none={t.notDecided} onChange={(meal) => onChange({ meal })} />
      <TextField
        label={t.date} type="date" hint={t.dateHint(business.cateringNoticeDays)} min={first} max={lastDay(now)} value={plan.date}
        error={problems.date && dateError[problems.date]} onChange={(event) => onChange({ date: event.target.value })}
      />
      </div>
      <Button type="submit" variant="primary" className="ct-next">{t.toDishes}<ChevronIcon /></Button>
    </form>
  );
}

interface DishesProps {
  heading: RefObject<HTMLHeadingElement | null>;
  menu: PublicMenu;
  offers: Offer[];
  onLeaf: Offer[];
  plan: Plan;
  members: number;
  perGuest: number;
  total: number;
  packs: Pack[];
  /** The chosen one. */
  pack: Pack | undefined;
  /** Dishes on the leaf, with those of the package. */
  count: number;
  nothing: boolean;
  language: Language;
  t: CateringStrings;
  notice: ReactNode;
  onToggle: (offer: Offer) => void;
  onPickPack: (pack: Pack) => void;
  onOpenPack: () => void;
  onDone: () => void;
}

function DishesStep({ heading, menu, offers, onLeaf, plan, members, perGuest, total, packs, pack, count: served, nothing, language, t, notice, onToggle, onPickPack, onOpenPack, onDone }: DishesProps) {
  const s = STRINGS[language];
  const [asList, setAsList] = useState(false);
  const [vegOnly, setVegOnly] = useState(false);
  const [query, setQuery] = useState('');
  const sections = buildSections({ ...menu, items: offers, combos: [] }, query, vegOnly);
  const full = served >= DISHES_MAX;
  const jump = (id: string) => {
    const title = document.getElementById(`ct-${id}`);
    title?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
    title?.focus({ preventScroll: true });
  };
  const remove = (id: string) => {
    const offer = onLeaf.find((dish) => dish.id === id);
    if (!offer) return;
    onToggle(offer);
    // The button just used is gone with its dish.
    heading.current?.focus({ preventScroll: true });
  };
  return (
    <>
      {!asList && <BananaLeaf dishes={onLeaf} language={language} t={t} onRemove={remove} fixed={pack?.itemIds} />}
      <main className="ct-main ct-choosing">
        <h2 ref={heading} tabIndex={-1}>{t.dishesTitle}</h2>
        {notice}
        <Packages packs={packs} chosenId={pack?.id} language={language} t={t} onPick={onPickPack}>
          {pack && <div className="ct-pack-next"><p>{t.addMore}</p><Button onClick={onOpenPack}>{t.openPackage}</Button><p className="ct-small">{t.openPackageInfo}</p></div>}
        </Packages>
        <div className="ct-tools">
          <div className="pm-view-switch" role="group" aria-label={t.view}>
            <button type="button" aria-pressed={!asList} onClick={() => setAsList(false)}>{t.leaf}</button>
            <button type="button" aria-pressed={asList} onClick={() => setAsList(true)}>{t.list}</button>
          </div>
          <button type="button" className="pm-veg" aria-pressed={vegOnly} onClick={() => setVegOnly(!vegOnly)}><span aria-hidden="true"><FoodMark type="veg" /></span><span>{s.vegOnly}</span></button>
          <input className="ct-search" type="search" autoComplete="off" enterKeyHint="search" aria-label={s.search} placeholder={s.search} value={query} onChange={(event) => setQuery(event.target.value)} />
        </div>
        {sections.length > 1 && (
          <div className="ct-jump" role="group" aria-label={t.jump}>
            {sections.map(({ category }) => (
              <button key={category.id} type="button" lang={localizedLang(language, category.nameTa)} onClick={() => jump(category.id)}>{localized(language, category.nameEn, category.nameTa)}</button>
            ))}
          </div>
        )}
        <p className="ct-full" role="status">{full ? t.full(DISHES_MAX) : ''}</p>
        {!sections.length && <EmptyState title={s.noMatches} action={<Button onClick={() => { setQuery(''); setVegOnly(false); }}>{s.showAll}</Button>} />}
        {sections.map(({ category, items }) => (
          <section key={category.id} className="ct-section" aria-labelledby={`ct-${category.id}`}>
            <h3 id={`ct-${category.id}`} tabIndex={-1} lang={localizedLang(language, category.nameTa)}>{localized(language, category.nameEn, category.nameTa)}</h3>
            <ul className={asList ? 'ct-rows' : 'ct-tiles'}>
              {items.map((item) => {
                const offer = offers.find((candidate) => candidate.id === item.id);
                if (!offer) return null;
                const packed = pack?.itemIds.includes(item.id) ?? false;
                const on = packed || plan.dishes.some((dish) => dish.id === item.id);
                return (
                  <li key={item.id}>
                    <button type="button" className={packed ? 'ct-packed' : undefined} aria-pressed={on} disabled={packed || (full && !on)} onClick={() => onToggle(offer)}>
                      {!asList && <MenuImage path={item.imagePath} width={240} height={180} className="ct-tile-photo" fallback={<span className="ct-tile-photo" aria-hidden="true" />} />}
                      <span className="ct-tick" aria-hidden="true" />
                      <span className="ct-name"><FoodMark type={item.foodType} language={language} /><span lang={localizedLang(language, item.nameTa)}>{localized(language, item.nameEn, item.nameTa)}</span></span>
                      {packed ? <strong className="ct-in-pack">{t.inPackage}</strong> : <strong>{formatInr(offer.perGuest)}<span className="sr-only"> {t.perPerson}</span></strong>}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </main>
      <div className="ct-bar"><div className="ct-bar-inside">
        <div aria-live="polite">
          <strong>{formatInr(total)}</strong>
          <span>{t.forMembers(count(members))} · {t.chosen(served)}</span>
          <span>{formatInr(perGuest)} {t.perPerson}</span>
        </div>
        <Button variant="primary" disabled={nothing} onClick={onDone}>{t.toQuote}<ChevronIcon /></Button>
      </div></div>
    </>
  );
}

interface QuoteProps {
  heading: RefObject<HTMLHeadingElement | null>;
  business: PublicBusiness;
  plan: Plan;
  members: number;
  quotation: ReturnType<typeof quote>;
  inPack: Offer[];
  onLeaf: Offer[];
  language: Language;
  t: CateringStrings;
  notice: ReactNode;
  sent: boolean;
  path: string;
  fetchMenu: () => Promise<PublicMenu | null>;
  onMenu: (menu: PublicMenu | null) => void;
  onChange: (patch: Partial<Plan>) => void;
  onStep: (step: Step) => void;
  onSend: () => void;
  onStartAgain: () => void;
}

function QuoteStep({ heading, business, plan, members, quotation, inPack, onLeaf, language, t, notice, sent, path, fetchMenu, onMenu, onChange, ...on }: QuoteProps) {
  const s = STRINGS[language];
  const { status, check } = useFreshOrder(fetchMenu, onMenu);
  const [shared, setShared] = useState<'copied' | 'failed' | null>(null);
  const link = `${window.location.origin}${path}#${encodePlan(plan)}`;
  const english = cateringStrings.en;
  const url = whatsAppUrl(business.whatsapp, buildCateringMessage({
    restaurantName: business.name, members, quotation, note: plan.note,
    occasion: plan.occasion && english.occasions[plan.occasion], date: plan.date && longDate('en', plan.date), meal: plan.meal && english.meals[plan.meal],
  }));
  const canSend = status === 'ready' && !notice;

  const share = async () => {
    setShared(null);
    const text = t.shareText(business.name, count(members));
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ text, url: link });
        return;
      } catch (error) {
        // Closed without choosing anyone.
        if (error instanceof DOMException && error.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${link}`);
      setShared('copied');
    } catch {
      setShared('failed');
    }
  };

  return (
    <>
      <BananaLeaf dishes={onLeaf} language={language} t={t} />
      <main className="ct-main">
        <h2 ref={heading} tabIndex={-1}>{t.quoteTitle}</h2>
        {notice}
        <div className="ct-paper">
        <div className="ct-facts">
          <dl>
            <div><dt>{t.members}</dt><dd>{count(members)}</dd></div>
            <div><dt>{t.occasion}</dt><dd>{plan.occasion ? t.occasions[plan.occasion] : t.notDecided}</dd></div>
            <div><dt>{t.date}</dt><dd>{plan.date ? longDate(language, plan.date) : t.notDecided}</dd></div>
            <div><dt>{t.meal}</dt><dd>{plan.meal ? t.meals[plan.meal] : t.notDecided}</dd></div>
          </dl>
          <Button onClick={() => on.onStep('plan')}>{t.change}</Button>
        </div>
        <table className="ct-quote">
          <thead><tr><th scope="col">{t.dish}</th><th scope="col">{t.amount}</th></tr></thead>
          <tbody>
            {plan.pack?.nameEn && (
              <tr>
                <th scope="row">
                  <span lang={localizedLang(language, plan.pack.nameTa)}>{localized(language, plan.pack.nameEn, plan.pack.nameTa)}</span>
                  <span>{formatInr(plan.pack.perGuest)} × {count(members)}</span>
                  {inPack.length > 0 && <span>{t.packageWith(inPack.map((dish) => localized(language, dish.nameEn, dish.nameTa)).join(', '))}</span>}
                </th>
                <td>{formatInr(quotation.lines[0]?.amount ?? 0)}</td>
              </tr>
            )}
            {plan.dishes.filter((dish) => dish.nameEn).map((dish) => (
              <tr key={dish.id}>
                <th scope="row"><span lang={localizedLang(language, dish.nameTa)}>{localized(language, dish.nameEn, dish.nameTa)}</span><span>{formatInr(dish.perGuest)} × {count(members)}</span></th>
                <td>{formatInr(quotation.lines[plan.dishes.indexOf(dish) + (plan.pack ? 1 : 0)]?.amount ?? 0)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr><th scope="row">{t.totalPerPerson}</th><td>{formatInr(quotation.perGuest)}</td></tr>
            <tr className="ct-total"><th scope="row">{t.total}</th><td>{formatInr(quotation.total)}</td></tr>
          </tfoot>
        </table>
        </div>
        <p className="ct-estimate">{t.estimate(business.name)}</p>
        <TextArea label={t.note(business.name)} hint={`${plan.note.length} / ${NOTE_MAX}`} rows={2} maxLength={NOTE_MAX} placeholder={t.noteExample} value={plan.note} onChange={(event) => onChange({ note: event.target.value })} />
        <div className="ct-choices">
          <Button onClick={() => on.onStep('dishes')}>{t.changeDishes}</Button>
          <Button disabled={Boolean(notice)} onClick={() => void share()}>{t.share}</Button>
        </div>
        <p className="ct-small">{t.shareInfo}</p>
        <div role="status">
          {shared === 'copied' && <p className="ct-shared">{t.copied}</p>}
          {shared === 'failed' && <p className="ct-shared">{t.copyFailed} <span lang="en">{link}</span></p>}
        </div>
        <div className="pm-send">
          {url === null ? <><p className="pm-hint">{t.callInstead}</p><CallLink business={business} language={language} /></> : (
            <>
              <p className="sr-only" role="status">{status === 'checking' ? s.checking : ''}</p>
              {status === 'failed' && <div className="pm-hint pm-check-failed" role="alert"><p>{s.checkFailed}</p><Button onClick={check}>{s.retry}</Button></div>}
              <ExternalButton variant="primary" className="pm-whatsapp" href={canSend ? url : undefined} role="link" tabIndex={0} aria-disabled={!canSend} onClick={() => { if (canSend) on.onSend(); }}>
                {status === 'checking' ? s.checking : <><WhatsAppIcon />{s.send}</>}
              </ExternalButton>
              <p className="pm-send-info">{t.sendInfo(business.name)}</p>
              {sent && <div className="pm-after-send" role="status"><p>{t.afterSend}</p><Button onClick={on.onStartAgain}>{t.startAgain}</Button></div>}
            </>
          )}
        </div>
      </main>
    </>
  );
}

function CallLink({ business, language }: { business: PublicBusiness; language: Language }) {
  if (!isPhone(business.phone)) return null;
  return <a className="btn btn-primary" href={telHref(business.phone)}><PhoneIcon />{STRINGS[language].call(business.phone)}</a>;
}

interface PackNotice { chosen: ChosenPack; change: PackChange; price: number }
function Changes({ changes, pack, language, t, onAccept }: { changes: PlanChange[]; pack: PackNotice | null; language: Language; t: CateringStrings; onAccept: () => void }) {
  return (
    <div className="pm-changes" role="alert">
      <h3>{t.changesTitle}</h3>
      <ul>
        {pack && <li>{packText(pack, language, t)}</li>}
        {changes.map((change) => {
          const { dish } = change;
          const name = localized(language, dish.nameEn, dish.nameTa);
          return <li key={dish.id}>{change.kind === 'price' ? t.priceNow(name, formatInr(dish.perGuest), formatInr(change.now)) : name ? t.gone(name) : t.goneUnnamed}</li>;
        })}
      </ul>
      <Button onClick={onAccept}>{t.accept}</Button>
    </div>
  );
}

function packText({ chosen, change, price }: PackNotice, language: Language, t: CateringStrings): string {
  const name = localized(language, chosen.nameEn, chosen.nameTa);
  if (change === 'gone') return name ? t.gone(name) : t.packageGoneUnnamed;
  return change === 'dishes' ? t.packageDishes(name, formatInr(price)) : t.priceNow(name, formatInr(chosen.perGuest), formatInr(price));
}
