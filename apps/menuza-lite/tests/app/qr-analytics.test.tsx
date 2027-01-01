import { fireEvent, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ApiError } from '../../src/services/api';
import { DEMO_ADMIN_EMAIL } from '../../src/services/demo/demoData';
import { createTestApi, renderApp, signIn } from '../support/renderApp';

async function open(path: string, email?: string) {
  const api = createTestApi();
  await signIn(api, email);
  return renderApp(path, api);
}

it('points codes at this site, this restaurant and the chosen table', async () => {
  const { user } = await open('/dashboard/qr');
  const base = `${window.location.origin}/m/marina-spice`;
  expect(await screen.findByRole('link', { name: base })).toHaveAttribute('href', base);
  await user.click(await screen.findByRole('button', { name: 'T02' }));
  expect(screen.getByRole('link', { name: `${base}?table=T02` })).toBeInTheDocument();
  expect(screen.getByRole('img', { name: 'QR code for Marina Spice Kitchen, Table T02' })).toBeInTheDocument();
});

it('adds, names, rejects and removes tables', async () => {
  const { user } = await open('/dashboard/qr', 'meena@demo.menuza');
  expect(await screen.findByText('No table codes yet')).toBeInTheDocument();
  const count = screen.getByLabelText('Tables to add');
  await user.clear(count);
  await user.type(count, '500');
  await user.click(screen.getByRole('button', { name: 'Add tables' }));
  expect(count).toHaveAccessibleDescription(/1 to 50/);
  await user.clear(count);
  await user.type(count, '2');
  await user.click(screen.getByRole('button', { name: 'Add tables' }));
  expect(await screen.findByRole('button', { name: 'T02' })).toBeInTheDocument();

  const name = screen.getByLabelText('Or add one by name');
  await user.type(name, 't01');
  await user.click(screen.getByRole('button', { name: 'Add' }));
  expect(name).toHaveAccessibleDescription(/already exists/);
  await user.clear(name);
  await user.type(name, 'patio-1');
  await user.click(screen.getByRole('button', { name: 'Add' }));
  expect(await screen.findByRole('button', { name: 'PATIO-1' })).toBeInTheDocument();
  await user.selectOptions(screen.getByLabelText('Sticker for'), 'All 3 tables');
  expect(screen.getByText(/3 stickers, one for each table, on 1 A4 page\./)).toBeInTheDocument();
  await user.click(screen.getByRole('radio', { name: /Large/ }));
  expect(screen.getByText(/3 stickers, one for each table, on 3 A4 pages\./)).toBeInTheDocument();
  await user.click(screen.getByRole('radio', { name: 'Table tent' }));
  expect(screen.getByText(/3 table tents, one for each table, on 2 A4 pages\./)).toBeInTheDocument();
  expect(screen.queryByRole('group', { name: 'Size' })).not.toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Remove table T01' }));
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Remove table' }));
  await vi.waitFor(() => expect(screen.queryByRole('button', { name: 'T01' })).not.toBeInTheDocument());
});

it('waits for the logo, and says so when it does not come', async () => {
  const loads: HTMLImageElement[] = [];
  vi.stubGlobal('Image', class { constructor() { const image = document.createElement('img'); loads.push(image); return image; } });
  const api = createTestApi();
  await signIn(api);
  vi.spyOn(api.images, 'url').mockReturnValue('https://pictures.example/logo.png');
  const { user } = renderApp('/dashboard/qr', api);
  const sheet = await screen.findByRole('button', { name: 'Download A4 sheet (PDF)' });
  expect(sheet).toBeDisabled();
  await user.click(screen.getByRole('radio', { name: 'Round' }));
  expect(sheet).toBeEnabled();
  await user.click(screen.getByRole('radio', { name: 'Upright' }));
  fireEvent.error(loads.at(-1) as HTMLImageElement);
  expect(await screen.findByText(/The logo could not be loaded/)).toBeVisible();
  expect(sheet).toBeEnabled();
  await user.click(screen.getByRole('button', { name: 'Try again' }));
  expect(sheet).toBeDisabled();
  fireEvent.load(loads.at(-1) as HTMLImageElement);
  await vi.waitFor(() => expect(sheet).toBeEnabled());
  expect(screen.queryByText(/The logo could not be loaded/)).not.toBeInTheDocument();
  vi.unstubAllGlobals();
});

it('lets the team print stickers for any restaurant', async () => {
  const { user } = await open('/admin', DEMO_ADMIN_EMAIL);
  await user.click(await screen.findByRole('link', { name: 'Stickers of Marina Spice Kitchen' }));
  expect(await screen.findByRole('img', { name: 'QR code for Marina Spice Kitchen, whole restaurant' })).toBeInTheDocument();
  await user.selectOptions(screen.getByLabelText('Sticker for'), 'Table T02');
  expect(screen.getByRole('img', { name: 'QR code for Marina Spice Kitchen, Table T02' })).toBeInTheDocument();
  // Another restaurant starts afresh, with its own tables.
  await user.selectOptions(screen.getByLabelText('Restaurant'), screen.getByRole('option', { name: /Mylapore Coffee House/ }));
  expect(screen.getByRole('img', { name: 'QR code for Mylapore Coffee House, whole restaurant' })).toBeInTheDocument();
  expect(screen.getByText(/has no table codes/)).toBeInTheDocument();
});

it('shows only recorded activity, and an empty state when there is none', async () => {
  const { api, user } = await open('/dashboard/analytics', 'meena@demo.menuza');
  expect(await screen.findByText('No activity in this period')).toBeInTheDocument();
  const mine = await api.business.getMine();
  const visit = { businessId: mine?.id ?? '', language: 'ta', tableCode: null } as const;
  await api.auth.signOut();
  await api.publicMenu.track({ ...visit, type: 'menu_open' });
  await api.publicMenu.track({ ...visit, type: 'item_view', itemId: 'demo-mylapore-i1' });
  await signIn(api, 'meena@demo.menuza');
  await user.click(await screen.findByRole('button', { name: 'Today' }));
  expect((await screen.findByText('Menu opens', { selector: 'dt' })).nextSibling).toHaveTextContent('1');
  expect(screen.getByText('WhatsApp order taps').nextSibling).toHaveTextContent('0');
  expect(within(screen.getByRole('region', { name: 'Most viewed dishes' })).getByText('Degree Coffee')).toBeInTheDocument();
  expect(screen.getByText('No visits from table QR codes in this period.')).toBeInTheDocument();
});

it('says so when figures cannot be loaded', async () => {
  const api = createTestApi();
  await signIn(api);
  vi.spyOn(api.analytics, 'summary').mockRejectedValue(new ApiError('network', 'Could not reach SeptaMenu.'));
  renderApp('/dashboard/analytics', api);
  expect(await screen.findByText('Could not reach SeptaMenu.')).toBeInTheDocument();
});
