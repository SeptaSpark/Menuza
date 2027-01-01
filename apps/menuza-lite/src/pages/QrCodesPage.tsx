import { useCallback, useState, type FormEvent } from 'react';
import { useBusiness } from '../auth/BusinessProvider';
import { Button, LinkButton } from '../components/Button';
import { ConfirmDialog } from '../components/Dialog';
import { TextField } from '../components/Field';
import { PageHeader } from '../components/PageHeader';
import { ALL_TABLES, LocalAddressNotice, StickerStudio } from '../components/qr/StickerStudio';
import { EmptyState, ErrorState, ListLoader } from '../components/States';
import { useToast } from '../components/Toast';
import { useLoad } from '../hooks/useLoad';
import { usePageTitle } from '../hooks/usePageTitle';
import { errorMessage } from '../services/api';
import { useApi } from '../services/ApiProvider';
import '../styles/qr.css';
import type { RestaurantTable } from '../types';
import { byTableCode, normalizeTableCode } from '../utils/links';
import { nextTableCodes } from '../utils/qr';

const MAX_AT_ONCE = 50;
const byCode = (a: RestaurantTable, b: RestaurantTable) => byTableCode(a.code, b.code);

const showStudio = () => document.getElementById('qr-studio-title')?.scrollIntoView({ block: 'center' });

export default function QrCodesPage() {
  usePageTitle('QR stickers');
  const api = useApi();
  const notify = useToast();
  const { business } = useBusiness();
  const tables = useLoad(useCallback(() => api.tables.list(business.id), [api, business.id]));
  const [selected, setSelected] = useState<string | null>(null);
  const [removing, setRemoving] = useState<RestaurantTable | null>(null);
  const [count, setCount] = useState('5');
  const [name, setName] = useState('');
  const [errors, setErrors] = useState<{ count?: string; name?: string }>({});
  const [adding, setAdding] = useState<'count' | 'name' | null>(null);

  const list = [...(tables.data ?? [])].sort(byCode);

  const add = async (codes: string[], from: 'count' | 'name') => {
    setAdding(from);
    try {
      const added = await api.tables.create(business.id, codes);
      tables.setData((old) => [...(old ?? []), ...added]);
      setName('');
      notify(added.length === 1 ? `Table ${codes[0]} added` : `${added.length} tables added`);
    } catch (error) {
      notify(errorMessage(error), 'error');
    } finally {
      setAdding(null);
    }
  };

  const addMany = (event: FormEvent) => {
    event.preventDefault();
    const number = Number(count);
    if (!Number.isInteger(number) || number < 1 || number > MAX_AT_ONCE) return setErrors({ count: `Enter a number from 1 to ${MAX_AT_ONCE}.` });
    setErrors({});
    void add(nextTableCodes(list.map((table) => table.code), number), 'count');
  };
  const addNamed = (event: FormEvent) => {
    event.preventDefault();
    const wanted = normalizeTableCode(name);
    if (!wanted) return setErrors({ name: 'Use up to 12 letters, numbers or hyphens, like T12 or PATIO-1.' });
    if (list.some((table) => table.code === wanted)) return setErrors({ name: `Table ${wanted} already exists.` });
    setErrors({});
    void add([wanted], 'name');
  };

  return (
    <>
      <PageHeader title="QR stickers">Print these once. Menu and price changes appear without printing again.</PageHeader>

      {business.status === 'draft' && (
        <p className="notice">Your menu is not published yet, so customers who scan will see “not available”. <LinkButton variant="quiet" to="/dashboard/settings">Publish in Settings</LinkButton></p>
      )}
      <LocalAddressNotice />

      <StickerStudio shop={business} tables={list.map((table) => table.code)} selected={selected} onSelect={setSelected} />

      <section className="card stack" aria-labelledby="tables-title">
        <div className="page-header">
          <div><h2 id="tables-title">Table codes</h2><p className="muted">Optional. Each table gets its own code, so you know where an order comes from.</p></div>
          {list.length > 1 && <Button onClick={() => { setSelected(ALL_TABLES); showStudio(); }}>Stickers for all tables</Button>}
        </div>
        {tables.error ? <ErrorState message={tables.error} onRetry={tables.reload} />
          : tables.loading ? <ListLoader rows={2} />
            : list.length === 0 ? <EmptyState title="No table codes yet">Say how many tables you have and SeptaMenu will number them.</EmptyState>
              : (
                <ul className="table-list">
                  {list.map((table) => (
                    <li key={table.id} className={table.code === selected ? 'is-selected' : ''}>
                      <button type="button" className="table-open" aria-pressed={table.code === selected} onClick={() => { setSelected(table.code); showStudio(); }}>{table.code}</button>
                      <button type="button" className="icon-btn" aria-label={`Remove table ${table.code}`} onClick={() => setRemoving(table)}>✕</button>
                    </li>
                  ))}
                </ul>
              )}
        {!tables.loading && !tables.error && (
          <div className="form-grid">
            <form className="inline-form" onSubmit={addMany} noValidate>
              <TextField label="Tables to add" type="number" inputMode="numeric" min={1} max={MAX_AT_ONCE} value={count} error={errors.count} onChange={(event) => setCount(event.target.value)} />
              <Button type="submit" busy={adding === 'count'}>Add tables</Button>
            </form>
            <form className="inline-form" onSubmit={addNamed} noValidate>
              <TextField label="Or add one by name" placeholder="PATIO-1" maxLength={12} autoCapitalize="characters" value={name} error={errors.name} onChange={(event) => setName(event.target.value)} />
              <Button type="submit" busy={adding === 'name'}>Add</Button>
            </form>
          </div>
        )}
      </section>

      {removing && (
        <ConfirmDialog
          title={`Remove table ${removing.code}?`} confirmLabel="Remove table" onClose={() => setRemoving(null)}
          onConfirm={async () => {
            await api.tables.remove(removing.id);
            tables.setData((old) => old?.filter((table) => table.id !== removing.id));
            notify(`Table ${removing.code} removed`);
          }}
        >
          <p>A code already printed for this table still opens your menu and still puts {removing.code} in the order message. Its visits are no longer counted by table.</p>
        </ConfirmDialog>
      )}
    </>
  );
}
