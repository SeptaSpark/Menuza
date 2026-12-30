import { useEffect, useId, useRef, useState } from 'react';
import { canConfirm, findProblems, toAdd, type DishProblems, type Draft, type DraftDish, type DraftSection } from '../../menuScan/draft';
import { nameKey, type NewSection } from '../../services/addDishes';
import { errorMessage } from '../../services/api';
import type { Category, FoodType } from '../../types';
import { Button } from '../Button';
import { SelectField, TextField } from '../Field';
import { FOOD_LABELS } from '../FoodMark';

interface Props {
  draft: Draft;
  onChange: (update: (draft: Draft) => Draft) => void;
  categories: Category[];
  /** The names of the dishes on the menu now, as `nameKey` gives them. */
  onMenu: ReadonlySet<string>;
  onAdd: (sections: NewSection[], onAdded: (count: number) => void) => Promise<void>;
  onScanMore: () => void;
}

const dishes = (count: number) => (count === 1 ? '1 dish' : `${count} dishes`);

/** Everything that was read, beside the line of the card it came from. Doubtful lines must be settled before they can be added. */
export function ScanCheck({ draft, onChange, categories, onMenu, onAdd, onScanMore }: Props) {
  const list = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const known = useId();
  const [adding, setAdding] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => title.current?.focus(), []);

  const problems = findProblems(draft, onMenu);
  const isNew = (dish: DraftDish) => !onMenu.has(nameKey(dish.nameEn));
  const chosen = draft.dishes.filter((dish) => dish.include && isNew(dish));
  const noType = chosen.filter((dish) => !dish.foodType).length;
  const unnamed = draft.sections.filter((section) => !section.nameEn.trim() && chosen.some((dish) => dish.sectionId === section.id));
  const toCheck = problems.size + unnamed.length;

  const patchDish = (id: string, patch: Partial<DraftDish>) => onChange((old) => ({ ...old, dishes: old.dishes.map((dish) => (dish.id === id ? { ...dish, ...patch } : dish)) }));
  const patchSection = (id: string, patch: Partial<DraftSection>) => onChange((old) => ({ ...old, sections: old.sections.map((section) => (section.id === id ? { ...section, ...patch } : section)) }));

  // The buttons at the bottom take the focus, so the field used before is remembered.
  const last = useRef<Element | null>(null);
  /** Goes to the next marked field below the one used last, or to the first. */
  const showNext = () => {
    const marked = [...list.current?.querySelectorAll<HTMLElement>('[aria-invalid="true"]') ?? []];
    const here = last.current?.isConnected ? last.current : null;
    const next = marked.find((field) => here && Boolean(here.compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING)) ?? marked[0];
    next?.focus();
    next?.closest('li, .scan-section-names')?.scrollIntoView({ block: 'center' });
  };

  const add = async () => {
    if (toCheck) {
      setError(`Settle the ${toCheck === 1 ? 'one marked place' : `${toCheck} marked places`} first, or untick those dishes.`);
      showNext();
      return;
    }
    setError(null);
    setAdding(0);
    try {
      await onAdd(toAdd(draft, onMenu), setAdding);
    } catch (cause) {
      setError(`${errorMessage(cause)} Dishes marked “On your menu” were added. Press the button again for the rest.`);
      setAdding(null);
    }
  };

  return (
    <div className="stack scan-check" ref={list} onFocus={({ target }) => { if (target.closest('li, .scan-section-names')) last.current = target; }}>
      <section className="card stack" aria-labelledby="scan-check">
        <h2 id="scan-check" ref={title} tabIndex={-1}>Check what was read</h2>
        <p>{dishes(draft.dishes.length)} found. The reader can make mistakes, so compare every name and price with the picture above it. Nothing is on your menu yet.</p>
        {noType > 0 && (
          <div className="scan-types">
            <p>{noType === 1 ? 'For 1 dish the card does not say' : `For ${noType} dishes the card does not say`} if it is veg, non-veg or egg. Set the non-veg and egg ones first.</p>
            <Button onClick={() => onChange((old) => ({ ...old, dishes: old.dishes.map((dish) => (dish.include && isNew(dish) && !dish.foodType ? { ...dish, foodType: 'veg' } : dish)) }))}>Mark the rest as veg</Button>
          </div>
        )}
        <div><Button variant="quiet" onClick={onScanMore}>Scan another page</Button></div>
      </section>
      <datalist id={known}>{categories.map(({ id, nameEn }) => <option key={id} value={nameEn} />)}</datalist>
      {draft.sections.map((section) => {
        const own = draft.dishes.filter((dish) => dish.sectionId === section.id);
        if (!own.length) return null;
        const name = section.nameEn || section.nameTa || 'No name';
        return (
          <section key={section.id} className="card stack" aria-label={name}>
            <div className="form-grid scan-section-names">
              <TextField
                label="Category" list={known} maxLength={60} value={section.nameEn} readOnly={adding !== null} onChange={(event) => patchSection(section.id, { nameEn: event.target.value })}
                error={unnamed.includes(section) ? 'Type the category name in English.' : null}
              />
              <TextField label="Category in Tamil" optional lang="ta" maxLength={60} value={section.nameTa} readOnly={adding !== null} onChange={(event) => patchSection(section.id, { nameTa: event.target.value })} />
            </div>
            <ul className="scan-dishes">
              {own.map((dish) => (
                <DishCheck
                  key={dish.id} dish={dish} sections={draft.sections} problems={problems.get(dish.id) ?? {}} onMenu={!isNew(dish)} locked={adding !== null}
                  onChange={(patch) => patchDish(dish.id, patch)}
                />
              ))}
            </ul>
          </section>
        );
      })}
      <div className="save-bar scan-bar">
        {error && <p className="form-error" role="alert">{error}</p>}
        <p role="status">{adding !== null ? `Adding ${adding} of ${chosen.length}…` : toCheck ? `${toCheck} to check` : chosen.length ? 'All marked places are settled.' : 'No new dishes are ticked.'}</p>
        {toCheck > 0 && adding === null && <Button onClick={showNext}>Next to check</Button>}
        <Button variant="primary" busy={adding !== null} disabled={!chosen.length} onClick={() => void add()}>{chosen.length ? `Add ${dishes(chosen.length)}` : 'Add dishes'}</Button>
      </div>
    </div>
  );
}

interface DishProps { dish: DraftDish; sections: DraftSection[]; problems: DishProblems; onMenu: boolean; locked: boolean; onChange: (patch: Partial<DraftDish>) => void }

function DishCheck({ dish, sections, problems, onMenu, locked, onChange }: DishProps) {
  const name = dish.nameEn || dish.nameTa || 'Dish without a name';
  const doubtful = Object.keys(problems).length > 0;
  const row = useRef<HTMLLIElement>(null);
  return (
    <li ref={row} className={doubtful ? 'scan-doubt' : dish.include && !onMenu ? undefined : 'scan-off'} aria-label={name}>
      <div className="scan-line">
        {dish.picture && <img src={dish.picture} alt={`“${name}” on your card`} />}
        {onMenu ? <span className="badge">On your menu</span> : (
          <label className="check"><input type="checkbox" checked={dish.include} disabled={locked} onChange={(event) => onChange({ include: event.target.checked })} /><span>Add<span className="sr-only"> {name}</span></span></label>
        )}
      </div>
      {dish.include && !onMenu && (
        <div className="scan-fields">
          <TextField label="Name" maxLength={80} value={dish.nameEn} readOnly={locked} error={problems.name} onChange={(event) => onChange({ nameEn: event.target.value, nameSure: true })} />
          <TextField label="Tamil name" optional lang="ta" maxLength={80} value={dish.nameTa} readOnly={locked} onChange={(event) => onChange({ nameTa: event.target.value })} />
          <TextField label="Price" prefix="₹" inputMode="decimal" autoComplete="off" value={dish.price} readOnly={locked} error={problems.price} onChange={(event) => onChange({ price: event.target.value, priceSure: true })} />
          <SelectField label="Food type" value={dish.foodType ?? ''} disabled={locked} error={problems.foodType} onChange={(event) => onChange({ foodType: toFoodType(event.target.value) })}>
            {!dish.foodType && <option value="">Choose</option>}
            {Object.entries(FOOD_LABELS.en).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </SelectField>
          {sections.length > 1 && (
            <SelectField label="Category" value={dish.sectionId} disabled={locked} onChange={(event) => onChange({ sectionId: event.target.value })}>
              {sections.map((section) => <option key={section.id} value={section.id}>{section.nameEn || section.nameTa}</option>)}
            </SelectField>
          )}
          {problems.price && !dish.priceSure && dish.otherPrice && dish.price && (
            <div className="scan-choice" role="group" aria-label={`Price of ${name}`}>
              {[dish.price, dish.otherPrice].map((price) => (
                <Button
                  key={price} aria-label={`${name} is ₹${price}`}
                  onClick={() => {
                    onChange({ price, priceSure: true });
                    row.current?.querySelector<HTMLElement>('input[inputmode="decimal"]')?.focus({ preventScroll: true });
                  }}
                >₹{price}</Button>
              ))}
            </div>
          )}
          {canConfirm(dish, problems) && !(dish.nameSure && dish.otherPrice) && (
            <Button
              className="scan-right" aria-label={`${name}, ₹${dish.price}: this is right`}
              onClick={() => {
                onChange({ nameSure: true, priceSure: true });
                // The button goes away, and the keyboard focus must not go with it.
                row.current?.querySelector<HTMLElement>('input:not([type="checkbox"])')?.focus({ preventScroll: true });
              }}
            >This is right</Button>
          )}
        </div>
      )}
    </li>
  );
}

const toFoodType = (value: string): FoodType | null => (value === 'veg' || value === 'non_veg' || value === 'egg' ? value : null);
