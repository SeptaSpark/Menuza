import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { Button } from '../components/Button';
import { LeaveGuard } from '../components/owner/LeaveGuard';
import { PageHeader } from '../components/PageHeader';
import { EmptyState } from '../components/States';
import { STYLE_NAMES, TemplatePicture } from '../components/TemplateCard';
import { ALL_TEMPLATES, findTemplates, TemplateFilters } from '../components/TemplateFilters';
import { useToast } from '../components/Toast';
import { usePageTitle } from '../hooks/usePageTitle';
import { useAdmin } from '../layouts/AdminLayout';
import { errorMessage } from '../services/api';
import { useApi } from '../services/ApiProvider';
import '../styles/owner-pages.css';
import { lookOf } from '../templates/looks';
import { templateName, TEMPLATES } from '../templates/starters';

const same = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((id) => b.includes(id));

/** All templates, and which of them the chosen restaurant may use. */
export default function AdminTemplatesPage() {
  usePageTitle('Templates');
  const api = useApi();
  const notify = useToast();
  const { overview: { businesses }, showTemplates } = useAdmin();
  const [params, setParams] = useSearchParams();
  const [filter, setFilter] = useState(ALL_TEMPLATES);
  /** Ticks not saved yet, kept for each restaurant while another is looked at. */
  const [drafts, setDrafts] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const business = businesses.find((row) => row.id === params.get('restaurant'));
  const isChanged = (id: string, saved: string[]) => Boolean(drafts[id] && !same(drafts[id], saved));
  const chosen = business ? (drafts[business.id] ?? business.allowedTemplates) : [];
  const changed = business && isChanged(business.id, business.allowedTemplates);
  const losing = changed && business.template && !chosen.includes(business.template) ? business.template : null;
  const shown = findTemplates(filter);
  const allShown = shown.length > 0 && shown.every(({ id }) => chosen.includes(id));

  const choose = (ids: string[]) => { if (business) setDrafts((old) => ({ ...old, [business.id]: ids })); };
  const save = async () => {
    if (!business) return;
    setBusy(true);
    setError(null);
    try {
      await api.admin.setTemplates(business.id, chosen);
      showTemplates(business.id, chosen);
      setDrafts(({ [business.id]: _saved, ...others }) => others);
      notify(`${business.name} can now use ${chosen.length === 1 ? '1 template' : `${chosen.length} templates`}.`);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title="Templates">{`${TEMPLATES.length} ready-made menus. Owners see only the ones you give them.`}</PageHeader>
      <label className="field tp-for">
        <span className="field-label">Restaurant</span>
        <select className="input" value={business?.id ?? ''} disabled={busy} onChange={(event) => { setError(null); setParams(event.target.value ? { restaurant: event.target.value } : {}, { replace: true }); }}>
          <option value="">Choose a restaurant to give it templates</option>
          {businesses.map((row) => <option key={row.id} value={row.id}>{row.name}, {row.ownerEmail}{isChanged(row.id, row.allowedTemplates) ? ' (not saved)' : ''}</option>)}
        </select>
      </label>
      <TemplateFilters filter={filter} onChange={setFilter} />
      {business && (
        <div className="filter-note">
          <span role="status">{chosen.length} of {TEMPLATES.length} given to {business.name}.</span>
          <Button variant="quiet" disabled={!shown.length} onClick={() => choose(allShown ? chosen.filter((id) => !shown.some((row) => row.id === id)) : [...new Set([...chosen, ...shown.map(({ id }) => id)])])}>
            {allShown ? 'Untick' : 'Tick'} {shown.length === TEMPLATES.length ? 'all' : `these ${shown.length}`}
          </Button>
        </div>
      )}
      {!shown.length && <EmptyState title="Nothing found">Try another word, or show all kinds of shops.</EmptyState>}
      <ul className="tp-grid">
        {shown.map((template) => {
          const words = (
            <>
              <TemplatePicture template={template} />
              <span className="tp-words"><span className="sr-only">{template.nameEn}, </span><small>{STYLE_NAMES[lookOf(template.id)?.style ?? 'classic']}{business?.template === template.id ? ', in use now' : ''}</small></span>
            </>
          );
          return (
            <li key={template.id}>
              {business ? (
                <label className="tp-pick">
                  <input
                    type="checkbox" checked={chosen.includes(template.id)} disabled={busy} aria-label={template.nameEn}
                    onChange={(event) => choose(event.target.checked ? [...chosen, template.id] : chosen.filter((id) => id !== template.id))}
                  />
                  {words}
                </label>
              ) : <div className="tp-pick">{words}</div>}
            </li>
          );
        })}
      </ul>
      {business && (
        <div className="save-bar">
          <span className="muted" role="status">{losing ? `${business.name} uses “${templateName(losing)}” now. Its menu will go back to the plain design.` : changed ? 'You have unsaved changes.' : ''}</span>
          {error && <p className="form-error" role="alert">{error}</p>}
          <Button variant="primary" busy={busy} disabled={!changed} onClick={() => void save()}>Save templates</Button>
        </div>
      )}
      <LeaveGuard when={businesses.some((row) => isChanged(row.id, row.allowedTemplates))} />
    </>
  );
}
