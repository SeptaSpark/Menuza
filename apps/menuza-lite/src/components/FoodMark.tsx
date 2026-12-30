import type { FoodType, Language } from '../types';

export const FOOD_LABELS: Record<Language, Record<FoodType, string>> = {
  en: { veg: 'Veg', non_veg: 'Non-veg', egg: 'Egg' },
  ta: { veg: 'சைவம்', non_veg: 'அசைவம்', egg: 'முட்டை' },
};

/** The square mark Indian customers know from food packets: green dot, brown triangle, yellow dot. */
export function FoodMark({ type, language = 'en', showLabel = false }: { type: FoodType; language?: Language; showLabel?: boolean }) {
  const label = FOOD_LABELS[language][type];
  return (
    <span className={`food-mark food-${type}`}>
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
        <rect x="1" y="1" width="14" height="14" rx="2" fill="#fff" stroke="currentColor" strokeWidth="1.6" />
        {type === 'non_veg' ? <path d="M8 4.2 12 11.4H4Z" fill="currentColor" /> : <circle cx="8" cy="8" r="3.6" fill="currentColor" />}
      </svg>
      <span className={showLabel ? undefined : 'sr-only'}>{label}</span>
    </span>
  );
}
