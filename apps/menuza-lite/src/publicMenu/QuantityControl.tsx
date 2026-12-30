import { useEffect, useRef } from 'react';
import type { Strings } from './strings';
import { MinusIcon, PlusIcon } from './Icons';
import { QUANTITY_MAX } from './useCart';

interface Props {
  id: string;
  name: string;
  quantity: number;
  onChange: (id: string, by: number) => void;
  t: Strings;
  addLabel?: string;
}

/** "Add" until there is one, then − n +. */
export function QuantityControl({ id, name, quantity, onChange, t, addLabel = t.add }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const pressed = useRef(false);
  const chosen = quantity > 0;

  // Swapping the buttons removes the one just pressed; keyboard users must not lose their place.
  useEffect(() => {
    if (pressed.current) box.current?.querySelector<HTMLButtonElement>('[data-plus]')?.focus({ preventScroll: true });
    pressed.current = false;
  }, [chosen]);

  const change = (by: number) => {
    pressed.current = quantity === 0 || quantity + by === 0;
    onChange(id, by);
  };

  return (
    <div className="pm-quantity" ref={box}>
      {chosen ? (
        <div className="pm-stepper" role="group" aria-label={t.inOrder(quantity, name)}>
          <button type="button" aria-label={t.oneLess(name)} onClick={() => change(-1)}><MinusIcon /></button>
          <span aria-live="polite">{quantity}</span>
          <button type="button" data-plus aria-label={t.oneMore(name)} disabled={quantity >= QUANTITY_MAX} onClick={() => change(1)}><PlusIcon /></button>
        </div>
      ) : (
        <button type="button" data-plus className="pm-add" aria-label={t.addNamed(name)} onClick={() => change(1)}>{addLabel}<PlusIcon /></button>
      )}
    </div>
  );
}
