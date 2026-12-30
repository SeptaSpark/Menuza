import { useCallback, useState } from 'react';
import { useBusiness } from '../auth/BusinessProvider';
import { Button, LinkButton } from '../components/Button';
import { ConfirmDialog } from '../components/Dialog';
import { Switch } from '../components/Field';
import { ComboForm } from '../components/owner/ComboForm';
import { MenuTabs } from '../components/owner/MenuTabs';
import { PageHeader } from '../components/PageHeader';
import { EmptyState, ErrorState, ListLoader } from '../components/States';
import { Thumb } from '../components/Thumb';
import { useToast } from '../components/Toast';
import { useLoad } from '../hooks/useLoad';
import { usePageTitle } from '../hooks/usePageTitle';
import { errorMessage } from '../services/api';
import { useApi } from '../services/ApiProvider';
import '../styles/owner-pages.css';
import type { Category, Combo, MenuItem } from '../types';
import { comboText, regularPrice } from '../utils/combo';
import { formatInr } from '../utils/money';

type Open = { form: Combo | null } | { remove: Combo } | null;

/** Why customers cannot order a combo that is switched on, or null when they can. */
function problem(combo: Combo, dishes: MenuItem[], categories: Category[]): string | null {
  if (dishes.length < combo.itemIds.length) return 'A dish in this combo was deleted, so customers cannot see it. Edit the combo to choose another dish.';
  const hidden = dishes.find((dish) => !categories.find((category) => category.id === dish.categoryId)?.enabled);
  if (hidden) return `${hidden.nameEn} is in a hidden category, so customers cannot see this combo.`;
  const soldOut = dishes.find((dish) => !dish.available);
  return soldOut ? `Shown as sold out, because ${soldOut.nameEn} is.` : null;
}

export default function CombosPage() {
  usePageTitle('Combos');
  const api = useApi();
  const notify = useToast();
  const { business } = useBusiness();
  const { data, error, reload, setData } = useLoad(useCallback(async () => {
    const [categories, every, combos] = await Promise.all([api.menu.listCategories(business.id), api.menu.listItems(business.id), api.menu.listCombos(business.id)]);
    return { categories, items: every.filter((item) => item.onMenu), combos };
  }, [api, business.id]));
  const [open, setOpen] = useState<Open>(null);
  const [busyIds, setBusyIds] = useState<ReadonlySet<string>>(new Set());
  const setCombos = (update: (rows: Combo[]) => Combo[]) => setData((old) => old && { ...old, combos: update(old.combos) });

  const toggle = async (combo: Combo, enabled: boolean) => {
    const show = (value: boolean) => setCombos((rows) => rows.map((row) => (row.id === combo.id ? { ...row, enabled: value } : row)));
    show(enabled);
    setBusyIds((old) => new Set(old).add(combo.id));
    try {
      await api.menu.updateCombo(combo.id, { enabled });
      notify(enabled ? `${combo.nameEn} is switched on.` : `${combo.nameEn} is hidden from the menu.`);
    } catch (cause) {
      show(combo.enabled);
      notify(errorMessage(cause), 'error');
    } finally {
      setBusyIds((old) => new Set([...old].filter((id) => id !== combo.id)));
    }
  };

  const enoughDishes = Boolean(data && data.items.length > 0);
  return (
    <>
      <MenuTabs />
      <PageHeader title="Combos" action={enoughDishes && <Button variant="primary" onClick={() => setOpen({ form: null })}>Add a combo</Button>}>
        Sell dishes together at one price. Combos come first on your menu.
      </PageHeader>
      {!data && (error ? <ErrorState message={error} onRetry={reload} /> : <ListLoader />)}
      {data && !enoughDishes && <EmptyState title="Add your dishes first" action={<LinkButton variant="primary" to="/dashboard/menu?add=1">Add a dish</LinkButton>}>A combo is made from dishes on your menu.</EmptyState>}
      {data && enoughDishes && !data.combos.length && <EmptyState title="No combos yet">Try one your customers already ask for, like a biryani with a drink.</EmptyState>}
      {data && data.combos.length > 0 && (
        <ul className="row-list">
          {data.combos.map((combo) => {
            const dishes = combo.itemIds.flatMap((id) => data.items.find((item) => item.id === id) ?? []);
            const regular = regularPrice(dishes);
            const warning = combo.enabled ? problem(combo, dishes, data.categories) : null;
            return (
              <li key={combo.id} className="category-row">
                <Thumb name={combo.nameEn} pictures={dishes.map((dish) => api.images.url(dish.imagePath))} />
                <div className="category-name">
                  <strong>{combo.nameEn}</strong>
                  {combo.nameTa ? <span className="muted" lang="ta">{combo.nameTa}</span> : <span className="dish-no-tamil">No Tamil name</span>}
                  <span className="muted">{comboText(dishes, (dish) => dish.nameEn)}</span>
                  <span><strong>{formatInr(combo.price)}</strong>{regular > combo.price && dishes.length === combo.itemIds.length && <span className="muted"> instead of {formatInr(regular)}</span>}</span>
                  {warning && <span className="combo-warning">{warning}</span>}
                </div>
                <div className="dish-actions">
                  <span className="dish-available">
                    <Switch hideLabel label={`${combo.nameEn}: shown on menu`} checked={combo.enabled} disabled={busyIds.has(combo.id)} onChange={(enabled) => void toggle(combo, enabled)} />
                    <span aria-hidden="true">{combo.enabled ? 'On' : 'Hidden'}</span>
                  </span>
                  <Button variant="quiet" aria-label={`Edit ${combo.nameEn}`} onClick={() => setOpen({ form: combo })}>Edit</Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {open && 'form' in open && data && (
        <ComboForm
          businessId={business.id} combo={open.form} categories={data.categories} items={data.items} onClose={() => setOpen(null)}
          onSaved={(saved) => setCombos((rows) => (open.form ? rows.map((row) => (row.id === saved.id ? saved : row)) : [...rows, saved]))}
          onDelete={() => open.form && setOpen({ remove: open.form })}
        />
      )}
      {open && 'remove' in open && (
        <ConfirmDialog
          title={`Delete ${open.remove.nameEn}?`} confirmLabel="Delete combo" onClose={() => setOpen(null)}
          onConfirm={async () => {
            await api.menu.deleteCombo(open.remove.id);
            setCombos((rows) => rows.filter((row) => row.id !== open.remove.id));
            notify(`${open.remove.nameEn} deleted.`);
          }}
        >
          <p>Its dishes stay on your menu. This cannot be undone.</p>
        </ConfirmDialog>
      )}
    </>
  );
}
