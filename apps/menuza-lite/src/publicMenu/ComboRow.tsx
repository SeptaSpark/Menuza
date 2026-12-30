import { memo } from 'react';
import { FoodMark } from '../components/FoodMark';
import type { Language } from '../types';
import { comboFoodType, comboText, regularPrice } from '../utils/combo';
import { localized, localizedLang } from '../utils/localized';
import { formatInr } from '../utils/money';
import { MenuImage } from './MenuImage';
import type { MenuCombo } from './menuModel';
import { QuantityControl } from './QuantityControl';
import { STRINGS } from './strings';

interface Props {
  combo: MenuCombo;
  language: Language;
  quantity: number;
  onChange: (id: string, by: number) => void;
}

export const ComboRow = memo(function ComboRow({ combo, language, quantity, onChange }: Props) {
  const t = STRINGS[language];
  const name = localized(language, combo.nameEn, combo.nameTa);
  const regular = regularPrice(combo.dishes);
  const saving = regular - combo.price;
  const pictures = [...new Set(combo.dishes.flatMap((dish) => dish.imagePath ?? []))].slice(0, 2);
  return (
    <li className={`pm-dish ${combo.available ? '' : 'pm-dish-off'}`}>
      <div className="pm-dish-text">
        <FoodMark type={comboFoodType(combo.dishes)} language={language} />
        <h3 lang={localizedLang(language, combo.nameTa)}>{name}</h3>
        <strong className="pm-price">{formatInr(combo.price)}</strong>
        <p className="pm-combo-dishes" lang={language}>{comboText(combo.dishes, (dish) => localized(language, dish.nameEn, dish.nameTa))}</p>
        {saving > 0 && <p className="pm-combo-saving">{t.comboSaving(formatInr(regular), formatInr(saving))}</p>}
      </div>
      <div className="pm-dish-side">
        {pictures.length > 0 && (
          <div className="pm-dish-photo pm-combo-photo">{pictures.map((path) => <MenuImage key={path} path={path} width={128} height={112} className="" />)}</div>
        )}
        {combo.available
          ? <QuantityControl id={combo.id} name={name} quantity={quantity} onChange={onChange} t={t} />
          : <span className="pm-sold-out">{t.soldOut}</span>}
      </div>
    </li>
  );
});
