import biryani from '../gallery/photos/chicken-biryani.webp?url&no-inline';
import dosa from '../gallery/photos/masala-dosa.webp?url&no-inline';
import coffee from '../gallery/photos/filter-coffee.webp?url&no-inline';
import type { FoodType } from '../types';
import { formatInr } from '../utils/money';
import { FoodMark } from './FoodMark';

const SAMPLE: { en: string; ta: string; price: number; type: FoodType; picture: string }[] = [
  { en: 'Masala Dosa', ta: 'மசாலா தோசை', price: 110, type: 'veg', picture: dosa },
  { en: 'Chicken Biryani', ta: 'சிக்கன் பிரியாணி', price: 260, type: 'non_veg', picture: biryani },
  { en: 'Filter Coffee', ta: 'ஃபில்டர் காபி', price: 55, type: 'veg', picture: coffee },
];

/** A drawing of a menu on a phone, for the pages that introduce SeptaMenu. */
export function SamplePhone() {
  return (
    <div className="sample-phone" role="img" aria-label="A sample menu on a phone, with dish pictures, names in English and Tamil, and prices">
      <div className="sample-head"><b>Your restaurant</b><span>Table T01</span></div>
      <div className="sample-tabs"><b>Tiffin</b><span>Biryani</span><span>Beverages</span></div>
      {SAMPLE.map((dish) => (
        <div className="sample-dish" key={dish.en}>
          <div><strong><FoodMark type={dish.type} />{dish.en}</strong><span lang="ta">{dish.ta}</span><b>{formatInr(dish.price)}</b></div>
          <img src={dish.picture} alt="" width={104} height={84} loading="lazy" />
        </div>
      ))}
      <div className="sample-order"><span>2 items</span><b>View order</b></div>
    </div>
  );
}
