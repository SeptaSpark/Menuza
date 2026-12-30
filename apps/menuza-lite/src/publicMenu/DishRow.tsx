import { memo } from 'react';
import { FoodMark } from '../components/FoodMark';
import type { Language, PublicItem } from '../types';
import { localized, localizedLang } from '../utils/localized';
import { formatInr } from '../utils/money';
import { ChevronIcon } from './Icons';
import { MenuImage } from './MenuImage';
import { QuantityControl } from './QuantityControl';
import { STRINGS } from './strings';

interface Props {
  item: PublicItem;
  language: Language;
  quantity: number;
  onOpen: (id: string) => void;
  onChange: (id: string, by: number) => void;
}

/** One line of the menu, in both the list and the book. Memoised: a cart tap redraws one dish, not all of them. */
export const DishRow = memo(function DishRow({ item, language, quantity, onOpen, onChange }: Props) {
  const t = STRINGS[language];
  const name = localized(language, item.nameEn, item.nameTa);
  const hasNutrition = [item.calories, item.proteinG, item.carbsG, item.fatG, item.fibreG, item.sodiumMg].some((value) => value !== null);
  const hasMore = hasNutrition || item.servingG !== null || Boolean(item.ingredients.trim() || item.allergens.trim());
  const description = localized(language, item.descriptionEn, item.descriptionTa);
  return (
    <li className={`pm-dish ${item.available ? '' : 'pm-dish-off'}`}>
      <div className="pm-dish-text">
        <FoodMark type={item.foodType} language={language} />
        <h3 lang={localizedLang(language, item.nameTa)}>
          <button type="button" className="pm-dish-open" aria-haspopup="dialog" onClick={() => onOpen(item.id)}>{name}</button>
        </h3>
        <strong className="pm-price">{formatInr(item.price)}</strong>
        {description && <p lang={localizedLang(language, item.descriptionTa)}>{description}</p>}
        {/* The whole row opens the details, so this is a sign and not another button. */}
        {hasMore && (
          <p className="pm-dish-more">
            {item.calories !== null && <span>{item.calories} kcal</span>}
            <span aria-hidden="true">{hasNutrition ? t.nutrition : t.details}<ChevronIcon /></span>
          </p>
        )}
      </div>
      <div className="pm-dish-side">
        <MenuImage path={item.imagePath} width={128} height={112} className="pm-dish-photo" />
        {item.available
          ? <QuantityControl id={item.id} name={name} quantity={quantity} onChange={onChange} t={t} />
          : <span className="pm-sold-out">{t.soldOut}</span>}
      </div>
    </li>
  );
});
