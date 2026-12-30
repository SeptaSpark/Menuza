import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CardDish, CardSection } from '../../src/menuScan/scan';
import { scanCard } from '../../src/menuScan/scan';
import { ApiError, type MenuzaApi } from '../../src/services/api';
import { findPhotoProblems } from '../../src/menuScan/pages';
import { createTestApi, renderApp, signIn } from '../support/renderApp';

vi.mock('../../src/menuScan/scan', () => ({ scanCard: vi.fn() }));
vi.mock('../../src/menuScan/pages', async (original) => ({ ...await original<typeof import('../../src/menuScan/pages')>(), findPhotoProblems: vi.fn() }));
const MARINA = 'demo-marina';
const read = vi.mocked(scanCard);
const dish = (nameEn: string, price: string, over: Partial<CardDish> = {}): CardDish => ({ nameEn, nameTa: '', price, priceSure: true, otherPrice: null, nameSure: true, foodType: 'veg', picture: 'data:image/png;base64,AA', ...over });
const card = (...dishes: CardDish[]): CardSection[] => [{ nameEn: 'Snacks', nameTa: '', dishes }];
const photo = new File(['x'], 'card.jpg', { type: 'image/jpeg' });

let api: MenuzaApi;
beforeEach(async () => {
  api = createTestApi();
  await signIn(api);
  read.mockReset();
  vi.mocked(findPhotoProblems).mockReset().mockResolvedValue(new Set());
});
const scan = async (sections: CardSection[]) => {
  read.mockResolvedValue(sections);
  const view = renderApp('/dashboard/scan', api);
  await view.user.upload(await screen.findByLabelText('Choose photos or a PDF'), photo);
  return view;
};
const line = (name: string) => within(screen.getByRole('listitem', { name }));
const dishNames = async () => (await api.menu.listItems(MARINA)).map(({ nameEn }) => nameEn);

describe('scanning a menu card', () => {
  it('is offered on the Menu page', async () => {
    const { user } = renderApp('/dashboard/menu', api);
    await user.click(await screen.findByRole('link', { name: 'Scan a menu card' }));
    expect(await screen.findByText(/about 8 MB is downloaded/)).toBeVisible();
    expect(screen.getByText(/stays on this device/)).toBeVisible();
  });

  it('adds nothing until each doubtful place is settled', async () => {
    const { user, router } = await scan(card(dish('Test Bajji', '40'), dish('Test Bonda', '246', { priceSure: false }), dish('Test Cooler', '60', { foodType: null })));
    expect(await screen.findByRole('heading', { name: 'Check what was read' })).toHaveFocus();
    expect(screen.getByText('2 to check')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Add 3 dishes' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Settle the 2 marked places first');
    expect(line('Test Bonda').getByLabelText('Price')).toHaveFocus();
    expect(await dishNames()).not.toContain('Test Bajji');

    await user.click(screen.getByRole('button', { name: 'Next to check' }));
    expect(line('Test Cooler').getByLabelText('Food type')).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Mark the rest as veg' }));
    await user.clear(line('Test Bonda').getByLabelText('Price'));
    await user.type(line('Test Bonda').getByLabelText('Price'), '240');
    await user.click(screen.getByRole('button', { name: 'Add 3 dishes' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/dashboard/menu'));
    const items = await api.menu.listItems(MARINA);
    expect(items.filter(({ nameEn }) => nameEn.startsWith('Test ')).map(({ nameEn, price }) => [nameEn, price])).toEqual([['Test Bajji', 40], ['Test Bonda', 240], ['Test Cooler', 60]]);
    expect((await api.menu.listCategories(MARINA)).some(({ nameEn }) => nameEn === 'Snacks')).toBe(true);
  });

  it('takes the owner’s word for a doubtful price, and leaves unticked dishes out', async () => {
    const { user, router } = await scan(card(dish('Test Bajji', '40', { priceSure: false }), dish('Test Bonda', '', { priceSure: false })));
    await user.click(await screen.findByRole('button', { name: 'Test Bajji, ₹40: this is right' }));
    expect(line('Test Bonda').queryByRole('button', { name: /this is right/ })).not.toBeInTheDocument();
    await user.click(line('Test Bonda').getByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: 'Add 1 dish' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/dashboard/menu'));
    expect(await dishNames()).not.toContain('Test Bonda');
  });

  it('carries on after a lost connection without adding a dish twice', async () => {
    const existing = (await dishNames())[0] ?? '';
    const { user, router } = await scan(card(dish(existing, '10'), dish('Test One', '10'), dish('Test Two', '20')));
    expect(await screen.findByText('On your menu')).toBeVisible();
    const create = api.menu.createItem.bind(api.menu);
    let calls = 0;
    vi.spyOn(api.menu, 'createItem').mockImplementation((...args) => ((calls += 1) === 2 ? Promise.reject(new ApiError('network', 'No connection.')) : create(...args)));
    await user.click(screen.getByRole('button', { name: 'Add 2 dishes' }));
    expect(await screen.findByText(/No connection\..*Press the button again/)).toBeVisible();
    await user.click(await screen.findByRole('button', { name: 'Add 1 dish' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/dashboard/menu'));
    expect((await dishNames()).filter((name) => /^Test/.test(name))).toEqual(['Test One', 'Test Two']);
  });

  it('offers both values when a rupee sign may have been read as a digit', async () => {
    const { user } = await scan(card(dish('Test Bajji', '45', { priceSure: false, otherPrice: '245' })));
    expect(await screen.findByText(/Two ways to read it/)).toBeVisible();
    expect(screen.queryByRole('button', { name: /this is right/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Test Bajji is ₹245' }));
    expect(line('Test Bajji').getByLabelText('Price')).toHaveValue('245');
    expect(screen.getByText('All marked places are settled.')).toBeVisible();
  });

  it('warns about a poor photo, but lets the owner use it', async () => {
    vi.mocked(findPhotoProblems).mockResolvedValue(new Set(['dark'] as const));
    const { user } = await scan(card(dish('Test Bajji', '40')));
    expect(await screen.findByRole('heading', { name: 'This photo looks too dark' })).toHaveFocus();
    expect(screen.getByLabelText('Take another')).toBeInTheDocument();
    expect(read).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Use it anyway' }));
    expect(await screen.findByText('Check what was read')).toBeVisible();
  });

  it('asks before the read dishes are lost', async () => {
    const { user, router } = await scan(card(dish('Test Bajji', '40')));
    await screen.findByText('Check what was read');
    void router.navigate('/dashboard/qr');
    expect(await screen.findByRole('heading', { name: 'Leave without saving?' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Leave page' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/dashboard/qr'));
  });

  it('explains when nothing was found or the reader fails, and can be cancelled', async () => {
    const { user } = await scan([]);
    expect(await screen.findByText(/No dishes with prices were found/)).toBeVisible();
    read.mockRejectedValueOnce(new ApiError('unknown', 'The text reader could not be loaded.'));
    await user.upload(screen.getByLabelText('Choose photos or a PDF'), photo);
    expect(await screen.findByText('The text reader could not be loaded.')).toBeVisible();
    let signal: AbortSignal | undefined;
    read.mockImplementationOnce((_files, onStep, given) => {
      signal = given;
      onStep({ step: 'reading', share: 0.4, page: 1, pages: 2 });
      return new Promise((_, reject) => given.addEventListener('abort', () => reject(new DOMException('Cancelled', 'AbortError'))));
    });
    await user.upload(screen.getByLabelText('Choose photos or a PDF'), photo);
    expect(await screen.findByText('Reading page 1 of 2…')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(signal?.aborted).toBe(true);
    expect(screen.getByLabelText('Choose photos or a PDF')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('needs an English name for a category that is only in Tamil', async () => {
    const { user } = await scan([{ nameEn: '', nameTa: 'சிறப்பு', dishes: [dish('Test Bajji', '40')] }]);
    expect(await screen.findByText('1 to check')).toBeVisible();
    await user.type(screen.getByLabelText('Category'), 'Specials');
    expect(screen.getByText('All marked places are settled.')).toBeVisible();
  });
});
