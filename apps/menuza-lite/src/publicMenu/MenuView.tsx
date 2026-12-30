import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Link } from 'react-router';
import { Button } from '../components/Button';
import { DemoBanner } from '../components/DemoBanner';
import { EmptyState } from '../components/States';
import { usePageTitle } from '../hooks/usePageTitle';
import { useApi } from '../services/ApiProvider';
import type { Language, PublicCategory, PublicMenu } from '../types';
import { menuColours } from '../utils/colour';
import { isFramed } from '../utils/framed';
import { localized, localizedLang } from '../utils/localized';
import { formatInr } from '../utils/money';
import { orderSubtotal } from '../utils/whatsapp';
import { BookView } from './BookView';
import { CartSheet } from './CartSheet';
import { ComboRow } from './ComboRow';
import { DishDetails } from './DishDetails';
import { DishRow } from './DishRow';
import { lookOf } from '../templates/looks';
import { ChevronIcon } from './Icons';
import { MenuHeader, ReviewLink } from './MenuHeader';
import { COVER, VISIT, buildSections, cartLines, findChanges, mergeChanges, orderName, type CartChange, type MenuSection } from './menuModel';
import { MenuToolbar } from './MenuToolbar';
import { asLastSeen, saveSeenPrices } from './seenPrices';
import { readSession, sessionKey, writeSession } from './session';
import { STRINGS } from './strings';
import { useCart } from './useCart';
import { sectionId, useScrollSpy } from './useScrollSpy';
import { useSideways } from './useSideways';

const idsToDrop = (changes: CartChange[]) => changes.filter((change) => change.kind === 'soldOut' || change.kind === 'removed').map((change) => change.id);

interface Props {
  menu: PublicMenu;
  tableCode: string | null;
  fetchMenu: () => Promise<PublicMenu | null>;
  /** null when the restaurant has since taken the menu down. */
  onMenu: (menu: PublicMenu | null) => void;
}

export function MenuView({ menu, tableCode, fetchMenu, onMenu }: Props) {
  const { business } = menu;
  const { track } = useApi().publicMenu;
  const cart = useCart(business.id);
  const [language, setLanguage] = useState<Language>(() => {
    const chosen = readSession(sessionKey(business.id, 'language'));
    return chosen === 'en' || chosen === 'ta' ? chosen : business.defaultLanguage;
  });
  const [chosenView, setView] = useState<'list' | 'book'>(() => (readSession(sessionKey(business.id, 'view')) === 'list' ? 'list' : 'book'));
  // A finger on a book page that is taller than the screen could not reach the rest of it.
  const sideways = useSideways();
  const view = sideways ? 'list' : chosenView;
  const [bookPage, setBookPage] = useState(COVER);
  const bookmark = useRef({ id: COVER, first: 0 });
  const [beforeSearch, setBeforeSearch] = useState(COVER);
  const [vegOnly, setVegOnly] = useState(false);
  const [query, setQuery] = useState('');
  const [openDish, setOpenDish] = useState<string | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  // A saved cart may hold dishes that sold out or changed price before this visit; the customer hears about those too.
  const [changes, setChanges] = useState<CartChange[]>(() => findChanges(asLastSeen(menu), menu, cart.quantities));
  useEffect(() => saveSeenPrices(menu, cart.quantities, changes), [menu, cart.quantities, changes]);
  const [sent, setSent] = useState(false);
  const content = useRef<HTMLElement>(null);
  const t = STRINGS[language];

  usePageTitle(business.name);
  useEffect(() => {
    document.documentElement.lang = language;
    return () => {
      document.documentElement.lang = 'en';
    };
  }, [language]);

  const { remove, change } = cart;
  const [staleIds] = useState(() => idsToDrop(changes));
  useEffect(() => {
    if (staleIds.length) remove(staleIds);
  }, [staleIds, remove]);

  // Owners looking at a draft, or at the phone preview in their dashboard, are not customers.
  const counted = business.status === 'published' && !isFramed();
  const event = { businessId: business.id, language, tableCode };
  const openCounted = useRef(false);
  useEffect(() => {
    if (openCounted.current || !counted) return;
    openCounted.current = true;
    void track({ type: 'menu_open', businessId: business.id, language, tableCode });
  }, [counted, track, business.id, language, tableCode]);

  // Read through a ref so that this callback stays the same and dish rows are not redrawn.
  const latestEvent = useRef({ event, counted });
  useEffect(() => {
    latestEvent.current = { event, counted };
  });
  const showDish = useCallback((itemId: string) => {
    setOpenDish(itemId);
    if (latestEvent.current.counted) void track({ ...latestEvent.current.event, type: 'item_view', itemId });
  }, [track]);

  const switchLanguage = (next: Language) => {
    if (next === language) return;
    setLanguage(next);
    writeSession(sessionKey(business.id, 'language'), next);
    if (counted) void track({ ...event, language: next, type: 'language_select' });
  };

  const onLatestMenu = (latest: PublicMenu | null) => {
    if (latest) {
      const found = findChanges(menu, latest, cart.quantities);
      if (found.length) {
        remove(idsToDrop(found));
        setChanges((pending) => mergeChanges(pending, found));
      }
    }
    onMenu(latest);
  };

  const deferredQuery = useDeferredValue(query);
  const sections = useMemo(() => buildSections(menu, deferredQuery, vegOnly), [menu, deferredQuery, vegOnly]);
  const categories = sections.map((section) => section.category);
  const spy = useScrollSpy(categories.map((category) => category.id), view === 'list');
  const pages: PublicCategory[] = [
    { id: COVER, nameEn: STRINGS.en.cover, nameTa: STRINGS.ta.cover }, ...categories, { id: VISIT, nameEn: STRINGS.en.visit, nameTa: STRINGS.ta.visit },
  ];
  // A filter can take away the page being read; the book then opens at the first one with dishes.
  const openPage = pages.some((page) => page.id === bookPage) ? bookPage : (categories[0]?.id ?? COVER);
  // Turning the phone keeps the place: the list opens at the page that was being read.
  const { jumpTo } = spy;
  const wasSideways = useRef(sideways);
  useEffect(() => {
    if (sideways && !wasSideways.current && chosenView === 'book') jumpTo(openPage);
    wasSideways.current = sideways;
  }, [sideways, chosenView, openPage, jumpTo]);
  const lines = cartLines(menu, cart.quantities);
  const count = lines.reduce((sum, line) => sum + line.quantity, 0);
  const subtotal = orderSubtotal(lines.map(({ item, quantity }) => ({ name: orderName(item), quantity, price: item.price })));
  const dish = menu.items.find((item) => item.id === openDish);
  const hasDishes = menu.items.length > 0;
  const asBook = view === 'book' && hasDishes;
  const filtering = vegOnly || deferredQuery.trim() !== '';

  const showView = (next: 'list' | 'book') => {
    if (next === view) return;
    if (next === 'book') setBookPage(filtering ? '' : COVER);
    setView(next);
    writeSession(sessionKey(business.id, 'view'), next);
    content.current?.scrollIntoView();
  };
  const colours = useMemo(() => {
    const colour = business.brandColor ?? lookOf(business.template)?.colour;
    if (!colour) return undefined;
    const { theme, deep, wash } = menuColours(colour);
    return { '--theme': theme, '--theme-deep': deep, '--theme-wash': wash } as CSSProperties;
  }, [business.brandColor, business.template]);
  const renderDishes = ({ items, combos }: MenuSection) => (
    <ul className="pm-dishes">
      {combos.map((combo) => <ComboRow key={combo.id} combo={combo} language={language} quantity={cart.quantities[combo.id] ?? 0} onChange={change} />)}
      {items.map((item) => <DishRow key={item.id} item={item} language={language} quantity={cart.quantities[item.id] ?? 0} onOpen={showDish} onChange={change} />)}
    </ul>
  );
  const colophon = (
    <>
      <span>{t.menuBy} <Link to="/" lang="en" target={isFramed() ? '_blank' : undefined}>Menuza</Link></span>
      <Link to="/privacy" target={isFramed() ? '_blank' : undefined}>{t.privacy}</Link>
    </>
  );
  const barVisible = count > 0 || changes.length > 0;

  return (
    <div className={`pm ${asBook ? 'pm-as-book' : ''} ${barVisible ? 'pm-with-bar' : ''}`} data-theme={business.theme} data-style={lookOf(business.template)?.style} style={colours}>
      <DemoBanner short />
      {business.status === 'draft' && <p className="pm-preview" role="note">{t.preview}</p>}
      {/* The cover and the last page of the book hold what the header says. */}
      {asBook ? <h1 className="sr-only" lang="en">{business.name}</h1> : <MenuHeader business={business} language={language} tableCode={tableCode} />}
      <MenuToolbar
        language={language} onLanguage={switchLanguage}
        view={hasDishes && !sideways ? { current: view, onView: showView } : null}
        browse={hasDishes ? {
          categories: asBook ? pages : categories,
          current: asBook ? openPage : spy.current,
          onCategory: view === 'book' ? setBookPage : spy.jumpTo,
          vegOnly, onVegOnly: setVegOnly,
          query, onQuery: (next) => {
            setQuery(next);
            // What was found is not on the cover or the last page.
            if (next.trim() && (bookPage === COVER || bookPage === VISIT)) {
              setBeforeSearch(bookPage);
              setBookPage('');
            }
            // Back to where the search began, unless a page was turned since.
            if (!next.trim() && bookPage === '') setBookPage(beforeSearch);
            content.current?.scrollIntoView();
          },
        } : null}
      />
      <main className="pm-content" ref={content}>
        {hasDishes && (
          <p className="pm-found" role="status">{filtering ? t.found(sections.reduce((sum, section) => sum + section.items.length + section.combos.length, 0)) : ''}</p>
        )}
        {!hasDishes ? <EmptyState title={t.emptyTitle}>{t.emptyBody}</EmptyState>
          : sections.length === 0 ? (
            <EmptyState title={t.noMatches} action={<Button onClick={() => { setQuery(''); setVegOnly(false); }}>{t.showAll}</Button>}>{t.noMatchesBody}</EmptyState>
          ) : view === 'book' ? (
            <BookView business={business} tableCode={tableCode} pages={pages} sections={sections} language={language} current={openPage} onTurn={setBookPage} bookmark={bookmark} renderDishes={renderDishes} colophon={colophon} />
          ) : sections.map((section) => (
            <section key={section.category.id} id={sectionId(section.category.id)} className="pm-section" aria-labelledby={`${sectionId(section.category.id)}-title`}>
              <h2 id={`${sectionId(section.category.id)}-title`} tabIndex={-1} lang={localizedLang(language, section.category.nameTa)}>
                {localized(language, section.category.nameEn, section.category.nameTa)}
              </h2>
              {renderDishes(section)}
            </section>
          ))}
        {hasDishes && !asBook && <ReviewLink business={business} t={t} />}
      </main>
      <footer className="pm-footer">{colophon}</footer>

      {barVisible && (
        <div className="pm-bar">
          <button type="button" aria-haspopup="dialog" onClick={() => setCartOpen(true)}>
            {count > 0
              ? <span className="pm-bar-total"><span>{t.items(count)}</span><strong>{formatInr(subtotal)}</strong></span>
              : <span>{t.orderChanged}</span>}
            <span className="pm-bar-open">{t.viewOrder}<ChevronIcon /></span>
          </button>
        </div>
      )}
      {dish && <DishDetails item={dish} language={language} quantity={cart.quantities[dish.id] ?? 0} onChange={change} onClose={() => setOpenDish(null)} />}
      {cartOpen && (
        <CartSheet
          business={business} language={language} tableCode={tableCode} lines={lines} note={cart.note} changes={changes} sent={sent}
          fetchMenu={fetchMenu} onLatestMenu={onLatestMenu} onAcceptChanges={() => setChanges([])}
          onChange={change} onRemove={remove} onNote={cart.setNote}
          onSend={() => { setSent(true); if (counted) void track({ ...event, type: 'whatsapp_click' }); }}
          onNewOrder={() => { cart.clear(); setChanges([]); setSent(false); setCartOpen(false); }}
          onClose={() => setCartOpen(false)}
        />
      )}
    </div>
  );
}
