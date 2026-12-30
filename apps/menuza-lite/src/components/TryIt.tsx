import { useId, useState } from 'react';
import biryani from '../gallery/photos/chicken-biryani.webp?url&no-inline';
import { formatInr } from '../utils/money';
import { FoodMark } from './FoodMark';

const START = '260';

/** One dish an owner can change, beside what a customer sees of it. Nothing is saved. */
export function TryIt() {
  const id = useId();
  const [price, setPrice] = useState(START);
  const [soldOut, setSoldOut] = useState(false);
  const [tamil, setTamil] = useState(false);
  const shown = Number(price || START);
  return (
    <div className="try">
      <div className="try-controls">
        <div className="field">
          <label htmlFor={`${id}-price`}>Price in rupees</label>
          <input id={`${id}-price`} className="input" inputMode="numeric" value={price} onChange={(event) => setPrice(event.target.value.replace(/\D/g, '').slice(0, 4))} onBlur={() => { if (!Number(price)) setPrice(START); }} />
        </div>
        <label className="try-switch"><span>Sold out today</span><input type="checkbox" role="switch" checked={soldOut} onChange={(event) => setSoldOut(event.target.checked)} /></label>
        <label className="try-switch"><span>Customer reads Tamil</span><input type="checkbox" role="switch" checked={tamil} onChange={(event) => setTamil(event.target.checked)} /></label>
      </div>
      <figure className={`try-dish ${soldOut ? 'try-sold-out' : ''}`}>
        <img src={biryani} alt="" width={1000} height={750} loading="lazy" />
        <figcaption aria-live="polite">
          <strong lang={tamil ? 'ta' : 'en'}><FoodMark type="non_veg" />{tamil ? 'சிக்கன் பிரியாணி' : 'Chicken Biryani'}</strong>
          <b>{formatInr(shown)}</b>
          <span lang={tamil ? 'ta' : 'en'}>{soldOut ? (tamil ? 'தீர்ந்துவிட்டது' : 'Sold out') : tamil ? 'சீரக சம்பா அரிசி, கோழி, வெங்காய பச்சடி' : 'Seeraga samba rice, tender chicken, onion raita'}</span>
        </figcaption>
      </figure>
    </div>
  );
}
