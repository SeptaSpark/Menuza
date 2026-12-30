import { useState, type FormEvent } from 'react';
import { errorMessage } from '../../services/api';
import { useApi } from '../../services/ApiProvider';
import type { Category, CategoryInput } from '../../types';
import { validateCategory, type FieldErrors } from '../../validation';
import { Button } from '../Button';
import { ConfirmDialog, Dialog } from '../Dialog';
import { TextField } from '../Field';
import { useToast } from '../Toast';
import { LeaveGuard } from './LeaveGuard';
import { useFocusInvalid } from './useFocusInvalid';

interface Props {
  businessId: string;
  /** null adds a new category. */
  category: Category | null;
  onSaved: (category: Category) => void;
  onDelete: () => void;
  onClose: () => void;
}

export function CategoryForm({ businessId, category, onSaved, onDelete, onClose }: Props) {
  const api = useApi();
  const notify = useToast();
  const { formRef, focusInvalid } = useFocusInvalid();
  const [nameEn, setNameEn] = useState(category?.nameEn ?? '');
  const [nameTa, setNameTa] = useState(category?.nameTa ?? '');
  const [errors, setErrors] = useState<FieldErrors<CategoryInput>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const dirty = nameEn !== (category?.nameEn ?? '') || nameTa !== (category?.nameTa ?? '');
  const close = () => {
    if (busy) return;
    if (dirty) setAsking(true);
    else onClose();
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setFormError(null);
    const checked = validateCategory({ nameEn, nameTa, enabled: category?.enabled ?? true });
    if (!checked.ok) {
      setErrors(checked.errors);
      return focusInvalid();
    }
    setErrors({});
    setBusy(true);
    try {
      // "Shown on menu" is changed in the list, so an edit leaves it alone.
      const names = { nameEn: checked.value.nameEn, nameTa: checked.value.nameTa };
      const saved = await (category ? api.menu.updateCategory(category.id, names) : api.menu.createCategory(businessId, checked.value));
      notify(category ? `${saved.nameEn} saved.` : `${saved.nameEn} added.`);
      onSaved(saved);
      onClose();
    } catch (cause) {
      setFormError(errorMessage(cause));
      setBusy(false);
    }
  };

  return (
    <>
    <Dialog title={category ? 'Edit category' : 'Add a category'} onClose={close}>
      <form ref={formRef} className="stack" noValidate onSubmit={(event) => void submit(event)}>
        <TextField label="Name in English" hint="Like Tiffin or Beverages." value={nameEn} error={errors.nameEn} onChange={(event) => setNameEn(event.target.value)} />
        <TextField label="Name in Tamil" optional lang="ta" hint="If this is empty, customers see the English name." value={nameTa} error={errors.nameTa} onChange={(event) => setNameTa(event.target.value)} />
        <div className="dialog-foot">
          {formError && <p className="form-error" role="alert">{formError}</p>}
          {category && <Button variant="quiet" className="btn-quiet-danger" disabled={busy} onClick={onDelete}>Delete</Button>}
          <Button disabled={busy} onClick={close}>Cancel</Button>
          <Button type="submit" variant="primary" busy={busy}>{category ? 'Save' : 'Add category'}</Button>
        </div>
      </form>
    </Dialog>
    <LeaveGuard when={dirty} />
    {asking && (
      <ConfirmDialog title="Close without saving?" confirmLabel="Discard changes" onConfirm={async () => onClose()} onClose={() => setAsking(false)}>
        <p>What you typed for this category has not been saved.</p>
      </ConfirmDialog>
    )}
    </>
  );
}
