import { useCallback, useEffect, useRef, useState } from 'react';
import { useBusiness } from '../auth/BusinessProvider';
import { Button } from '../components/Button';
import { Switch } from '../components/Field';
import { focusPageTitle } from '../components/focus';
import { CategoryForm } from '../components/owner/CategoryForm';
import { DeleteCategoryDialog } from '../components/owner/DeleteCategoryDialog';
import { MoveButtons } from '../components/owner/MoveButtons';
import { dishes } from '../components/owner/plural';
import { inOrder, moved, useSaveOrder } from '../components/owner/useSaveOrder';
import { MenuTabs } from '../components/owner/MenuTabs';
import { PageHeader } from '../components/PageHeader';
import { EmptyState, ErrorState, ListLoader } from '../components/States';
import { Thumb } from '../components/Thumb';
import { useToast } from '../components/Toast';
import { useLoad } from '../hooks/useLoad';
import { usePageTitle } from '../hooks/usePageTitle';
import { ApiError, errorMessage } from '../services/api';
import { useApi } from '../services/ApiProvider';
import '../styles/owner-pages.css';
import type { Category, MenuItem } from '../types';

const SUGGESTIONS = [
  { nameEn: 'Tiffin', nameTa: 'டிபன்' },
  { nameEn: 'Starters', nameTa: 'தொடக்க உணவுகள்' },
  { nameEn: 'Biryani', nameTa: 'பிரியாணி' },
  { nameEn: 'Beverages', nameTa: 'பானங்கள்' },
  { nameEn: 'Desserts', nameTa: 'இனிப்புகள்' },
];
/** Suggestions stay while a new menu is being set up, not only until the first tap. */
const SUGGEST_BELOW = 4;

type Open = { form: Category | null } | { remove: Category } | null;

export default function CategoriesPage() {
  usePageTitle('Categories');
  const api = useApi();
  const notify = useToast();
  const { business } = useBusiness();
  const load = useCallback(async () => {
    const [categories, items] = await Promise.all([api.menu.listCategories(business.id), api.menu.listItems(business.id)]);
    return { categories, items };
  }, [api, business.id]);
  const { data, error, reload, setData } = useLoad(load);
  const [open, setOpen] = useState<Open>(null);
  const [busyIds, setBusyIds] = useState<ReadonlySet<string>>(new Set());

  const setCategories = (update: (rows: Category[]) => Category[]) => setData((old) => old && { ...old, categories: update(old.categories) });
  const setEnabled = (id: string, enabled: boolean) => setCategories((rows) => rows.map((row) => (row.id === id ? { ...row, enabled } : row)));
  const whileBusy = async (id: string, work: () => Promise<void>) => {
    setBusyIds((old) => new Set(old).add(id));
    try {
      await work();
    } catch (cause) {
      notify(errorMessage(cause), 'error');
    } finally {
      setBusyIds((old) => new Set([...old].filter((other) => other !== id)));
    }
  };

  const toggle = (category: Category, enabled: boolean) => {
    setEnabled(category.id, enabled);
    return whileBusy(category.id, async () => {
      try {
        await api.menu.updateCategory(category.id, { enabled });
      } catch (cause) {
        setEnabled(category.id, category.enabled);
        throw cause;
      }
      notify(enabled ? `${category.nameEn} is shown on the menu.` : `${category.nameEn} and its dishes are hidden from the menu.`);
    });
  };

  // An added suggestion's button disappears: go on to the next one.
  const suggestions = useRef<HTMLDivElement>(null);
  const [added, setAdded] = useState(0);
  useEffect(() => {
    if (!added || document.activeElement !== document.body) return;
    const next = suggestions.current?.querySelector('button');
    if (next) next.focus();
    else focusPageTitle();
  }, [added]);

  const addSuggestion = (suggestion: (typeof SUGGESTIONS)[number]) =>
    whileBusy(suggestion.nameEn, async () => {
      const created = await api.menu.createCategory(business.id, { ...suggestion, enabled: true });
      setCategories((rows) => [...rows, created]);
      setAdded((count) => count + 1);
      notify(`${created.nameEn} added.`);
    });

  const saveOrder = useSaveOrder(api.menu.reorderCategories, (ids) => setCategories((rows) => inOrder(rows, ids)));
  const move = (categories: Category[], id: string, step: -1 | 1) => {
    const before = categories.map((category) => category.id);
    const after = moved(before, id, step);
    if (!after) return;
    setCategories((rows) => inOrder(rows, after));
    void saveOrder(before, after);
  };

  const remove = async (category: Category, moveTo: string | null) => {
    try {
      await api.menu.deleteCategory(category.id, moveTo ? { moveTo } : { deleteCount: countDishes(category.id) });
    } catch (cause) {
      // Changed in another window: show the real number before the owner confirms again.
      if (cause instanceof ApiError && cause.code === 'conflict') reload();
      throw cause;
    }
    const inside = (item: MenuItem) => item.categoryId === category.id;
    if (!moveTo) for (const item of data?.items ?? []) if (inside(item) && item.imagePath) void api.images.remove(item.imagePath);
    setData((old) => old && {
      categories: old.categories.filter((row) => row.id !== category.id),
      items: moveTo ? old.items.map((item) => (inside(item) ? { ...item, categoryId: moveTo } : item)) : old.items.filter((item) => !inside(item)),
    });
    notify(`${category.nameEn} deleted.`);
  };

  const countDishes = (id: string) => data?.items.filter((item) => item.categoryId === id).length ?? 0;
  const countCatering = (id: string) => data?.items.filter((item) => item.categoryId === id && !item.onMenu).length ?? 0;
  const picturesOf = (id: string) => [...new Set(data?.items.flatMap((item) => (item.categoryId === id && api.images.url(item.imagePath)) || []))];
  const unused = SUGGESTIONS.filter((suggestion) => !data?.categories.some((row) => row.nameEn.toLowerCase() === suggestion.nameEn.toLowerCase()));

  return (
    <>
      <MenuTabs />
      <PageHeader title="Categories" action={data && <Button variant="primary" onClick={() => setOpen({ form: null })}>Add a category</Button>}>
        Customers see your categories in this order.
      </PageHeader>
      {!data && (error ? <ErrorState message={error} onRetry={reload} /> : <ListLoader />)}
      {data && !data.categories.length && <EmptyState title="No categories yet">Categories group your dishes, like Tiffin or Beverages. Add your own or start with one below.</EmptyState>}
      {data && data.categories.length > 0 && (
        <ul className="row-list">
          {data.categories.map((category, index) => (
            <li key={category.id} className="category-row">
              <Thumb name={category.nameEn} pictures={picturesOf(category.id).slice(0, 1)} />
              <div className="category-name">
                <strong>{category.nameEn}</strong>
                {category.nameTa ? <span className="muted" lang="ta">{category.nameTa}</span> : <span className="dish-no-tamil">No Tamil name</span>}
                <span className="muted">{dishes(countDishes(category.id))}{countCatering(category.id) > 0 && `, ${countCatering(category.id)} only for catering`}</span>
              </div>
              <span className="category-pictures" aria-hidden="true">{picturesOf(category.id).slice(1, 5).map((url) => <img key={url} src={url} alt="" loading="lazy" />)}</span>
              <div className="dish-actions">
                <span className="dish-available">
                  <Switch hideLabel label={`${category.nameEn}: shown on menu`} checked={category.enabled} disabled={busyIds.has(category.id)} onChange={(enabled) => void toggle(category, enabled)} />
                  <span aria-hidden="true">{category.enabled ? 'Shown on menu' : 'Hidden'}</span>
                </span>
                <MoveButtons name={category.nameEn} index={index} count={data.categories.length} onMove={(step) => move(data.categories, category.id, step)} />
                <Button variant="quiet" aria-label={`Edit ${category.nameEn}`} onClick={() => setOpen({ form: category })}>Edit</Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {data && data.categories.length < SUGGEST_BELOW && unused.length > 0 && (
        <section className="suggestions" aria-label="Suggestions">
          <h2>Common categories</h2>
          <p className="muted">Tap to add. You can rename or delete them later.</p>
          <div className="row" ref={suggestions}>
            {unused.map((suggestion) => (
              <Button key={suggestion.nameEn} busy={busyIds.has(suggestion.nameEn)} onClick={() => void addSuggestion(suggestion)}>
                {suggestion.nameEn} <span className="muted" lang="ta">{suggestion.nameTa}</span>
              </Button>
            ))}
          </div>
        </section>
      )}
      {open && 'form' in open && (
        <CategoryForm
          businessId={business.id} category={open.form} onClose={() => setOpen(null)}
          onSaved={(saved) => setCategories((rows) => (open.form ? rows.map((row) => (row.id === saved.id ? saved : row)) : [...rows, saved]))}
          onDelete={() => open.form && setOpen({ remove: open.form })}
        />
      )}
      {open && 'remove' in open && data && (
        <DeleteCategoryDialog
          category={open.remove} dishCount={countDishes(open.remove.id)} others={data.categories.filter((row) => row.id !== open.remove.id)}
          onDelete={(moveTo) => remove(open.remove, moveTo)} onClose={() => setOpen(null)}
        />
      )}
    </>
  );
}
