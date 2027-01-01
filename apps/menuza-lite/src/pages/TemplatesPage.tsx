import { useState } from 'react';
import { useBusiness } from '../auth/BusinessProvider';
import { Button } from '../components/Button';
import { TemplateDialog } from '../components/owner/TemplateDialog';
import { PageHeader } from '../components/PageHeader';
import { EmptyState } from '../components/States';
import { STYLE_NAMES, TemplatePicture } from '../components/TemplateCard';
import { ALL_TEMPLATES, findTemplates, TemplateFilters } from '../components/TemplateFilters';
import { useToast } from '../components/Toast';
import { usePageTitle } from '../hooks/usePageTitle';
import { errorMessage } from '../services/api';
import { useApi } from '../services/ApiProvider';
import '../styles/owner-pages.css';
import { lookOf } from '../templates/looks';
import { TEMPLATES, type Template } from '../templates/starters';

/** The templates the SeptaMenu team has given this restaurant. The database refuses any other. */
export default function TemplatesPage() {
  usePageTitle('Templates');
  const api = useApi();
  const notify = useToast();
  const { business, setBusiness } = useBusiness();
  const [filter, setFilter] = useState(ALL_TEMPLATES);
  const [open, setOpen] = useState<Template | null>(null);
  const [busy, setBusy] = useState(false);

  const mine = TEMPLATES.filter(({ id }) => business.allowedTemplates.includes(id));
  const shown = findTemplates(filter, mine);
  const removeDesign = async () => {
    setBusy(true);
    try {
      setBusiness(await api.business.update(business.id, { template: null }));
      notify('Your menu is back to the plain design.');
    } catch (cause) {
      notify(errorMessage(cause), 'error');
    } finally {
      setBusy(false);
    }
  };

  if (!mine.length) {
    return (
      <>
        <PageHeader title="Templates" />
        <EmptyState title="No templates yet">The SeptaMenu team chooses the menu templates for each restaurant. Ask them for one that suits your shop. Until then you can choose your colour, logo and cover photo in Settings.</EmptyState>
      </>
    );
  }
  return (
    <>
      <PageHeader title="Templates" action={business.template && <Button busy={busy} onClick={() => void removeDesign()}>Use plain design</Button>}>
        Ready-made designs for your menu, with dish names to start from. Your own dishes never change.
      </PageHeader>
      {mine.length > 6 && <TemplateFilters filter={filter} onChange={setFilter} />}
      {!shown.length && <EmptyState title="Nothing found">Try another word, or show all kinds of shops.</EmptyState>}
      <ul className="tp-grid">
        {shown.map((template) => (
          <li key={template.id}>
            <button type="button" className="tp-pick" aria-haspopup="dialog" aria-label={`${template.nameEn}${business.template === template.id ? ', in use' : ''}`} onClick={() => setOpen(template)}>
              <TemplatePicture template={template} />
              <span className="tp-words"><small>{business.template === template.id ? <span className="badge">In use</span> : STYLE_NAMES[lookOf(template.id)?.style ?? 'classic']}</small></span>
            </button>
          </li>
        ))}
      </ul>
      {open && <TemplateDialog template={open} onClose={() => setOpen(null)} />}
    </>
  );
}
