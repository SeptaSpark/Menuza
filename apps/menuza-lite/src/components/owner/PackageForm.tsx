import { useState, type FormEvent } from 'react';
import { errorMessage } from '../../services/api';
import { useApi } from '../../services/ApiProvider';
import type { CateringMode, CateringPackage, Category, MenuItem } from '../../types';
import { PACKAGE_MAX, ratePerPerson } from '../../utils/catering';
import { changedFields } from '../../utils/changes';
import { formatInr, sumTotals } from '../../utils/money';
import { parsePrice, validatePackage, type FieldErrors, type PackageDraft } from '../../validation';
import { Button } from '../Button';
import { ConfirmDialog, Dialog } from '../Dialog';
import { TextArea, TextField } from '../Field';
import { FoodMark } from '../FoodMark';
import { useToast } from '../Toast';
import { LeaveGuard } from './LeaveGuard';
import { dishes as countOf } from './plural';
import { useFocusInvalid } from './useFocusInvalid';

interface Props {
  businessId: string;
  mode: CateringMode;
  /** null adds a new package. */
  pack: CateringPackage | null;
  categories: Category[];
  /** The dishes on the catering menu. */
  items: MenuItem[];
  onSaved: (pack: CateringPackage) => void;
  onDelete: () => void;
  onClose: () => void;
}

export function PackageForm({ businessId, mode, pack, categories, items, onSaved, onDelete, onClose }: Props) {
  const api = useApi();
  const notify = useToast();
  const { formRef, focusInvalid } = useFocusInvalid();
  // Dishes that left the catering menu are left out here; saving then repairs the package.
  const [initial] = useState<PackageDraft>(() => (pack
    ? { nameEn: pack.nameEn, nameTa: pack.nameTa, aboutEn: pack.aboutEn, aboutTa: pack.aboutTa, price: String(pack.price), itemIds: pack.itemIds.filter((id) => items.some((item) => item.id === id)), enabled: pack.enabled }
    : { nameEn: '', nameTa: '', aboutEn: '', aboutTa: '', price: '', itemIds: [], enabled: true }));
  const [draft, setDraft] = useState(initial);
  const [newId] = useState(() => crypto.randomUUID());
  const [errors, setErrors] = useState<FieldErrors<PackageDraft>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial);

  const change = (patch: Partial<PackageDraft>) => {
    setDraft((old) => ({ ...old, ...patch }));
    setErrors((old) => Object.fromEntries(Object.entries(old).filter(([field]) => !(field in patch))));
  };
  const close = () => {
    if (busy) return;
    if (dirty) setAsking(true);
    else onClose();
  };
  const pick = (id: string, on: boolean) => {
    const chosen = new Set(draft.itemIds);
    if (on) chosen.add(id);
    else chosen.delete(id);
    // In the order of the menu, so that a customer reads them from tiffin to sweets.
    change({ itemIds: categories.flatMap((category) => items.filter((item) => item.categoryId === category.id && chosen.has(item.id)).map((item) => item.id)) });
  };

  const separately = sumTotals(items.filter((item) => draft.itemIds.includes(item.id)).map((item) => ratePerPerson(mode, item) ?? 0));
  const price = parsePrice(draft.price);
  const priceHint = draft.itemIds.length < 2 ? 'What one person pays for all the dishes together.'
    : price === null ? `Chosen one by one, these dishes cost ${formatInr(separately)} per person.`
      : price < separately ? `Chosen one by one: ${formatInr(separately)}. Customers save ${formatInr(separately - price)} per person.`
        : `Chosen one by one: ${formatInr(separately)}. This package does not save customers anything.`;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setFormError(null);
    const checked = validatePackage(draft);
    if (!checked.ok) {
      setErrors(checked.errors);
      return focusInvalid();
    }
    setBusy(true);
    try {
      const { enabled: _shown, ...value } = checked.value;
      const save = async () => {
        if (!pack) return api.menu.createPackage(businessId, checked.value, newId);
        const changes = changedFields<Partial<CateringPackage>>(pack, value);
        return Object.keys(changes).length ? api.menu.updatePackage(pack.id, changes) : pack;
      };
      const saved = await save();
      notify(pack ? `${saved.nameEn} saved.` : `${saved.nameEn} added.`);
      onSaved(saved);
      onClose();
    } catch (cause) {
      setFormError(errorMessage(cause));
      setBusy(false);
    }
  };

  return (
    <>
      <Dialog title={pack ? 'Edit package' : 'Add a package'} onClose={close}>
        <form ref={formRef} className="stack" noValidate onSubmit={(event) => void submit(event)}>
          <div className="form-grid">
            <TextField label="Name in English" placeholder="Silver, Gold, Wedding lunch…" value={draft.nameEn} error={errors.nameEn} onChange={(event) => change({ nameEn: event.target.value })} />
            <TextField label="Name in Tamil" optional lang="ta" value={draft.nameTa} error={errors.nameTa} onChange={(event) => change({ nameTa: event.target.value })} />
          </div>
          <div className="form-grid">
            <TextArea label="Description in English" optional rows={2} value={draft.aboutEn} error={errors.aboutEn} onChange={(event) => change({ aboutEn: event.target.value })} />
            <TextArea label="Description in Tamil" optional lang="ta" rows={2} value={draft.aboutTa} error={errors.aboutTa} onChange={(event) => change({ aboutTa: event.target.value })} />
          </div>
          <fieldset className="plain-fieldset">
            <legend className="field-label">Dishes in this package</legend>
            <p className="field-hint" role="status">{draft.itemIds.length ? `${countOf(draft.itemIds.length)} chosen.` : 'Tick every dish that one person gets.'}</p>
            {errors.itemIds && <p className="field-error" id="package-dishes-error">{errors.itemIds}</p>}
            <div className="package-dishes">
              {categories.map((category) => {
                const rows = items.filter((item) => item.categoryId === category.id);
                if (!rows.length) return null;
                return (
                  <div key={category.id} role="group" aria-label={category.nameEn}>
                    <p className="package-category">{category.nameEn}{!category.enabled && <span className="badge badge-off">Hidden from menu</span>}</p>
                    {rows.map((item) => {
                      const on = draft.itemIds.includes(item.id);
                      return (
                        <label key={item.id}>
                          <input
                            type="checkbox" aria-label={item.nameEn} checked={on} disabled={!on && draft.itemIds.length >= PACKAGE_MAX}
                            aria-invalid={errors.itemIds ? true : undefined} aria-describedby={errors.itemIds ? 'package-dishes-error' : undefined} onChange={(event) => pick(item.id, event.target.checked)}
                          />
                          <FoodMark type={item.foodType} /><span>{item.nameEn}</span><span className="muted">{formatInr(ratePerPerson(mode, item) ?? 0)}</span>
                        </label>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </fieldset>
          <TextField label="Price per person" prefix="₹" inputMode="decimal" autoComplete="off" hint={priceHint} value={draft.price} error={errors.price} onChange={(event) => change({ price: event.target.value })} />
          <div className="dialog-foot">
            {formError && <p className="form-error" role="alert">{formError}</p>}
            {pack && <Button variant="quiet" className="btn-quiet-danger" disabled={busy} onClick={onDelete}>Delete</Button>}
            <Button disabled={busy} onClick={close}>Cancel</Button>
            <Button type="submit" variant="primary" busy={busy}>{pack ? 'Save package' : 'Add package'}</Button>
          </div>
        </form>
      </Dialog>
      <LeaveGuard when={dirty} />
      {asking && (
        <ConfirmDialog title="Close without saving?" confirmLabel="Discard changes" onConfirm={async () => onClose()} onClose={() => setAsking(false)}>
          <p>What you changed in this package has not been saved.</p>
        </ConfirmDialog>
      )}
    </>
  );
}
