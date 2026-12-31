import type { CSSProperties } from 'react';
import { LinkButton } from '../components/Button';
import { Kolam } from '../components/Kolam';
import { MenuImage } from '../publicMenu/MenuImage';
import { STRINGS } from '../publicMenu/strings';
import type { DirectoryEntry, Language } from '../types';
import { menuColours, THEME_COLOURS } from '../utils/colour';
import { isOpenAt, todayRanges } from '../utils/hours';
import { cateringPath, menuPath } from '../utils/links';
import { localized, localizedLang } from '../utils/localized';
import type { DirectoryStrings } from './strings';

export function DirectoryCard({ entry, language, t, now, heading: Heading = 'h2' }: { entry: DirectoryEntry; language: Language; t: DirectoryStrings; now: Date; heading?: 'h2' | 'h3' }) {
  const { name, slug, openingHours, catering } = entry;
  const colour = entry.brandColor ? menuColours(entry.brandColor).theme : THEME_COLOURS[entry.theme];
  const description = localized(language, entry.description, entry.descriptionTa);
  const open = isOpenAt(openingHours, now);
  const { openNow, closedNow, closedToday } = STRINGS[language];
  return (
    <li className="dir-card" style={{ '--card': colour } as CSSProperties}>
      <div className="dir-cover">
        <MenuImage path={entry.coverPath} width={640} height={300} className="dir-photo" fallback={<Kolam />} />
        <span className="dir-logo"><MenuImage path={entry.logoPath} width={60} height={60} className="dir-logo-photo" fallback={<span aria-hidden="true">{[...name][0]}</span>} /></span>
      </div>
      <div className="dir-text">
        <Heading lang="en">{name}</Heading>
        {/* Without any hours the owner has not filled them in, so nothing is claimed. */}
        {openingHours.some((day) => day.length) && <p><span className={`badge ${open ? '' : 'badge-off'}`}>{open ? openNow : todayRanges(openingHours, now).length ? closedNow : closedToday}</span></p>}
        {description && <p lang={localizedLang(language, entry.descriptionTa)}>{description}</p>}
        <p className="muted" lang="en">{entry.address}</p>
      </div>
      <div className="dir-links">
        {/* A business that only caters has one menu, at its usual address. */}
        {catering !== 'only' && <LinkButton variant="primary" to={menuPath(slug)} aria-label={t.viewMenuOf(name)}>{t.viewMenu}</LinkButton>}
        {catering !== 'off' && <LinkButton variant={catering === 'only' ? 'primary' : 'secondary'} to={catering === 'only' ? menuPath(slug) : cateringPath(slug)} aria-label={t.viewCateringOf(name)}>{t.viewCatering}</LinkButton>}
      </div>
    </li>
  );
}
