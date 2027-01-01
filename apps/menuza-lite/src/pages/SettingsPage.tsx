import { useState } from 'react';
import { useBusiness } from '../auth/BusinessProvider';
import { LinkButton } from '../components/Button';
import { ConfirmDialog } from '../components/Dialog';
import { BackupPanel } from '../components/owner/BackupPanel';
import { toBusinessDraft } from '../components/owner/businessDraft';
import { BusinessForm, type BusinessImages } from '../components/owner/BusinessForm';
import { DirectoryPanel } from '../components/owner/DirectoryPanel';
import { PublishPanel } from '../components/owner/PublishPanel';
import { saveWithImages } from '../components/owner/saveWithImages';
import { publicOrigin } from '../config';
import { PageHeader } from '../components/PageHeader';
import { useToast } from '../components/Toast';
import { usePageTitle } from '../hooks/usePageTitle';
import { useApi } from '../services/ApiProvider';
import '../styles/owner-pages.css';
import { templateName } from '../templates/starters';
import { menuUrl } from '../utils/links';
import type { BusinessDraft } from '../validation';

export default function SettingsPage() {
  usePageTitle('Settings');
  const api = useApi();
  const notify = useToast();
  const { business, setBusiness } = useBusiness();
  const [slugQuestion, setSlugQuestion] = useState<{ slug: string; answer: (confirmed: boolean) => void } | null>(null);

  const save = async (draft: BusinessDraft, images: BusinessImages, changes: Partial<BusinessDraft>) => {
    if (changes.slug !== undefined) {
      const confirmed = await new Promise<boolean>((answer) => setSlugQuestion({ slug: draft.slug, answer }));
      if (!confirmed) return false;
    }
    const saved = await saveWithImages(api, business.id, async (put) => {
      const logoPath = await put('logo', images.logo, business.logoPath);
      const coverPath = await put('cover', images.cover, business.coverPath);
      const patch = { ...changes, ...(logoPath !== undefined && { logoPath }), ...(coverPath !== undefined && { coverPath }) };
      return Object.keys(patch).length ? api.business.update(business.id, patch) : business;
    });
    setBusiness(saved);
    notify('Settings saved.');
    return true;
  };

  return (
    <>
      <PageHeader title="Settings" />
      <PublishPanel />
      <DirectoryPanel />
      <section className="card publish-panel">
        <div>
          <h2>Menu templates</h2>
          <p className="muted">{business.template ? `Your menu uses the “${templateName(business.template)}” design.` : 'Ready-made designs for your kind of shop, chosen by the SeptaMenu team.'}</p>
        </div>
        <LinkButton to="/dashboard/templates">See templates</LinkButton>
      </section>
      <BusinessForm initial={toBusinessDraft(business)} logoPath={business.logoPath} coverPath={business.coverPath} submitLabel="Save settings" onSubmit={save} />
      <BackupPanel />
      <section className="card publish-panel">
        <div>
          <h2>Help from SeptaMenu</h2>
          <p className="muted">Ask the team a question, and read the answers to earlier ones.</p>
        </div>
        <LinkButton to="/dashboard/support">Open support</LinkButton>
      </section>
      {slugQuestion && (
        <ConfirmDialog
          title="Change your menu web address?" confirmLabel="Change address"
          onConfirm={async () => slugQuestion.answer(true)}
          onClose={() => {
            // After a confirmation this second answer has no effect.
            slugQuestion.answer(false);
            setSlugQuestion(null);
          }}
        >
          <p><strong>QR codes you have already printed keep working.</strong> The old address stays yours and opens the same menu. New codes will use the new address.</p>
          <p className="address-change">Old: {menuUrl(publicOrigin(), business.slug)}<br />New: {menuUrl(publicOrigin(), slugQuestion.slug)}</p>
        </ConfirmDialog>
      )}
    </>
  );
}
