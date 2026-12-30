import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import { Link } from 'react-router';
import { MenuArt } from '../templates/MenuArt';
import type { Language, PublicBusiness, PublicCategory } from '../types';
import { localized, localizedLang } from '../utils/localized';
import { ChevronIcon, LeafIcon } from './Icons';
import { ContactLinks, HoursTable, OpenStatus, ReviewLink } from './MenuHeader';
import { MenuImage } from './MenuImage';
import { COVER, VISIT, type MenuSection } from './menuModel';
import { STRINGS } from './strings';
import { useBookPages } from './useBookPages';
import { usePageDrag } from './usePageDrag';

interface Props {
  business: PublicBusiness;
  /** Where the page for functions is, or null when there is none. */
  catering: string | null;
  tableCode: string | null;
  /** What the book holds, in order: the cover, the categories, then how to find the restaurant. */
  pages: PublicCategory[];
  sections: MenuSection[];
  language: Language;
  /** Which of them is open. A category can take several pages. */
  current: string;
  onTurn: (id: string) => void;
  /** Where the reader is, kept while the book is away, for example on a phone turned sideways. */
  bookmark: RefObject<{ id: string; first: number }>;
  renderDishes: (section: MenuSection) => ReactNode;
  /** Who made the menu and the privacy page. On a phone the book leaves no room for them below. */
  colophon: ReactNode;
}

/** One page: the cover, a part of a category, or the last page. */
interface Leaf { key: string; entry: PublicCategory; section: MenuSection | undefined; from: number; part: number; parts: number }

/** Some of a section's dishes, counted with its combos first. */
const slice = (section: MenuSection, from: number, to?: number): MenuSection => ({
  ...section,
  combos: section.combos.slice(from, to),
  items: section.items.slice(Math.max(0, from - section.combos.length), to === undefined ? undefined : Math.max(0, to - section.combos.length)),
});

/** The menu as a book whose pages turn. On wide screens turned pages lie open on the left. */
export function BookView({ business, catering, tableCode, pages, sections, language, current, onTurn, bookmark, renderDishes, colophon }: Props) {
  const t = STRINGS[language];
  const book = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const { starts, measuring } = useBookPages(stage, sections, language);
  const leaves: Leaf[] = pages.flatMap((entry) => {
    const section = sections.find(({ category }) => category.id === entry.id);
    const parts = (section && starts[entry.id]) || [0];
    return parts.map((from, part) => ({ key: `${entry.id} ${part}`, entry, section, from, part, parts: parts.length }));
  });
  const total = leaves.length;
  // Kept as a dish, not a page number, so that the reader stays there when the pages are split again.
  const [place, setPlace] = useState(bookmark.current);
  // Another category was chosen: it opens at its first page, also when the reader has been there before.
  if (place.id !== current) setPlace({ id: current, first: 0 });
  useEffect(() => { bookmark.current = place; }, [bookmark, place]);
  const first = place.id === current ? place.first : 0;
  const page = Math.max(0, leaves.findLastIndex(({ entry, from }) => entry.id === current && from <= first));
  const open = leaves[page];
  const [turn, setTurn] = useState({ from: page, to: page });
  if (turn.to !== page) setTurn({ from: turn.to, to: page });

  // The button that turned the page is now on a hidden page or switched off. The book takes over, so the arrow keys work.
  const shown = useRef(page);
  useEffect(() => {
    if (shown.current === page) return;
    shown.current = page;
    book.current?.querySelector('.pm-leaf-open .pm-page-body')?.scrollTo(0, 0);
    const focused = document.activeElement;
    if (!focused || focused === document.body || focused.closest('[inert], :disabled')) book.current?.focus({ preventScroll: true });
  }, [page]);

  const goTo = (target: number) => {
    const next = leaves[Math.max(0, Math.min(total - 1, target))];
    if (!next || next === open) return;
    setPlace({ id: next.entry.id, first: next.from });
    if (next.entry.id !== current) onTurn(next.entry.id);
  };
  const { holder, drag } = usePageDrag(stage, page, total, starts, goTo);
  const onKeyDown = (event: KeyboardEvent) => {
    // Alt with an arrow is the browser's own Back and Forward.
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const target = { ArrowRight: page + 1, ArrowLeft: page - 1, Home: 0, End: total - 1 }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    goTo(target);
  };
  const front = ({ entry: { id, nameEn, nameTa }, section, from, part, parts }: Leaf, index: number) => {
    if (id === COVER) return <Cover business={business} catering={catering} tableCode={tableCode} language={language} onOpen={() => goTo(1)} />;
    return (
      <div className="pm-face pm-page">
        <div className="pm-page-head">
          <h2 lang={localizedLang(language, nameTa)}>{localized(language, nameEn, nameTa)}</h2>
          {section && <span>{parts > 1 ? `${part + 1} / ${parts}` : t.items(section.items.length + section.combos.length)}</span>}
        </div>
        <div className="pm-page-body">
          {section ? renderDishes(slice(section, from, starts[id]?.[part + 1])) : (
            <div className="pm-visit">
              <ContactLinks business={business} t={t} />
              <HoursTable business={business} language={language} short />
              <ReviewLink business={business} t={t} />
              <p>{t.thanks}</p>
            </div>
          )}
          <div className="pm-page-end" aria-hidden="true"><MenuArt template={business.template} /></div>
          {id === VISIT && <div className="pm-colophon">{colophon}</div>}
        </div>
        <div className="pm-page-foot">
          <span lang="en">{business.name}</span>
          {index < total - 1
            ? <button type="button" onClick={() => goTo(index + 1)}>{t.turnPage}<ChevronIcon /></button>
            : <button type="button" onClick={() => goTo(0)}>{t.backToCover}</button>}
        </div>
      </div>
    );
  };

  // Only the pages that can be seen during a turn are drawn, so long menus stay light.
  const visible = leaves.map((entry, index) => ({ entry, index })).filter(({ index }) =>
    (index >= page - 2 && index <= page + 1) || index === turn.from || index === turn.from - 1);

  return (
    <section ref={book} className={`pm-book ${page === 0 ? 'pm-book-closed' : ''}`} aria-label={t.bookLabel} tabIndex={0} onKeyDown={onKeyDown} {...drag}>
      <div ref={stage} className="pm-book-stage" style={{ '--rest': `${2 + Math.round((5 * (total - 1 - page)) / Math.max(1, total - 1))}px` } as CSSProperties}>
        <div ref={holder} className="pm-turning" style={{ zIndex: total + 1 }} aria-hidden="true" inert />
        {visible.map(({ entry, index }) => {
          const turned = index < page;
          const next = leaves[index + 1]?.entry;
          return (
            <div
              key={entry.key} data-leaf={index} className={`pm-leaf ${turned ? 'pm-leaf-turned' : ''} ${index === page ? 'pm-leaf-open' : ''}`}
              style={{ zIndex: turned ? index : total - index }} inert={index !== page} aria-hidden={index !== page}
            >
              {front(entry, index)}
              <div className="pm-face pm-back" aria-hidden="true">
                <MenuArt template={business.template} />
                {next && <span lang={localizedLang(language, next.nameTa)}>{localized(language, next.nameEn, next.nameTa)}</span>}
              </div>
            </div>
          );
        })}
        {measuring && sections.map((section) => (
          <div key={section.category.id} className="pm-leaf pm-book-measure" data-measure={section.category.id} inert aria-hidden="true">
            <div className="pm-face pm-page">
              <div className="pm-page-head"><h2 lang={localizedLang(language, section.category.nameTa)}>{localized(language, section.category.nameEn, section.category.nameTa)}</h2><span>1 / 2</span></div>
              <div className="pm-page-body">{renderDishes(section)}</div>
              <div className="pm-page-foot"><span>{t.turnPage}</span></div>
            </div>
          </div>
        ))}
      </div>
      <div className="pm-book-controls">
        <button type="button" className="pm-previous" aria-label={t.previousPage} disabled={page === 0} onClick={() => goTo(page - 1)}><ChevronIcon /><span>{t.previous}</span></button>
        <span role="status">{open && <span className="sr-only">{localized(language, open.entry.nameEn, open.entry.nameTa)}. </span>}{t.page(page + 1, total)}</span>
        <button type="button" className="pm-next" aria-label={t.nextPage} disabled={page === total - 1} onClick={() => goTo(page + 1)}><span>{t.next}</span><ChevronIcon /></button>
      </div>
    </section>
  );
}

function Cover({ business, catering, tableCode, language, onOpen }: { business: PublicBusiness; catering: string | null; tableCode: string | null; language: Language; onOpen: () => void }) {
  const t = STRINGS[language];
  const description = localized(language, business.description, business.descriptionTa);
  // Smaller letters, so that the address still fits on a small phone.
  const long = business.name.length + business.address.length > 100 || business.name.length > 36;
  return (
    <div className={`pm-face pm-book-cover ${business.coverPath ? 'pm-book-photo' : ''} ${long ? 'pm-book-long' : ''}`}>
      <MenuImage path={business.coverPath} width={1000} height={1200} className="pm-book-art" eager fallback={<MenuArt template={business.template} />} />
      <div className="pm-book-frame">
        <div className="pm-book-text">
          <div>
            {business.logoPath && <div className="pm-crest"><MenuImage path={business.logoPath} width={76} height={76} className="pm-logo" eager fallback={<span aria-hidden="true">{[...business.name][0]}</span>} /></div>}
            <p className="pm-book-name" lang="en">{business.name}</p>
            {description && <p className="pm-book-about" lang={localizedLang(language, business.descriptionTa)}>{description}</p>}
          </div>
          <div>
            {tableCode && <p className="pm-book-table">{t.table(tableCode)}</p>}
            <p><OpenStatus business={business} language={language} /></p>
            {business.address && <p lang="en">{business.address}</p>}
          </div>
        </div>
        <div className="pm-book-doors">
          <button type="button" onClick={onOpen}>{t.openBook}<ChevronIcon /></button>
          {catering && <Link className="pm-book-catering" to={catering} aria-label={t.catering}><LeafIcon />{t.cateringShort}</Link>}
        </div>
      </div>
    </div>
  );
}
