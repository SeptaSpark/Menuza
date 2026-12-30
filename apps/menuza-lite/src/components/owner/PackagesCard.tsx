import { useState } from 'react';
import { errorMessage } from '../../services/api';
import { useApi } from '../../services/ApiProvider';
import type { CateringMode, CateringPackage, Category, MenuItem } from '../../types';
import { ratePerPerson } from '../../utils/catering';
import { formatInr, sumTotals } from '../../utils/money';
import { Button } from '../Button';
import { ConfirmDialog } from '../Dialog';
import { Switch } from '../Field';
import { Thumb } from '../Thumb';
import { useToast } from '../Toast';
import { PackageForm } from './PackageForm';
import { dishes as countOf } from './plural';

interface Props {
  businessId: string;
  mode: CateringMode;
  categories: Category[];
  items: MenuItem[];
  packages: CateringPackage[];
  setPackages: (update: (rows: CateringPackage[]) => CateringPackage[]) => void;
}

/** Why customers cannot choose a package that is switched on, or null when they can. */
function problem(pack: CateringPackage, dishes: MenuItem[], categories: Category[], mode: CateringMode): string | null {
  if (dishes.length < pack.itemIds.length) return 'A dish in this package is no longer on your catering menu, so customers cannot see the package. Edit it to choose another dish.';
  const hidden = dishes.find((dish) => !categories.find((category) => category.id === dish.categoryId)?.enabled);
  if (hidden) return `${hidden.nameEn} is in a hidden category, so customers cannot see this package.`;
  const off = mode === 'only' && dishes.find((dish) => !dish.available);
  return off ? `${off.nameEn} is switched off, so customers cannot see this package.` : null;
}

/** Ready-made menus for functions, each at one price per person. */
export function PackagesCard({ businessId, mode, categories, items, packages, setPackages }: Props) {
  const api = useApi();
  const notify = useToast();
  const [open, setOpen] = useState<{ form: CateringPackage | null } | { remove: CateringPackage } | null>(null);
  const [busyIds, setBusyIds] = useState<ReadonlySet<string>>(new Set());
  const offered = items.filter((item) => ratePerPerson(mode, item) !== null);

  const toggle = async (pack: CateringPackage, enabled: boolean) => {
    const show = (value: boolean) => setPackages((rows) => rows.map((row) => (row.id === pack.id ? { ...row, enabled: value } : row)));
    show(enabled);
    setBusyIds((old) => new Set(old).add(pack.id));
    try {
      await api.menu.updatePackage(pack.id, { enabled });
      notify(enabled ? `${pack.nameEn} is shown to customers.` : `${pack.nameEn} is hidden from customers.`);
    } catch (cause) {
      show(pack.enabled);
      notify(errorMessage(cause), 'error');
    } finally {
      setBusyIds((old) => new Set([...old].filter((id) => id !== pack.id)));
    }
  };

  return (
    <section className="card">
      <div className="catering-head">
        <h2>Your packages</h2>
        {offered.length > 1 && <Button variant="primary" onClick={() => setOpen({ form: null })}>Add a package</Button>}
      </div>
      <p className="muted">A ready-made menu at one price per person, like Silver or Gold. Customers can choose a package and add more dishes to it.</p>
      {offered.length < 2 && <p>A package needs at least 2 dishes. Add dishes to your catering menu first.</p>}
      {packages.length > 0 && (
        <ul className="row-list package-list">
          {packages.map((pack) => {
            const dishes = pack.itemIds.flatMap((id) => offered.find((item) => item.id === id) ?? []);
            const separately = sumTotals(dishes.map((dish) => ratePerPerson(mode, dish) ?? 0));
            const warning = pack.enabled ? problem(pack, dishes, categories, mode) : null;
            return (
              <li key={pack.id} className="category-row">
                <Thumb name={pack.nameEn} pictures={dishes.map((dish) => api.images.url(dish.imagePath))} />
                <div className="category-name">
                  <strong>{pack.nameEn}</strong>
                  {pack.nameTa ? <span className="muted" lang="ta">{pack.nameTa}</span> : <span className="dish-no-tamil">No Tamil name</span>}
                  <span className="muted">{countOf(dishes.length)}: {dishes.map((dish) => dish.nameEn).join(', ')}</span>
                  <span><strong>{formatInr(pack.price)}</strong> per person{separately > pack.price && dishes.length === pack.itemIds.length && <span className="muted">, instead of {formatInr(separately)}</span>}</span>
                  {warning && <span className="combo-warning">{warning}</span>}
                </div>
                <div className="dish-actions">
                  <span className="dish-available">
                    <Switch hideLabel label={`${pack.nameEn}: shown to customers`} checked={pack.enabled} disabled={busyIds.has(pack.id)} onChange={(enabled) => void toggle(pack, enabled)} />
                    <span aria-hidden="true">{pack.enabled ? 'On' : 'Hidden'}</span>
                  </span>
                  <Button variant="quiet" aria-label={`Edit ${pack.nameEn}`} onClick={() => setOpen({ form: pack })}>Edit</Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {open && 'form' in open && (
        <PackageForm
          businessId={businessId} mode={mode} pack={open.form} categories={categories} items={offered} onClose={() => setOpen(null)}
          onSaved={(saved) => setPackages((rows) => (rows.some((row) => row.id === saved.id) ? rows.map((row) => (row.id === saved.id ? saved : row)) : [...rows, saved]))}
          onDelete={() => open.form && setOpen({ remove: open.form })}
        />
      )}
      {open && 'remove' in open && (
        <ConfirmDialog
          title={`Delete ${open.remove.nameEn}?`} confirmLabel="Delete package" onClose={() => setOpen(null)}
          onConfirm={async () => {
            await api.menu.deletePackage(open.remove.id);
            setPackages((rows) => rows.filter((row) => row.id !== open.remove.id));
            notify(`${open.remove.nameEn} deleted.`);
          }}
        >
          <p>Its dishes stay on your catering menu. This cannot be undone.</p>
        </ConfirmDialog>
      )}
    </section>
  );
}
