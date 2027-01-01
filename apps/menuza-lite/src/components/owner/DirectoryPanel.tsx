import { useState } from 'react';
import { Link } from 'react-router';
import { useBusiness } from '../../auth/BusinessProvider';
import { errorMessage } from '../../services/api';
import { useApi } from '../../services/ApiProvider';
import { Switch } from '../Field';
import { useToast } from '../Toast';

/** Whether the restaurant appears in the public list. The database leaves it out as soon as this is off. */
export function DirectoryPanel() {
  const api = useApi();
  const notify = useToast();
  const { business, setBusiness } = useBusiness();
  const [busy, setBusy] = useState(false);
  const live = business.status === 'published' && !business.suspended;

  const change = async (listed: boolean) => {
    setBusy(true);
    try {
      setBusiness(await api.business.update(business.id, { listed }));
      notify(listed ? live ? 'Your restaurant is in the public list.' : 'Saved. It will be in the public list once customers can see your menu.' : 'Your restaurant is not in the public list any more.');
    } catch (cause) {
      notify(errorMessage(cause), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card publish-panel" aria-labelledby="directory-title">
      <div>
        <h2 id="directory-title">Public restaurant list</h2>
        <p className="muted">
          {!business.listed ? 'Your restaurant is not in the list. Switch it on so that people can find you without your QR code. The list, which is also on SeptaMenu’s home page, shows your name, description, address, hours and pictures.'
            : live ? 'Anyone can find your restaurant, its address and its hours in the list.' : 'Your restaurant joins the list when customers can see your menu.'}
          {' '}<Link to="/explore" target="_blank" rel="noopener">See the list</Link>
        </p>
      </div>
      <Switch label="Show my restaurant" checked={business.listed} disabled={busy} onChange={(listed) => void change(listed)} />
    </section>
  );
}
