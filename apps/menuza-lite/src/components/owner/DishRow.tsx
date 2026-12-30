import { useApi } from '../../services/ApiProvider';
import type { MenuItem } from '../../types';
import { Button } from '../Button';
import { Switch } from '../Field';
import { FoodMark } from '../FoodMark';
import { MoveButtons } from './MoveButtons';
import { PriceEditor } from './PriceEditor';

interface Props {
  item: MenuItem;
  availabilityBusy: boolean;
  /** Left out while a filter hides some dishes, because the real order is not visible then. */
  move?: { index: number; count: number; onMove: (step: -1 | 1) => void };
  onPrice: (price: number) => Promise<void>;
  onAvailable: (available: boolean) => void;
  onEdit: () => void;
}

export function DishRow({ item, availabilityBusy, move, onPrice, onAvailable, onEdit }: Props) {
  const picture = useApi().images.url(item.imagePath);
  return (
    <li className={`dish-row ${item.available ? '' : 'dish-sold-out'}`}>
      <div className="dish-main">
        {picture && <img className="dish-picture" src={picture} alt="" loading="lazy" />}
        <div className="dish-name">
          <span className="dish-title"><FoodMark type={item.foodType} /><strong>{item.nameEn}</strong></span>
          {item.nameTa ? <span className="muted" lang="ta">{item.nameTa}</span> : <span className="dish-no-tamil">No Tamil name</span>}
        </div>
        <PriceEditor dish={item.nameEn} price={item.price} onSave={onPrice} />
      </div>
      <div className="dish-actions">
        <span className="dish-available">
          <Switch hideLabel label={`${item.nameEn} is available`} checked={item.available} disabled={availabilityBusy} onChange={onAvailable} />
          <span aria-hidden="true">{item.available ? 'Available' : 'Sold out'}</span>
        </span>
        {move && <MoveButtons name={item.nameEn} {...move} />}
        <Button variant="quiet" aria-label={`Edit ${item.nameEn}`} onClick={onEdit}>Edit</Button>
      </div>
    </li>
  );
}
