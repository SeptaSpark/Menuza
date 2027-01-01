import { useCallback, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useBusiness } from '../auth/BusinessProvider';
import { Button, LinkButton } from '../components/Button';
import { DishRow } from '../components/owner/DishRow';
import { isFiltering, matches, NO_FILTER, STATUS_LABELS, toDishStatus, type DishFilter } from '../components/owner/dishFilters';
import { ItemForm } from '../components/owner/ItemForm';
import { inOrder, useSaveOrder } from '../components/owner/useSaveOrder';
import { MenuTabs } from '../components/owner/MenuTabs';
import { PageHeader } from '../components/PageHeader';
import { EmptyState, ErrorState, ListLoader } from '../components/States';
import { useToast } from '../components/Toast';
import { useLoad } from '../hooks/useLoad';
import { usePageTitle } from '../hooks/usePageTitle';
import { errorMessage } from '../services/api';
import { useApi } from '../services/ApiProvider';
import '../styles/owner-pages.css';
import type { Category, MenuItem } from '../types';
import { onOwnMenu } from '../utils/catering';
import { formatInr } from '../utils/money';

interface Menu { categories: Category[]; items: MenuItem[] }

export default function MenuItemsPage() {
  usePageTitle('Menu');
  const api = useApi();
  const { business } = useBusiness();
  const load = useCallback(async (): Promise<Menu> => {
    const [categories, items] = await Promise.all([api.menu.listCategories(business.id), api.menu.listItems(business.id)]);
    return { categories, items };
  }, [api, business.id]);
  const { data, error, reload, setData } = useLoad(load);
  const setItems = (update: (items: MenuItem[]) => MenuItem[]) => setData((old) => old && { ...old, items: update(old.items) });

  if (!data) {
    return <><PageHeader title="Menu" />{error ? <ErrorState message={error} onRetry={reload} /> : <ListLoader rows={6} />}</>;
  }
  if (!data.categories.length) {
    return (
      <>
        <MenuTabs />
        <PageHeader title="Menu" />
        <EmptyState title="Start with a category" action={<><LinkButton variant="primary" to="/dashboard/categories">Add a category</LinkButton><LinkButton to="/dashboard/scan">Scan your menu card</LinkButton>{business.allowedTemplates.length > 0 && <LinkButton to="/dashboard/templates">Start from a template</LinkButton>}</>}>
          Every dish belongs to a category, like Tiffin or Beverages. Add one first, then come back to add dishes. Or let SeptaMenu read them from a photo of your printed menu.
        </EmptyState>
      </>
    );
  }
  return <DishList businessId={business.id} menu={data} setItems={setItems} />;
}

interface ListProps { businessId: string; menu: Menu; setItems: (update: (items: MenuItem[]) => MenuItem[]) => void }

function DishList({ businessId, menu: { categories, items: every }, setItems }: ListProps) {
  const { catering } = useBusiness().business;
  const items = onOwnMenu(catering, every);
  const api = useApi();
  const notify = useToast();
  const [params, setParams] = useSearchParams();
  const [filter, setFilter] = useState<DishFilter>(() => ({ ...NO_FILTER, status: toDishStatus(params.get('show')) }));
  const [editing, setEditing] = useState<MenuItem | null>(null);
  const [switching, setSwitching] = useState<ReadonlySet<string>>(new Set());
  const [lastCategoryId, setLastCategoryId] = useState('');

  // Kept in the address so that links from other pages can open the form.
  const adding = params.get('add') === '1';
  const setAdding = (open: boolean) => setParams(open ? { add: '1' } : {}, { replace: true });
  const addTo = (categoryId: string) => {
    setLastCategoryId(categoryId);
    setAdding(true);
  };

  const patchItem = (id: string, patch: Partial<MenuItem>) => setItems((old) => old.map((item) => (item.id === id ? { ...item, ...patch } : item)));

  const changePrice = async (item: MenuItem, price: number) => {
    // A dish made only for functions has a single price.
    const patch = item.onMenu ? { price } : { price, guestPrice: price };
    await api.menu.updateItem(item.id, patch);
    patchItem(item.id, patch);
    notify(`${item.nameEn} is now ${formatInr(price)}.`);
  };

  const changeAvailable = async (item: MenuItem, available: boolean) => {
    setSwitching((old) => new Set(old).add(item.id));
    patchItem(item.id, { available });
    try {
      await api.menu.updateItem(item.id, { available });
      notify(available ? `${item.nameEn} is available again.` : `${item.nameEn} is marked sold out.`);
    } catch (cause) {
      patchItem(item.id, { available: item.available });
      notify(errorMessage(cause), 'error');
    } finally {
      setSwitching((old) => new Set([...old].filter((id) => id !== item.id)));
    }
  };

  const remove = async (item: MenuItem) => {
    await api.menu.deleteItem(item.id);
    if (item.imagePath) void api.images.remove(item.imagePath);
    setItems((old) => old.filter((other) => other.id !== item.id));
    notify(`${item.nameEn} deleted.`);
  };

  const saveOrder = useSaveOrder(api.menu.reorderItems, (ids) => setItems((old) => inOrder(old, ids)));
  const groups = categories.map((category) => ({ category, dishes: items.filter((item) => item.categoryId === category.id) }))
    // A category with only catering dishes belongs to the other menu.
    .filter(({ category, dishes }) => dishes.length || !every.some((item) => item.categoryId === category.id));
  const move = (item: MenuItem, step: -1 | 1) => {
    // Dishes on the other menu keep their place between these.
    const before = categories.flatMap(({ id }) => every.filter((row) => row.categoryId === id).map((row) => row.id));
    const group = groups.find(({ category }) => category.id === item.categoryId)?.dishes ?? [];
    const other = group[group.indexOf(item) + step]?.id;
    if (!other) return;
    const after = before.map((id) => (id === item.id ? other : id === other ? item.id : id));
    setItems((old) => inOrder(old, after));
    void saveOrder(before, after);
  };

  const filtering = isFiltering(filter);
  const shown = groups
    .map((group) => ({ ...group, dishes: group.dishes.filter((item) => matches(item, filter)) }))
    .filter((group) => !filtering || group.dishes.length);
  const found = shown.reduce((total, group) => total + group.dishes.length, 0);

  return (
    <>
      <MenuTabs />
      <PageHeader title={catering === 'also' ? 'Restaurant menu' : 'Menu'} action={<><Button variant="primary" onClick={() => setAdding(true)}>Add a dish</Button><LinkButton to="/dashboard/scan">Scan a menu card</LinkButton></>}>
        {catering === 'only' ? 'Prices are for one person at a function. Tap one to change it. Switch a dish off when you do not offer it.' : 'Tap a price to change it. Switch a dish off when it is sold out.'}
        {catering === 'also' && <> Your catering menu has its own dishes and rates. <Link to="/dashboard/catering">Go to the catering menu</Link></>}
      </PageHeader>
      <Filters filter={filter} categories={categories} onChange={setFilter} />
      {filtering && (
        <div className="filter-note">
          <span role="status">{found === 1 ? '1 dish found.' : `${found} dishes found.`} Show all dishes to change their order.</span>
          <Button variant="quiet" onClick={() => setFilter(NO_FILTER)}>Show all</Button>
        </div>
      )}
      {shown.map(({ category, dishes }) => (
        <section key={category.id} className="dish-group" aria-label={category.nameEn}>
          <h2>{category.nameEn} <span className="muted">{dishes.length}</span>{!category.enabled && <span className="badge badge-off">Hidden from menu</span>}</h2>
          {dishes.length ? (
            <ul className="row-list">
              {dishes.map((item, index) => (
                <DishRow
                  key={item.id} item={item} availabilityBusy={switching.has(item.id)}
                  move={filtering ? undefined : { index, count: dishes.length, onMove: (step) => move(item, step) }}
                  onPrice={(price) => changePrice(item, price)} onAvailable={(available) => void changeAvailable(item, available)} onEdit={() => setEditing(item)}
                />
              ))}
            </ul>
          ) : (
            <p className="empty-group">No dishes here yet. <Button variant="quiet" aria-label={`Add a dish to ${category.nameEn}`} onClick={() => addTo(category.id)}>Add a dish</Button></p>
          )}
        </section>
      ))}
      {(adding || editing) && (
        <ItemForm
          key={editing?.id ?? 'new'} businessId={businessId} item={editing} categories={categories}
          defaultCategoryId={filter.categoryId || lastCategoryId || categories[0]?.id || ''}
          onSaved={(saved) => {
            setLastCategoryId(saved.categoryId);
            if (editing) patchItem(saved.id, saved);
            else setItems((old) => [...old, saved]);
          }}
          onDelete={remove}
          onClose={() => {
            setEditing(null);
            if (adding) setAdding(false);
          }}
        />
      )}
    </>
  );
}

function Filters({ filter, categories, onChange }: { filter: DishFilter; categories: Category[]; onChange: (filter: DishFilter) => void }) {
  return (
    <div className="filters" role="search">
      <input className="input" type="search" aria-label="Search dishes" placeholder="Search in English or Tamil" value={filter.search} onChange={(event) => onChange({ ...filter, search: event.target.value })} />
      <select className="input" aria-label="Category" value={filter.categoryId} onChange={(event) => onChange({ ...filter, categoryId: event.target.value })}>
        <option value="">All categories</option>
        {categories.map((category) => <option key={category.id} value={category.id}>{category.nameEn}</option>)}
      </select>
      <select className="input" aria-label="Show" value={filter.status} onChange={(event) => onChange({ ...filter, status: toDishStatus(event.target.value) })}>
        {Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
    </div>
  );
}
