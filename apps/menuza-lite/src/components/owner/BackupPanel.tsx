import { useState } from 'react';
import { useBusiness } from '../../auth/BusinessProvider';
import { errorMessage } from '../../services/api';
import { useApi } from '../../services/ApiProvider';
import { menuBackup } from '../../utils/menuBackup';
import { downloadBlob } from '../../utils/qr';
import { zip } from '../../utils/zip';
import { Button } from '../Button';
import { useToast } from '../Toast';
import { dishes as countDishes } from './plural';

/** The owner's own copy, for when something is deleted by mistake or they leave SeptaMenu. */
export function BackupPanel() {
  const api = useApi();
  const notify = useToast();
  const { business } = useBusiness();
  const [busy, setBusy] = useState(false);

  const download = async () => {
    setBusy(true);
    try {
      const at = new Date();
      const { entries, dishes, missing } = await menuBackup(api, business, at);
      const day = [at.getFullYear(), at.getMonth() + 1, at.getDate()].map((part) => String(part).padStart(2, '0')).join('-');
      downloadBlob(zip(entries, at), `${business.slug}-menu-backup-${day}.zip`);
      if (missing) notify(`Backup saved, but ${missing === 1 ? '1 picture' : `${missing} pictures`} could not be included. Try again later.`, 'error');
      else notify(`Backup saved with ${countDishes(dishes)}.`);
    } catch (cause) {
      notify(errorMessage(cause), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card publish-panel">
      <div>
        <h2>Menu backup</h2>
        <p className="muted">Saves your dishes, prices, combos, packages and pictures to this device as one file. Do this once a month, and before big changes.</p>
      </div>
      <Button busy={busy} onClick={() => void download()}>Download backup</Button>
    </section>
  );
}
