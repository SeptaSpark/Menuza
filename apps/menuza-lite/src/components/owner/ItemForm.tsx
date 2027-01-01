import { useId, useState, type FormEvent } from 'react';
import { flushSync } from 'react-dom';
import { PHOTOS } from '../../gallery/photos';
import { useBusiness } from '../../auth/BusinessProvider';
import { errorMessage } from '../../services/api';
import { useApi } from '../../services/ApiProvider';
import type { Category, FoodType, MenuItem, MenuItemInput } from '../../types';
import { changedFields } from '../../utils/changes';
import { validateItem, type FieldErrors, type ItemDraft } from '../../validation';
import { Button } from '../Button';
import { ConfirmDialog, Dialog } from '../Dialog';
import { SelectField, Switch, TextArea, TextField } from '../Field';
import { FOOD_LABELS, FoodMark } from '../FoodMark';
import { ImagePicker, type ImageChange } from '../ImagePicker';
import { useToast } from '../Toast';
import { newItemDraft, toItemDraft } from './itemDraft';
import { ItemPreview } from './ItemPreview';
import { saveWithImages } from './saveWithImages';
import { LeaveGuard } from './LeaveGuard';
import { useFocusInvalid } from './useFocusInvalid';
import { usePictureUrl } from './usePictureUrl';

const FOOD_TYPES: FoodType[] = ['veg', 'non_veg', 'egg'];
const AMOUNTS = [
  { field: 'servingG', label: 'Serving size (g)' }, { field: 'calories', label: 'Calories (kcal)' },
  { field: 'proteinG', label: 'Protein (g)' }, { field: 'carbsG', label: 'Carbs (g)' }, { field: 'fatG', label: 'Fat (g)' },
  { field: 'fibreG', label: 'Fibre (g)' }, { field: 'sodiumMg', label: 'Sodium (mg)' },
] as const;
const EXTRA_FIELDS = ['ingredients', 'allergens', ...AMOUNTS.map(({ field }) => field)] as const;

interface Props {
  businessId: string;
  /** null adds a new dish. */
  item: MenuItem | null;
  categories: Category[];
  defaultCategoryId: string;
  /** A new dish starts on the catering menu only. */
  forCatering?: boolean;
  onSaved: (item: MenuItem) => void;
  onDelete: (item: MenuItem) => Promise<void>;
  onClose: () => void;
}

export function ItemForm({ businessId, item, categories, defaultCategoryId, forCatering = false, onSaved, onDelete, onClose }: Props) {
  const api = useApi();
  const notify = useToast();
  const { catering } = useBusiness().business;
  const twoMenus = catering === 'also';
  const { formRef, focusInvalid } = useFocusInvalid();
  const [initial] = useState<ItemDraft>(() => (item ? toItemDraft(item, catering) : newItemDraft(defaultCategoryId, forCatering)));
  const [draft, setDraft] = useState(initial);
  const [newId] = useState(() => crypto.randomUUID());
  const [picture, setPicture] = useState<ImageChange>(undefined);
  const [errors, setErrors] = useState<FieldErrors<MenuItemInput>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState<'discard' | 'delete' | null>(null);
  const savedUrl = api.images.url(item?.imagePath ?? null);
  const pictureUrl = usePictureUrl(picture, savedUrl);

  const dirty = picture !== undefined || JSON.stringify(draft) !== JSON.stringify(initial);
  const change = (patch: Partial<ItemDraft>) => {
    setDraft((old) => ({ ...old, ...patch }));
    setErrors((old) => {
      const next = { ...old };
      for (const field of Object.keys(patch)) delete next[field as keyof MenuItemInput];
      return next;
    });
  };
  const close = () => {
    if (busy) return;
    if (dirty) setAsking('discard');
    else onClose();
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setFormError(null);
    const checked = validateItem(twoMenus || draft.onMenu ? draft : { ...draft, guestPrice: draft.price });
    if (!checked.ok) {
      setErrors(checked.errors);
      return focusInvalid();
    }
    const field = document.activeElement;
    setBusy(true);
    try {
      const saved = await saveWithImages(api, businessId, async (put) => {
        const imagePath = await put('item', picture, item?.imagePath ?? null);
        if (!item) return api.menu.createItem(businessId, { ...checked.value, imagePath: imagePath ?? null }, newId);
        const { id: _id, businessId: _businessId, position: _position, ...before } = item;
        const changes = { ...changedFields<MenuItemInput>(before, { ...checked.value, imagePath: item.imagePath }), ...(imagePath !== undefined && { imagePath }) };
        return Object.keys(changes).length ? api.menu.updateItem(item.id, changes) : item;
      });
      notify(item ? `${saved.nameEn} saved.` : `${saved.nameEn} added to your ${twoMenus && !saved.onMenu ? 'catering ' : ''}menu.`);
      onSaved(saved);
      onClose();
    } catch (cause) {
      flushSync(() => {
        setFormError(errorMessage(cause));
        setBusy(false);
      });
      // The fields were switched off during the save, which drops the keyboard focus.
      if (document.activeElement === document.body && field instanceof HTMLElement) field.focus();
    }
  };

  return (
    <>
      <Dialog title={item ? 'Edit dish' : 'Add a dish'} onClose={close} className="item-dialog">
        <form ref={formRef} className="stack" noValidate onSubmit={(event) => void submit(event)}>
          <div className="item-form-columns" inert={busy}>
            <div className="stack">
              <div className="form-grid">
                <TextField label="Name in English" value={draft.nameEn} error={errors.nameEn} onChange={(event) => change({ nameEn: event.target.value })} />
                <TextField label="Name in Tamil" optional lang="ta" value={draft.nameTa} error={errors.nameTa} onChange={(event) => change({ nameTa: event.target.value })} />
              </div>
              {twoMenus && <MenusField draft={draft} errors={errors} wasOnMenu={Boolean(item?.onMenu)} onChange={change} />}
              <div className="form-grid">
                {!twoMenus && <TextField label="Price" prefix="₹" inputMode="decimal" autoComplete="off" value={draft.price} error={errors.price} onChange={(event) => change({ price: event.target.value })} />}
                <SelectField label="Category" value={draft.categoryId} error={errors.categoryId} onChange={(event) => change({ categoryId: event.target.value })}>
                  {categories.map((category) => <option key={category.id} value={category.id}>{category.nameEn}{category.enabled ? '' : ' (hidden)'}</option>)}
                </SelectField>
              </div>
              <fieldset className="plain-fieldset">
                <legend className="field-label">Food type</legend>
                <div className="choices">
                  {FOOD_TYPES.map((type) => (
                    <label key={type} className="choice">
                      <input type="radio" name="foodType" aria-label={FOOD_LABELS.en[type]} checked={draft.foodType === type} onChange={() => change({ foodType: type })} />
                      <FoodMark type={type} showLabel />
                    </label>
                  ))}
                </div>
              </fieldset>
              {(draft.onMenu || !twoMenus) && <Switch label="Available now" checked={draft.available} onChange={(available) => change({ available })} />}
              <div className="form-grid">
                <TextArea label="Description in English" optional value={draft.descriptionEn} error={errors.descriptionEn} onChange={(event) => change({ descriptionEn: event.target.value })} />
                <TextArea label="Description in Tamil" optional lang="ta" value={draft.descriptionTa} error={errors.descriptionTa} onChange={(event) => change({ descriptionTa: event.target.value })} />
              </div>
              <p className="field-hint">SeptaMenu does not translate for you. Customers reading in Tamil see your English text where the Tamil is empty.</p>
              <ImagePicker label="Photo" savedUrl={savedUrl} change={picture} onChange={setPicture} library={{ photos: PHOTOS, dishNames: [draft.nameEn, draft.nameTa] }} />
              <ExtraDetails draft={draft} errors={errors} onChange={change} />
            </div>
            <ItemPreview draft={draft} pictureUrl={pictureUrl} />
          </div>
          <div className="dialog-foot">
            {formError && <p className="form-error" role="alert">{formError}</p>}
            {item && <Button variant="quiet" className="btn-quiet-danger" disabled={busy} onClick={() => setAsking('delete')}>Delete</Button>}
            <Button disabled={busy} onClick={close}>Cancel</Button>
            <Button type="submit" variant="primary" busy={busy}>{item ? 'Save dish' : 'Add dish'}</Button>
          </div>
        </form>
      </Dialog>
      <LeaveGuard when={dirty} />
      {asking === 'discard' && (
        <ConfirmDialog title="Close without saving?" confirmLabel="Discard changes" onConfirm={async () => onClose()} onClose={() => setAsking(null)}>
          <p>What you typed for this dish has not been saved.</p>
        </ConfirmDialog>
      )}
      {asking === 'delete' && item && (
        <ConfirmDialog title={`Delete ${item.nameEn}?`} confirmLabel="Delete dish" onConfirm={async () => { await onDelete(item); onClose(); }} onClose={() => setAsking(null)}>
          <p>It will be removed from your menu for good. If it is only finished for today, mark it sold out instead.</p>
          <p>A combo with this dish is hidden from customers until you edit the combo.</p>
        </ConfirmDialog>
      )}
    </>
  );
}

/** For a restaurant that also caters: which of its two menus the dish is on, each with its own price. */
function MenusField({ draft, errors, wasOnMenu, onChange }: ExtraProps & { wasOnMenu: boolean }) {
  const problem = useId();
  const pick = (patch: Partial<ItemDraft>) => onChange({ onMenu: draft.onMenu, ...patch });
  return (
    <fieldset className="plain-fieldset">
      <legend className="field-label">Which menu is it on?</legend>
      <div className="dish-menus">
        <div className="dish-menu">
          <label><input type="checkbox" checked={draft.onMenu} aria-invalid={errors.onMenu ? true : undefined} aria-describedby={errors.onMenu ? problem : undefined} onChange={(event) => pick({ onMenu: event.target.checked })} />Restaurant menu</label>
          {draft.onMenu && <TextField label="Price for one plate" prefix="₹" inputMode="decimal" autoComplete="off" value={draft.price} error={errors.price} onChange={(event) => onChange({ price: event.target.value })} />}
        </div>
        <div className="dish-menu">
          <label><input type="checkbox" checked={draft.onCatering} onChange={(event) => pick({ onCatering: event.target.checked })} />Catering menu</label>
          {draft.onCatering && <TextField label="Price per person" prefix="₹" inputMode="decimal" autoComplete="off" value={draft.guestPrice} error={errors.guestPrice} onChange={(event) => onChange({ guestPrice: event.target.value })} />}
        </div>
      </div>
      {errors.onMenu && <p className="field-error" id={problem}>{errors.onMenu}</p>}
      {wasOnMenu && !draft.onMenu && <p className="field-hint">Restaurant customers will no longer see it. A combo with this dish is hidden until you edit the combo.</p>}
    </fieldset>
  );
}

interface ExtraProps { draft: ItemDraft; errors: FieldErrors<MenuItemInput>; onChange: (patch: Partial<ItemDraft>) => void }

function ExtraDetails({ draft, errors, onChange }: ExtraProps) {
  const [open, setOpen] = useState(false);
  const hasError = EXTRA_FIELDS.some((field) => errors[field]);
  return (
    <details className="extra-details" open={open || hasError} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>Ingredients, allergens and nutrition</summary>
      <div className="stack">
        <p className="field-hint">Fill in only what you are sure of. Empty details are not shown to customers. Give the nutrition for one serving.</p>
        <TextArea label="Ingredients" rows={2} value={draft.ingredients} error={errors.ingredients} onChange={(event) => onChange({ ingredients: event.target.value })} />
        <TextField label="Allergens" hint="For example: dairy, nuts, gluten." value={draft.allergens} error={errors.allergens} onChange={(event) => onChange({ allergens: event.target.value })} />
        <div className="amount-grid">
          {AMOUNTS.map(({ field, label }) => (
            <TextField key={field} label={label} inputMode="decimal" autoComplete="off" value={draft[field]} error={errors[field]} onChange={(event) => onChange({ [field]: event.target.value })} />
          ))}
        </div>
      </div>
    </details>
  );
}
