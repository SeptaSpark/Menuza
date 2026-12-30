import { useState } from 'react';
import { Button, LinkButton } from '../components/Button';
import { ConfirmDialog } from '../components/Dialog';
import { DemoBanner } from '../components/DemoBanner';
import { Figure } from '../components/Figure';
import { PageHero } from '../components/PageHero';
import { EmptyState } from '../components/States';
import { Thumb } from '../components/Thumb';
import { useToast } from '../components/Toast';
import { usePageTitle } from '../hooks/usePageTitle';
import { useAdmin } from '../layouts/AdminLayout';
import { useApi } from '../services/ApiProvider';
import '../styles/owner-pages.css';
import { lookOf } from '../templates/looks';
import type { AdminBusiness } from '../types';
import { shortDate } from '../utils/dates';
import { menuPath } from '../utils/links';

const STATES = { live: 'Live', draft: 'Draft', paused: 'Paused' } as const;
type State = keyof typeof STATES;
const stateOf = ({ status, suspended }: AdminBusiness): State => (suspended ? 'paused' : status === 'published' ? 'live' : 'draft');

export default function AdminPage() {
  usePageTitle('Restaurants');
  const api = useApi();
  const notify = useToast();
  const { overview: { businesses }, showSuspended } = useAdmin();
  const [search, setSearch] = useState('');
  const [state, setState] = useState<State | ''>('');
  const [asking, setAsking] = useState<AdminBusiness | null>(null);

  const words = search.trim().toLowerCase();
  // A number is found however it is spaced, with +91, 0 or nothing before it.
  const digits = /^[\d\s+()-]{4,}$/.test(words) ? words.replace(/\D/g, '').slice(-10) : '';
  const shown = businesses.filter((row) => (!state || stateOf(row) === state)
    && [row.name, row.ownerName, row.ownerEmail, row.phone, row.slug].some((text) => text.toLowerCase().includes(words) || (digits && text.replace(/\D/g, '').includes(digits))));
  const total = (state: State) => businesses.filter((row) => stateOf(row) === state).length;

  const setSuspended = async (row: AdminBusiness, suspended: boolean) => {
    await api.admin.setSuspended(row.id, suspended);
    showSuspended(row.id, suspended);
    notify(suspended ? `${row.name} is paused.` : `${row.name} is switched on again.`);
  };

  return (
    <>
      <PageHero overline="Menuza / Admin" title="Restaurants">Every restaurant on Menuza, and how its menu was used in the last 30 days.</PageHero>
      <dl className="figures" aria-label="Restaurants by state">
        <Figure label="Restaurants" value={businesses.length} />
        <Figure label="Live" value={total('live')} />
        <Figure label="Draft" value={total('draft')} />
        <Figure label="Paused" value={total('paused')} />
      </dl>
      {businesses.length > 0 && (
        <div className="filters admin-filters" role="search">
          <input className="input" type="search" aria-label="Search restaurants" placeholder="Name, owner, email or phone" value={search} onChange={(event) => setSearch(event.target.value)} />
          <select className="input" aria-label="Show" value={state} onChange={(event) => setState((Object.keys(STATES) as State[]).find((key) => key === event.target.value) ?? '')}>
            <option value="">All restaurants</option>
            {Object.entries(STATES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
      )}
      <p className="sr-only" role="status">{words || state ? `${shown.length} found.` : ''}</p>
      {!businesses.length && <EmptyState title="No restaurants yet">A restaurant appears here as soon as its owner finishes the first setup step.</EmptyState>}
      {businesses.length > 0 && !shown.length && <EmptyState title="Nothing found">Try another name, or show all restaurants.</EmptyState>}
      {shown.some((row) => row.menuOpens > 0) && <DemoBanner sampleActivity />}
      {shown.length > 0 && (
        <ul className="row-list">
          {shown.map((row) => (
            <li key={row.id} className="admin-row">
              <Thumb name={row.name} colour={lookOf(row.template)?.colour} />
              <div className="admin-name">
                <strong>{row.name}</strong> <span className={`badge ${stateOf(row) === 'live' ? '' : 'badge-off'}`}>{STATES[stateOf(row)]}</span>
                <p className="muted">{row.ownerName ? `${row.ownerName}, ` : ''}<a href={`mailto:${row.ownerEmail}`}>{row.ownerEmail}</a></p>
                <p className="muted"><a href={`tel:${row.phone.replace(/[^+\d]/g, '')}`}>{row.phone}</a>, joined {shortDate(row.createdAt)}</p>
              </div>
              <dl className="admin-counts">
                <div><dt>Dishes</dt><dd>{row.dishes}</dd></div>
                <div><dt>Menu opens</dt><dd>{row.menuOpens}</dd></div>
                <div><dt>WhatsApp taps</dt><dd>{row.whatsappClicks}</dd></div>
              </dl>
              <div className="admin-actions">
                {stateOf(row) === 'live' && <a className="btn btn-quiet" href={menuPath(row.slug)} target="_blank" rel="noopener" aria-label={`Open the menu of ${row.name}`}>Open menu</a>}
                <LinkButton variant="quiet" to={`/admin/stickers?restaurant=${row.id}`} aria-label={`Stickers of ${row.name}`}>Stickers</LinkButton>
                <LinkButton variant="quiet" to={`/admin/templates?restaurant=${row.id}`} aria-label={`Templates of ${row.name}, ${row.allowedTemplates.length} given`}>Templates ({row.allowedTemplates.length})</LinkButton>
                <Button aria-label={`${row.suspended ? 'Switch on' : 'Pause'} ${row.name}`} onClick={() => setAsking(row)}>{row.suspended ? 'Switch on' : 'Pause'}</Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {asking && (
        <ConfirmDialog
          title={asking.suspended ? `Switch ${asking.name} on again?` : `Pause ${asking.name}?`} confirmLabel={asking.suspended ? 'Switch on' : 'Pause menu'}
          onConfirm={() => setSuspended(asking, !asking.suspended)} onClose={() => setAsking(null)}
        >
          <p>{asking.suspended
            ? asking.status === 'published' ? 'Customers can open the menu again straight away.' : 'The menu stays a draft until the owner publishes it.'
            : 'Customers who scan its QR code will see that the menu is not available. The owner can still sign in and change it, but only you can switch it on again. Nothing is deleted.'}</p>
        </ConfirmDialog>
      )}
    </>
  );
}
