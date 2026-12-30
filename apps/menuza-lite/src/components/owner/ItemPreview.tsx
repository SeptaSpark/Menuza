import { useState } from 'react';
import type { Language } from '../../types';
import { localized, localizedLang } from '../../utils/localized';
import { formatInr } from '../../utils/money';
import { parsePrice, type ItemDraft } from '../../validation';
import { FoodMark } from '../FoodMark';

/** How the dish being typed will read on the customer's menu. */
export function ItemPreview({ draft, pictureUrl }: { draft: ItemDraft; pictureUrl: string | null }) {
  const [language, setLanguage] = useState<Language>('en');
  const price = parsePrice(draft.onMenu ? draft.price : draft.guestPrice);
  const description = localized(language, draft.descriptionEn, draft.descriptionTa);
  return (
    <section className="item-preview" aria-label="Preview">
      <div className="item-preview-head">
        <span className="field-label">What customers see</span>
        <span className="segmented" role="group" aria-label="Preview language">
          <button type="button" aria-pressed={language === 'en'} onClick={() => setLanguage('en')}>English</button>
          <button type="button" lang="ta" aria-pressed={language === 'ta'} onClick={() => setLanguage('ta')}>தமிழ்</button>
        </span>
      </div>
      <div className="item-preview-dish">
        <div>
          <FoodMark type={draft.foodType} language={language} showLabel />
          <p className="item-preview-name" lang={localizedLang(language, draft.nameTa)}>{localized(language, draft.nameEn, draft.nameTa) || 'Dish name'}</p>
          <p>{price === null ? '₹ –' : formatInr(price)}{!draft.onMenu && (language === 'ta' ? <span lang="ta"> ஒருவருக்கு</span> : ' per person')}</p>
          {description && <p className="muted" lang={localizedLang(language, draft.descriptionTa)}>{description}</p>}
          {!draft.available && <span className="badge badge-off" lang={language}>{language === 'ta' ? 'தீர்ந்துவிட்டது' : 'Sold out'}</span>}
        </div>
        {pictureUrl && <img src={pictureUrl} alt="" />}
      </div>
      {language === 'ta' && !draft.nameTa.trim() && <p className="field-hint">No Tamil name yet, so the English name is shown.</p>}
    </section>
  );
}
