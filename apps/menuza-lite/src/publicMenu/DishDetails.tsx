import { Dialog } from '../components/Dialog';
import { FoodMark } from '../components/FoodMark';
import type { Language, PublicItem } from '../types';
import { localized, localizedLang } from '../utils/localized';
import { formatInr } from '../utils/money';
import { MenuImage } from './MenuImage';
import { QuantityControl } from './QuantityControl';
import { STRINGS } from './strings';

interface Props { item: PublicItem; language: Language; quantity: number; onChange: (id: string, by: number) => void; onClose: () => void }

export function DishDetails({ item, language, quantity, onChange, onClose }: Props) {
  const t = STRINGS[language];
  const name = localized(language, item.nameEn, item.nameTa);
  const description = localized(language, item.descriptionEn, item.descriptionTa);
  const nutrition = [
    [t.calories, item.calories, 'kcal'], [t.protein, item.proteinG, 'g'],
    [t.carbs, item.carbsG, 'g'], [t.fat, item.fatG, 'g'], [t.fibre, item.fibreG, 'g'], [t.sodium, item.sodiumMg, 'mg'],
  ] as const;
  const known = nutrition.filter(([, value]) => value !== null);
  return (
    <div lang={localizedLang(language, item.nameTa)}>
      <Dialog title={name} variant="sheet" closeLabel={t.close} onClose={onClose} className="pm-sheet">
        <div className="pm-details" lang={language}>
          <MenuImage path={item.imagePath} width={600} height={400} className="pm-details-photo" eager />
          <p className="pm-details-meta"><FoodMark type={item.foodType} language={language} showLabel /></p>
          {description && <p className="pm-details-about" lang={localizedLang(language, item.descriptionTa)}>{description}</p>}
          <dl className="pm-facts">
            {item.ingredients.trim() && <div><dt>{t.ingredients}</dt><dd lang="en">{item.ingredients}</dd></div>}
            {item.allergens.trim() && <div><dt>{t.allergens}</dt><dd lang="en">{item.allergens}</dd></div>}
            {item.servingG !== null && !known.length && <div><dt>{t.serving}</dt><dd>{item.servingG} g</dd></div>}
          </dl>
          {!item.allergens.trim() && <p className="pm-hint">{t.askAllergies}</p>}
          {known.length > 0 && (
            <section>
              <h3>{item.servingG === null ? t.nutritionServing : t.nutritionFor(item.servingG)}</h3>
              <dl className="pm-nutrition">
                {known.map(([label, value, unit]) => <div key={label}><dt>{label}</dt><dd>{value} {unit}</dd></div>)}
              </dl>
              {item.calories !== null && <p className="pm-hint">{t.dailyEnergy}</p>}
            </section>
          )}
          <div className="pm-sheet-foot pm-details-foot">
            <strong className="pm-price">{formatInr(item.price)}</strong>
            {item.available
              ? <QuantityControl id={item.id} name={name} quantity={quantity} onChange={onChange} t={t} addLabel={t.addToOrder} />
              : <span className="pm-sold-out">{t.soldOut}</span>}
          </div>
        </div>
      </Dialog>
    </div>
  );
}
