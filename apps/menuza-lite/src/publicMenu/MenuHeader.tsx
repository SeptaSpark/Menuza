import { Link } from 'react-router';
import { MenuArt } from '../templates/MenuArt';
import type { Language, PublicBusiness } from '../types';
import { DAY_NAMES, formatRanges, isOpenAt, todayRanges } from '../utils/hours';
import { localized, localizedLang } from '../utils/localized';
import { isPhone, telHref } from '../utils/phone';
import { ChevronIcon, LeafIcon, PhoneIcon, PinIcon, StarIcon } from './Icons';
import { MenuImage } from './MenuImage';
import { STRINGS, type Strings } from './strings';
import { useNow } from './useNow';

/** `catering`: where the page for functions is, or null when there is none. */
export function MenuHeader({ business, language, tableCode, catering = null }: { business: PublicBusiness; language: Language; tableCode: string | null; catering?: string | null }) {
  const t = STRINGS[language];
  const description = localized(language, business.description, business.descriptionTa);
  return (
    <header className={`pm-header ${business.coverPath ? 'pm-header-photo' : ''}`}>
      <div className="pm-cover">
        <MenuImage path={business.coverPath} width={1600} height={600} className="pm-cover-photo" eager fallback={<MenuArt template={business.template} />} />
      </div>
      <div className="pm-identity">
        {business.logoPath && <div className="pm-badge"><MenuImage path={business.logoPath} width={72} height={72} className="pm-logo" eager fallback={<span aria-hidden="true">{[...business.name][0]}</span>} /></div>}
        {tableCode && <p className="pm-table">{t.table(tableCode)}</p>}
        <h1 lang="en">{business.name}</h1>
        {description && <p className="pm-about" lang={localizedLang(language, business.descriptionTa)}>{description}</p>}
        <OpeningHours business={business} language={language} />
        <ContactLinks business={business} t={t} />
        {catering && <Link className="pm-catering" to={catering}><LeafIcon /><span><strong>{t.catering}</strong><span>{t.cateringHint}</span></span><ChevronIcon /></Link>}
      </div>
    </header>
  );
}

export function ContactLinks({ business, t }: { business: PublicBusiness; t: Strings }) {
  return (
    <div className="pm-contact">
      {business.address && (
        <a
          href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${business.name}, ${business.address}`)}`}
          target="_blank" rel="noopener noreferrer"
        >
          <PinIcon /><span lang="en">{business.address}</span><span className="sr-only"> ({t.opensMaps})</span>
        </a>
      )}
      {isPhone(business.phone) && <a className="pm-call" href={telHref(business.phone)} aria-label={t.call(business.phone)}><PhoneIcon /><span>{t.callShort}</span></a>}
    </div>
  );
}

export function ReviewLink({ business, t }: { business: PublicBusiness; t: Strings }) {
  if (!business.googleReviewUrl) return null;
  return (
    <p className="pm-review">
      <span>{t.enjoyed}</span>
      <a href={business.googleReviewUrl} target="_blank" rel="noopener noreferrer"><StarIcon />{t.review}</a>
    </p>
  );
}

interface HoursProps { business: PublicBusiness; language: Language }
/** No hours at all means the owner has not filled them in, not that the restaurant never opens. */
const hasHours = ({ openingHours }: PublicBusiness) => openingHours.some((day) => day.length);

export function OpenStatus({ business, language }: HoursProps) {
  const now = useNow();
  const t = STRINGS[language];
  if (!hasHours(business)) return null;
  const open = isOpenAt(business.openingHours, now);
  const today = todayRanges(business.openingHours, now);
  return (
    <>
      <span className={`pm-status ${open ? 'pm-status-open' : ''}`}>{open ? t.openNow : today.length ? t.closedNow : t.closedToday}</span>
      {today.length > 0 && <span className="pm-today">{formatRanges(today)}</span>}
    </>
  );
}

/** Opening hours by day. `short` puts neighbouring days with the same hours on one line. */
export function HoursTable({ business, language, short = false }: HoursProps & { short?: boolean }) {
  const { openingHours } = business;
  const todayIndex = openingHours.indexOf(todayRanges(openingHours, useNow()));
  const t = STRINGS[language];
  if (!hasHours(business)) return null;
  const rows: { first: number; last: number }[] = [];
  openingHours.forEach((ranges, day) => {
    const row = rows.at(-1);
    if (short && row && formatRanges(openingHours[row.first] ?? []) === formatRanges(ranges)) row.last = day;
    else rows.push({ first: day, last: day });
  });
  const names = DAY_NAMES[language];
  return (
    <table className="pm-hours-table">
      <caption className="sr-only">{t.allHours}</caption>
      <tbody>
        {rows.map(({ first, last }) => {
          const ranges = openingHours[first] ?? [];
          return (
            <tr key={first} aria-current={first <= todayIndex && todayIndex <= last ? 'date' : undefined}>
              <th scope="row">{first === last ? names[first] : `${names[first]} – ${names[last]}`}</th>
              <td>{ranges.length ? ranges.map((range) => <div key={range.open}>{formatRanges([range])}</div>) : t.closed}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function OpeningHours({ business, language }: HoursProps) {
  if (!hasHours(business)) return null;
  return (
    <details className="pm-hours">
      <summary>
        <OpenStatus business={business} language={language} />
        <span className="sr-only">. {STRINGS[language].allHours}</span>
        <ChevronIcon />
      </summary>
      <HoursTable business={business} language={language} />
    </details>
  );
}
