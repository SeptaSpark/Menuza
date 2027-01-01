import { useState } from 'react';
import { useBusiness } from '../../auth/BusinessProvider';
import { errorMessage } from '../../services/api';
import { useApi } from '../../services/ApiProvider';
import type { BusinessStatus } from '../../types';
import { onOwnMenu } from '../../utils/catering';
import { Button } from '../Button';
import { ConfirmDialog } from '../Dialog';
import { useToast } from '../Toast';

export function PublishPanel() {
  const api = useApi();
  const notify = useToast();
  const { business, setBusiness } = useBusiness();
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState<'unpublish' | 'publish-empty' | null>(null);
  const published = business.status === 'published';

  const setStatus = async (status: BusinessStatus) => {
    setBusiness(await api.business.update(business.id, { status }));
    notify(status === 'published' ? business.suspended ? 'Saved. Customers will see your menu once SeptaMenu switches it on again.' : 'Your menu is published.' : 'Your menu is unpublished.');
  };

  const publish = async () => {
    setBusy(true);
    try {
      const [categories, items] = await Promise.all([api.menu.listCategories(business.id), api.menu.listItems(business.id)]);
      const visible = new Set(categories.filter((category) => category.enabled).map((category) => category.id));
      if (onOwnMenu(business.catering, items).some((item) => visible.has(item.categoryId))) await setStatus('published');
      else setAsking('publish-empty');
    } catch (cause) {
      notify(errorMessage(cause), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card publish-panel">
      <div>
        <h2>{business.suspended ? 'Your menu is paused' : published ? 'Your menu is published' : 'Your menu is a draft'}</h2>
        <p className="muted">{business.suspended ? 'SeptaMenu has paused this menu, so customers cannot see it for now.' : published ? 'Anyone with your link or QR code can see it.' : 'Only you can see it. Publish it so that customers can open it with your QR code.'}</p>
        {!published && business.listed && <p className="muted">Publishing also puts your restaurant in SeptaMenu’s public restaurant list. To leave it out, turn off “Show my restaurant” below.</p>}
      </div>
      {published ? <Button onClick={() => setAsking('unpublish')}>Unpublish menu</Button> : <Button variant="primary" busy={busy} onClick={() => void publish()}>Publish menu</Button>}
      {asking === 'unpublish' && (
        <ConfirmDialog title="Unpublish your menu?" confirmLabel="Unpublish" onConfirm={() => setStatus('draft')} onClose={() => setAsking(null)}>
          <p>Customers who scan your QR code will see that the menu is not available. Your dishes and settings are kept, and you can publish again at any time.</p>
        </ConfirmDialog>
      )}
      {asking === 'publish-empty' && (
        <ConfirmDialog title="Publish an empty menu?" confirmLabel="Publish anyway" onConfirm={() => setStatus('published')} onClose={() => setAsking(null)}>
          <p>Your menu has no dishes to show yet. Customers who scan your QR code will see an empty menu. It is better to add dishes first.</p>
        </ConfirmDialog>
      )}
    </section>
  );
}
