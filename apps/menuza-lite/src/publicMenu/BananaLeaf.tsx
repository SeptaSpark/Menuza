import type { Language } from '../types';
import type { Offer } from '../utils/catering';
import { localized, localizedLang } from '../utils/localized';
import type { CateringStrings } from './cateringStrings';
import { layLeaf, RATIO } from './leafLayout';
import { MenuImage } from './MenuImage';

const OUTLINE = 'M8 26Q6 14 24 13L236 6Q338 6 384 106Q340 208 238 210L24 204Q6 203 8 190Z';
const VEINS = Array.from({ length: 44 }, (_, index) => {
  const x = index * 9 - 6;
  return { odd: index % 2 === 1, path: `M${x} 107Q${x + 16} 60 ${x + 34} 0M${x} 107Q${x + 16} 156 ${x + 34} 216` };
});

function LeafDrawing() {
  return (
    <svg className="ct-leaf-art" viewBox="0 0 390 216" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="ct-green" x2="0" y2="1">
          <stop offset="0" stopColor="#5d9c3c" /><stop offset="0.47" stopColor="#3e7f2c" /><stop offset="0.53" stopColor="#4f9136" /><stop offset="1" stopColor="#2d6a22" />
        </linearGradient>
        <clipPath id="ct-edge"><path d={OUTLINE} /></clipPath>
      </defs>
      <path d={OUTLINE} fill="url(#ct-green)" />
      <g clipPath="url(#ct-edge)" fill="none">
        {VEINS.map(({ odd, path }) => <path key={path} d={path} stroke={odd ? '#7fb95a' : '#27601c'} strokeOpacity="0.38" strokeWidth="1.1" />)}
        <path d="M0 107Q200 103 386 106" stroke="#b9d98a" strokeWidth="5" />
        <path d="M0 109.5Q200 106 386 107" stroke="#6e9e45" strokeWidth="1.2" />
      </g>
    </svg>
  );
}

interface Props { dishes: Offer[]; language: Language; t: CateringStrings; onRemove?: (id: string) => void; /** Dishes of a package, which stay as long as it does. */ fixed?: readonly string[] }

/** The chosen dishes as they would be served. With `onRemove` a tap takes one off; without it the leaf is only a picture. */
export function BananaLeaf({ dishes, language, t, onRemove, fixed = [] }: Props) {
  const { served, left } = layLeaf(dishes);
  return (
    <section className="ct-table" aria-label={t.leafLabel}>
      <div className="ct-leaf" style={{ aspectRatio: RATIO }}>
        <LeafDrawing />
        {served.map(({ dish, x, y, size }) => {
          const name = localized(language, dish.nameEn, dish.nameTa);
          const lang = localizedLang(language, dish.nameTa);
          const place = { left: `${x}%`, top: `${y}%`, width: `${size}%` };
          const food = <MenuImage path={dish.imagePath} width={80} height={80} className="ct-food" eager fallback={<span className="ct-food ct-no-photo" lang={lang} aria-hidden="true"><b>{name}</b><i>{[...name][0]}</i></span>} />;
          return onRemove && !fixed.includes(dish.id)
            ? <button key={dish.id} type="button" className="ct-serving" style={place} title={name} aria-label={t.takeOff(name)} onClick={() => onRemove(dish.id)}>{food}<span className="ct-off" aria-hidden="true">×</span></button>
            : <span key={dish.id} className="ct-serving" style={place} title={name}>{food}</span>;
        })}
        {!dishes.length && <p className="ct-leaf-empty">{t.leafEmpty}</p>}
        {left > 0 && <span className="ct-leaf-more">{t.more(left)}</span>}
      </div>
    </section>
  );
}
