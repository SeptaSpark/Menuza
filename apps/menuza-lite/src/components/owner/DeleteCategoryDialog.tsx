import { useState } from 'react';
import { ApiError } from '../../services/api';
import type { Category } from '../../types';
import { ConfirmDialog } from '../Dialog';
import { SelectField } from '../Field';
import { dishes } from './plural';

interface Props {
  category: Category;
  dishCount: number;
  /** The categories its dishes could move to. */
  others: Category[];
  onDelete: (moveTo: string | null) => Promise<void>;
  onClose: () => void;
}

export function DeleteCategoryDialog({ category, dishCount, others, onDelete, onClose }: Props) {
  const [choice, setChoice] = useState<'move' | 'delete' | null>(null);
  const [picked, setMoveTo] = useState('');
  // The picked category may have been deleted in another window meanwhile.
  const moveTo = others.find((other) => other.id === picked)?.id ?? others[0]?.id ?? '';
  const title = `Delete ${category.nameEn}?`;

  if (!dishCount) {
    return <ConfirmDialog title={title} confirmLabel="Delete category" onConfirm={() => onDelete(null)} onClose={onClose}><p>It has no dishes. This cannot be undone.</p></ConfirmDialog>;
  }
  const confirm = async () => {
    if (!choice) throw new ApiError('validation', `Choose what should happen to the ${dishes(dishCount)}.`);
    await onDelete(choice === 'move' ? moveTo : null);
  };
  const label = choice === 'move' ? 'Move and delete category' : choice === 'delete' ? `Delete category and ${dishes(dishCount)}` : 'Delete category';
  return (
    <ConfirmDialog title={title} confirmLabel={label} onConfirm={confirm} onClose={onClose}>
      <fieldset className="plain-fieldset">
        <legend>This category has <strong>{dishes(dishCount)}</strong>. What should happen to {dishCount === 1 ? 'it' : 'them'}?</legend>
        <div className="choices choices-stacked">
          {others.length > 0 && <label className="choice"><input type="radio" name="dishes" checked={choice === 'move'} onChange={() => setChoice('move')} /><span>Move to another category</span></label>}
          <label className="choice"><input type="radio" name="dishes" checked={choice === 'delete'} onChange={() => setChoice('delete')} /><span>Delete {dishes(dishCount)} too</span></label>
        </div>
      </fieldset>
      {choice === 'move' && (
        <SelectField label="Move to" value={moveTo} onChange={(event) => setMoveTo(event.target.value)}>
          {others.map((other) => <option key={other.id} value={other.id}>{other.nameEn}</option>)}
        </SelectField>
      )}
      {choice === 'delete' && <p>Deleted dishes cannot be brought back.</p>}
    </ConfirmDialog>
  );
}
