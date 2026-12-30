import { GROUPS, TEMPLATES, type Template } from '../templates/starters';

export interface TemplateFilter { search: string; group: string }
export const ALL_TEMPLATES: TemplateFilter = { search: '', group: '' };

/** Searches shop names, in both languages, and the dishes such a shop sells. */
export function findTemplates({ search, group }: TemplateFilter, among: readonly Template[] = TEMPLATES): Template[] {
  const words = search.trim().toLowerCase();
  return among.filter((template) => (!group || template.group === group)
    && (!words || [template, ...template.sections.flatMap((section) => section.dishes)].some(({ nameEn, nameTa }) => `${nameEn} ${nameTa}`.toLowerCase().includes(words))));
}

export function TemplateFilters({ filter, onChange }: { filter: TemplateFilter; onChange: (filter: TemplateFilter) => void }) {
  return (
    <div className="filters admin-filters" role="search">
      <input className="input" type="search" aria-label="Search templates" placeholder="Shop or dish, in English or Tamil" value={filter.search} onChange={(event) => onChange({ ...filter, search: event.target.value })} />
      <select className="input" aria-label="Kind of shop" value={filter.group} onChange={(event) => onChange({ ...filter, group: event.target.value })}>
        <option value="">All kinds of shops</option>
        {Object.entries(GROUPS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </select>
    </div>
  );
}
