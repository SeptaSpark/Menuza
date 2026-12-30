import type { ReactNode } from 'react';
import { Button } from '../components/Button';
import { FoodMark } from '../components/FoodMark';
import type { Language } from '../types';
import type { Pack } from '../utils/catering';
import { comboFoodType } from '../utils/combo';
import { localized, localizedLang } from '../utils/localized';
import { formatInr } from '../utils/money';
import type { CateringStrings } from './cateringStrings';
import { MenuImage } from './MenuImage';

interface Props {
  packs: Pack[];
  chosenId: string | undefined;
  language: Language;
  t: CateringStrings;
  onPick: (pack: Pack) => void;
  /** Below the chosen package. */
  children?: ReactNode;
}

/** The caterer's ready-made menus: what is in each, and one price per person. */
export function Packages({ packs, chosenId, language, t, onPick, children }: Props) {
  if (!packs.length) return null;
  return (
    <section className="ct-packs" aria-labelledby="ct-packs-title">
      <h3 id="ct-packs-title">{t.packages}</h3>
      <p className="ct-small">{t.packagesInfo}</p>
      <ul>
        {packs.map((pack) => {
          const name = localized(language, pack.nameEn, pack.nameTa);
          const about = localized(language, pack.aboutEn, pack.aboutTa);
          const on = pack.id === chosenId;
          const pictures = [...new Set(pack.dishes.flatMap((dish) => dish.imagePath ?? []))].slice(0, 4);
          return (
            <li key={pack.id} className={on ? 'ct-pack ct-pack-on' : 'ct-pack'}>
              {pictures.length > 0 && <span className="ct-pack-pictures" aria-hidden="true">{pictures.map((path) => <MenuImage key={path} path={path} width={64} height={64} className="ct-pack-picture" />)}</span>}
              <h4><FoodMark type={comboFoodType(pack.dishes)} language={language} /> <span lang={localizedLang(language, pack.nameTa)}>{name}</span></h4>
              <p className="ct-pack-price"><strong>{formatInr(pack.price)}</strong> {t.perPerson}</p>
              {about && <p lang={localizedLang(language, pack.aboutTa)}>{about}</p>}
              <p className="ct-pack-count">{t.chosen(pack.dishes.length)}</p>
              <ul className="ct-pack-dishes">
                {pack.dishes.map((dish) => <li key={dish.id} lang={localizedLang(language, dish.nameTa)}>{localized(language, dish.nameEn, dish.nameTa)}</li>)}
              </ul>
              <Button variant={on ? 'secondary' : 'primary'} aria-pressed={on} aria-label={`${on ? t.packageChosen : t.choosePackage}: ${name}`} onClick={() => onPick(pack)}>{on ? t.packageChosen : t.choosePackage}</Button>
            </li>
          );
        })}
      </ul>
      {children}
    </section>
  );
}
