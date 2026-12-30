import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useBusiness } from '../../auth/BusinessProvider';
import { useLoad } from '../../hooks/useLoad';
import { ApiError, errorMessage } from '../../services/api';
import { useApi } from '../../services/ApiProvider';
import { lookOf } from '../../templates/looks';
import type { StarterDish, StarterSection, Template } from '../../templates/starters';
import type { MenuItemInput } from '../../types';
import { parsePrice } from '../../validation';
import { Button } from '../Button';
import { ConfirmDialog, Dialog } from '../Dialog';
import { FoodMark } from '../FoodMark';
import { ErrorState, ListLoader } from '../States';
import { STYLE_NAMES, TemplatePicture } from '../TemplateCard';
import { useToast } from '../Toast';

const NO_DETAILS = {
  descriptionEn: '', descriptionTa: '', available: true, imagePath: null, ingredients: '', allergens: '',
  servingG: null, calories: null, proteinG: null, carbsG: null, fatG: null, fibreG: null, sodiumMg: null,
} satisfies Partial<MenuItemInput>;
const key = (name: string) => name.trim().toLowerCase();

/** One template: use its look, and add its dishes at the owner's own prices. */
export function TemplateDialog({ template, onClose }: { template: Template; onClose: () => void }) {
  const api = useApi();
  const notify = useToast();
  const { business, setBusiness } = useBusiness();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [keepColour, setKeepColour] = useState(true);
  const look = lookOf(template.id);
  const inUse = business.template === template.id;
  const unsaved = useRef(false);
  const [asking, setAsking] = useState(false);
  const markUnsaved = useCallback((prices: boolean) => { unsaved.current = prices; }, []);

  const apply = async () => {
    if (!look) return;
    setBusy(true);
    setError(null);
    try {
      setBusiness(await api.business.update(business.id, { template: template.id, ...(!keepColour && { brandColor: null }) }));
      notify(`Your menu now has the “${template.nameEn}” design.`);
    } catch (cause) {
      // The one thing the database can refuse here.
      const takenBack = cause instanceof ApiError && cause.code === 'validation';
      setError(takenBack ? 'The Menuza team no longer offers you this template. Reload the page to see the ones you can use.' : errorMessage(cause));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
    <Dialog title={template.nameEn} onClose={() => (unsaved.current ? setAsking(true) : onClose())} className="item-dialog">
      <div className="tp-dialog">
        <div className="tp-side">
          <TemplatePicture template={template} large />
          <p className="muted">{STYLE_NAMES[look?.style ?? 'classic']}. Your restaurant’s name, logo and cover photo take the place of the ones shown. Customers first see your menu as a book, which takes the colour and pattern. The layout shown here is the List view.</p>
          {error && <p className="form-error" role="alert">{error}</p>}
          {!inUse && business.brandColor && (
            <label className="check"><input type="checkbox" checked={keepColour} onChange={(event) => setKeepColour(event.target.checked)} /><span>Keep my own colour, chosen in Settings</span></label>
          )}
          {inUse ? <p><span className="badge">In use</span> This is your menu’s design now.</p> : <Button variant="primary" busy={busy} onClick={() => void apply()}>Use this design</Button>}
        </div>
        <StarterDishes template={template} onUnsaved={markUnsaved} />
      </div>
    </Dialog>
    {asking && (
      <ConfirmDialog title="Close without adding the dishes?" confirmLabel="Discard prices" onConfirm={async () => onClose()} onClose={() => setAsking(false)}>
        <p>The prices you typed are not on your menu yet.</p>
      </ConfirmDialog>
    )}
    </>
  );
}

function StarterDishes({ template, onUnsaved }: { template: Template; onUnsaved: (unsaved: boolean) => void }) {
  const api = useApi();
  const notify = useToast();
  const { business } = useBusiness();
  const form = useRef<HTMLFormElement>(null);
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [wrong, setWrong] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fetchNames = useCallback(async () => {
    const [categories, items] = await Promise.all([api.menu.listCategories(business.id), api.menu.listItems(business.id)]);
    // Of two with the same name, the one that customers see.
    const byName = [...categories].sort((a, b) => Number(a.enabled) - Number(b.enabled)).map((row) => [key(row.nameEn), row] as const);
    return { categories: new Map(byName), dishes: new Set(items.map((row) => key(row.nameEn))) };
  }, [api, business.id]);
  const { data, error: loadError, reload } = useLoad(fetchNames);

  const written = (dish: StarterDish) => (prices[dish.nameEn] ?? '').trim();
  const chosen = template.sections.flatMap(({ dishes }) => dishes).filter((dish) => written(dish) && !data?.dishes.has(key(dish.nameEn)));

  useEffect(() => onUnsaved(chosen.length > 0), [onUnsaved, chosen.length]);

  const add = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const unreadable = chosen.filter((dish) => parsePrice(written(dish)) === null).map(({ nameEn }) => nameEn);
    setWrong(unreadable);
    if (unreadable.length) {
      form.current?.querySelector<HTMLInputElement>(`[data-dish="${CSS.escape(unreadable[0] ?? '')}"]`)?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      // Read again, so that a second try after a lost connection adds nothing twice.
      const now = await fetchNames();
      const hidden = new Set<string>();
      const categoryFor = async (section: StarterSection) => {
        const known = now.categories.get(key(section.nameEn));
        if (known) {
          if (!known.enabled) hidden.add(known.nameEn);
          return known.id;
        }
        const created = await api.menu.createCategory(business.id, { nameEn: section.nameEn, nameTa: section.nameTa, enabled: true });
        now.categories.set(key(section.nameEn), created);
        return created.id;
      };
      // One after another: the order here is the order on the menu.
      for (const section of template.sections) {
        for (const dish of section.dishes.filter((row) => chosen.includes(row) && !now.dishes.has(key(row.nameEn)))) {
          await api.menu.createItem(business.id, { ...NO_DETAILS, ...dish, categoryId: await categoryFor(section), price: parsePrice(written(dish)) ?? 0 });
        }
      }
      const added = chosen.length === 1 ? '1 dish added to your menu.' : `${chosen.length} dishes added to your menu.`;
      notify(hidden.size ? `${added} Customers cannot see ${[...hidden].join(' or ')} yet, because you have hidden it. You can show it on the Menu page.` : added);
      setPrices({});
    } catch (cause) {
      setError(`${errorMessage(cause)} Dishes marked “On your menu” were added. Press the button again for the rest.`);
    } finally {
      reload();
      setBusy(false);
    }
  };

  return (
    <form ref={form} className="tp-starters" noValidate onSubmit={(event) => void add(event)}>
      <div>
        <h3>Dish names to start from</h3>
        <p className="muted">Type your price beside each dish you sell. Dishes without a price are not added.</p>
      </div>
      {loadError && <ErrorState message={loadError} onRetry={reload} />}
      {!data && !loadError && <ListLoader rows={4} />}
      {data && template.sections.map((section) => (
        <fieldset key={section.nameEn} className="plain-fieldset">
          <legend><strong>{section.nameEn}</strong> <span className="muted" lang="ta">{section.nameTa}</span></legend>
          <ul>
            {section.dishes.map((dish) => (
              <li key={dish.nameEn}>
                <FoodMark type={dish.foodType} />
                <span className="tp-name">{dish.nameEn}<span className="muted" lang="ta">{dish.nameTa}</span></span>
                {data.dishes.has(key(dish.nameEn)) ? <span className="muted">On your menu</span> : (
                  <span className={`input-prefixed ${wrong.includes(dish.nameEn) ? 'price-invalid' : ''}`}>
                    <span aria-hidden="true">₹</span>
                    <input
                      inputMode="decimal" autoComplete="off" aria-label={`Price of ${dish.nameEn}`} aria-invalid={wrong.includes(dish.nameEn) || undefined} data-dish={dish.nameEn}
                      value={prices[dish.nameEn] ?? ''} disabled={busy} onChange={(event) => { const { value } = event.target; setPrices((old) => ({ ...old, [dish.nameEn]: value })); }}
                    />
                  </span>
                )}
              </li>
            ))}
          </ul>
        </fieldset>
      ))}
      <div className="dialog-foot">
        {wrong.length > 0 && <p className="form-error" role="alert">Enter prices like 120 or 120.50.</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <Button type="submit" busy={busy} disabled={!chosen.length}>{chosen.length === 0 ? 'Add dishes' : chosen.length === 1 ? 'Add 1 dish' : `Add ${chosen.length} dishes`}</Button>
      </div>
    </form>
  );
}
