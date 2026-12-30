import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { SelectField } from '../components/Field';
import { PageHeader } from '../components/PageHeader';
import { LocalAddressNotice, StickerStudio } from '../components/qr/StickerStudio';
import { EmptyState } from '../components/States';
import { usePageTitle } from '../hooks/usePageTitle';
import { useAdmin } from '../layouts/AdminLayout';
import '../styles/owner-pages.css';

/** The team prints stickers for a restaurant and hands them over. */
export default function AdminStickersPage() {
  usePageTitle('Stickers');
  const { businesses } = useAdmin().overview;
  const [params, setParams] = useSearchParams();
  const [selected, setSelected] = useState<string | null>(null);
  const business = businesses.find((row) => row.id === params.get('restaurant'));

  return (
    <>
      <PageHeader title="Stickers">Print QR stickers for a restaurant and hand them over. Owners can download the same ones themselves.</PageHeader>
      <div className="tp-for">
        <SelectField label="Restaurant" value={business?.id ?? ''} onChange={(event) => { setSelected(null); setParams(event.target.value ? { restaurant: event.target.value } : {}, { replace: true }); }}>
          <option value="">Choose a restaurant</option>
          {businesses.map((row) => <option key={row.id} value={row.id}>{row.name}, {row.ownerEmail}</option>)}
        </SelectField>
      </div>
      {!business && <EmptyState title="Choose a restaurant above">Its name, logo, colour and tables fill the stickers by themselves.</EmptyState>}
      {business && (
        <>
          {business.suspended ? <p className="notice">This menu is paused, so customers who scan will see “not available”.</p>
            : business.status === 'draft' && <p className="notice">This menu is not published yet, so customers who scan will see “not available”.</p>}
          <LocalAddressNotice />
          <StickerStudio key={business.id} shop={business} tables={business.tables} selected={selected} onSelect={setSelected} />
          {!business.tables.length && <p className="muted">This restaurant has no table codes. Its owner can add them under QR stickers.</p>}
        </>
      )}
    </>
  );
}
