import { useState, type FormEvent } from 'react';
import { errorMessage } from '../../services/api';
import { useApi } from '../../services/ApiProvider';
import type { Category, Combo, MenuItem } from '../../types';
import { changedFields } from '../../utils/changes';
import { COMBO_MAX, countIds, regularPrice } from '../../utils/combo';
import { formatInr } from '../../utils/money';
import { parsePrice, validateCombo, type ComboDraft, type FieldErrors } from '../../validation';
import { Button } from '../Button';
import { ConfirmDialog, Dialog } from '../Dialog';
import { SelectField, TextField } from '../Field';
import { useToast } from '../Toast';
import { LeaveGuard } from './LeaveGuard';
import { useFocusInvalid } from './useFocusInvalid';

interface Props {
  businessId: string;
  /** null adds a new combo. */
  combo: Combo | null;
  categories: Category[];
  items: MenuItem[];
  onSaved: (combo: Combo) => void;
  onDelete: () => void;
  onClose: () => void;
}

export function ComboForm({ businessId, combo, categories, items, onSaved, onDelete, onClose }: Props) {
  const api = useApi();
  const notify = useToast();
  const { formRef, focusInvalid } = useFocusInvalid();
  // Dishes deleted since are left out here; saving then repairs the combo.
  const [initial] = useState<ComboDraft>(() => (combo
    ? { nameEn: combo.nameEn, nameTa: combo.nameTa, price: String(combo.price), itemIds: combo.itemIds.filter((id) => items.some((item) => item.id === id)), enabled: combo.enabled }
    : { nameEn: '', nameTa: '', price: '', itemIds: [], enabled: true }));
  const [draft, setDraft] = useState(initial);
  /** Chosen in the list but not added yet. */
  const [picked, setPicked] = useState('');
  const [newId] = useState(() => crypto.randomUUID());
  const [errors, setErrors] = useState<FieldErrors<ComboDraft>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const dirty = picked !== '' || JSON.stringify(draft) !== JSON.stringify(initial);

  const change = (patch: Partial<ComboDraft>) => {
    setDraft((old) => ({ ...old, ...patch }));
    setErrors((old) => Object.fromEntries(Object.entries(old).filter(([field]) => !(field in patch))));
  };
  const close = () => {
    if (busy) return;
    if (dirty) setAsking(true);
    else onClose();
  };

  const nameOf = (id: string) => items.find((item) => item.id === id)?.nameEn ?? '';
  const chosen = draft.itemIds.flatMap((id) => items.find((item) => item.id === id) ?? []);
  const full = draft.itemIds.length >= COMBO_MAX;
  const dishError = (itemIds: string) => setErrors((old) => ({ ...old, itemIds }));
  // The buttons stay enabled and explain themselves, because a disabled one loses the keyboard focus.
  const add = (id: string) => {
    if (full) return dishError(`Use at most ${COMBO_MAX} dishes.`);
    change({ itemIds: [...draft.itemIds, id] });
  };
  const addPicked = () => {
    if (!picked) return dishError('Choose a dish first.');
    add(picked);
    if (!full) setPicked('');
  };
  const removeOne = (id: string) => {
    change({ itemIds: draft.itemIds.filter((_, index) => index !== draft.itemIds.lastIndexOf(id)) });
    // Its row goes away with the last one, and the focus with it.
    if (draft.itemIds.filter((other) => other === id).length === 1) formRef.current?.querySelector('select')?.focus();
  };

  const separately = regularPrice(chosen);
  const price = parsePrice(draft.price);
  const priceHint = chosen.length < 2 ? 'What customers pay for all the dishes together.'
    : price === null ? `Bought separately, these dishes cost ${formatInr(separately)}.`
      : price < separately ? `Bought separately: ${formatInr(separately)}. Customers save ${formatInr(separately - price)}.`
        : `Bought separately: ${formatInr(separately)}. This combo does not save customers anything.`;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setFormError(null);
    if (picked) {
      dishError(`${nameOf(picked)} is chosen but not added. Press “Add to combo”, or set the list back to “Choose a dish”.`);
      return focusInvalid();
    }
    const checked = validateCombo(draft);
    if (!checked.ok) {
      setErrors(checked.errors);
      return focusInvalid();
    }
    setErrors({});
    setBusy(true);
    try {
      const { enabled: _shown, ...value } = checked.value;
      const save = async () => {
        if (!combo) return api.menu.createCombo(businessId, checked.value, newId);
        const changes = changedFields<Partial<Combo>>(combo, value);
        return Object.keys(changes).length ? api.menu.updateCombo(combo.id, changes) : combo;
      };
      const saved = await save();
      notify(combo ? `${saved.nameEn} saved.` : `${saved.nameEn} added.`);
      onSaved(saved);
      onClose();
    } catch (cause) {
      setFormError(errorMessage(cause));
      setBusy(false);
    }
  };

  return (
    <>
      <Dialog title={combo ? 'Edit combo' : 'Add a combo'} onClose={close}>
        <form ref={formRef} className="stack" noValidate onSubmit={(event) => void submit(event)}>
          <TextField label="Name in English" hint="Like Lunch Combo or Family Feast." value={draft.nameEn} error={errors.nameEn} onChange={(event) => change({ nameEn: event.target.value })} />
          <TextField label="Name in Tamil" optional lang="ta" hint="If this is empty, customers see the English name." value={draft.nameTa} error={errors.nameTa} onChange={(event) => change({ nameTa: event.target.value })} />
          <div className="combo-add">
            <SelectField label="Dishes in this combo" hint="Add a dish twice to serve two of it." error={errors.itemIds} value={picked} onChange={(event) => { setPicked(event.target.value); setErrors(({ itemIds: _old, ...rest }) => rest); }}>
              <option value="">Choose a dish</option>
              {categories.map((category) => (
                <optgroup key={category.id} label={category.enabled ? category.nameEn : `${category.nameEn} (hidden from customers)`}>
                  {items.filter((item) => item.categoryId === category.id).map((item) => <option key={item.id} value={item.id}>{item.nameEn}, {formatInr(item.price)}</option>)}
                </optgroup>
              ))}
            </SelectField>
            <Button onClick={addPicked}>Add to combo</Button>
          </div>
          {draft.itemIds.length > 0 && (
            <ul className="combo-chosen" aria-label="Dishes added">
              {countIds(draft.itemIds).map(([id, count]) => (
                <li key={id}>
                  <span>{nameOf(id)}</span>
                  <span className="combo-count">
                    <button type="button" className="icon-btn" aria-label={`One less ${nameOf(id)}`} onClick={() => removeOne(id)}>−</button>
                    <span aria-live="polite">{count}</span>
                    <button type="button" className="icon-btn" aria-label={`One more ${nameOf(id)}`} onClick={() => add(id)}>+</button>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <TextField label="Combo price" prefix="₹" inputMode="decimal" autoComplete="off" hint={priceHint} value={draft.price} error={errors.price} onChange={(event) => change({ price: event.target.value })} />
          <div className="dialog-foot">
            {formError && <p className="form-error" role="alert">{formError}</p>}
            {combo && <Button variant="quiet" className="btn-quiet-danger" disabled={busy} onClick={onDelete}>Delete</Button>}
            <Button disabled={busy} onClick={close}>Cancel</Button>
            <Button type="submit" variant="primary" busy={busy}>{combo ? 'Save' : 'Add combo'}</Button>
          </div>
        </form>
      </Dialog>
      <LeaveGuard when={dirty} />
      {asking && (
        <ConfirmDialog title="Close without saving?" confirmLabel="Discard changes" onConfirm={async () => onClose()} onClose={() => setAsking(false)}>
          <p>What you changed in this combo has not been saved.</p>
        </ConfirmDialog>
      )}
    </>
  );
}
