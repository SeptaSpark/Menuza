import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MenuzaApi } from '../../src/services/api';
import { indianDay } from '../../src/utils/catering';
import { createTestApi, memoryStorage, renderApp, signIn } from '../support/renderApp';

const MARINA = 'demo-marina';
let api: MenuzaApi;
let storage: ReturnType<typeof memoryStorage>;
beforeEach(() => {
  window.sessionStorage.clear();
  storage = memoryStorage();
  api = createTestApi(storage);
});
/** Works on the same data as the customer, from another device. */
async function owner(email = 'arun@demo.menuza') {
  const own = new Map<string, string>();
  const other = createTestApi({
    getItem: (key) => (key.endsWith('.session') ? own.get(key) ?? null : storage.getItem(key)),
    setItem: (key, value) => (key.endsWith('.session') ? void own.set(key, value) : storage.setItem(key, value)),
    removeItem: (key) => (key.endsWith('.session') ? void own.delete(key) : storage.removeItem(key)),
  });
  await signIn(other, email);
  return other;
}
const dishId = async (own: MenuzaApi, business: string, name: string) => (await own.menu.listItems(business)).find((item) => item.nameEn === name)?.id ?? '';
type User = ReturnType<typeof renderApp>['user'];
async function toDishes(user: User, members: string) {
  await user.type(await screen.findByLabelText('Number of members'), members);
  await user.click(screen.getByRole('button', { name: 'Choose dishes' }));
}
const pick = (user: User, name: string) => user.click(screen.getByRole('button', { name: new RegExp(`^(Veg|Non-veg) ?${name}`) }));
const toQuote = async (user: User) => user.click(screen.getAllByRole('button', { name: /Quotation/ }).at(-1) as HTMLElement);
const send = () => screen.getByRole('link', { name: 'Send on WhatsApp' });

describe('a customer', () => {
  it('must say how many people will eat before seeing dishes', async () => {
    const { user } = renderApp('/m/kaveri-catering?step=dishes', api);
    const members = await screen.findByLabelText('Number of members');
    expect(members).toHaveValue('');
    await user.click(screen.getByRole('button', { name: 'Choose dishes' }));
    expect(screen.getByText('Enter the number of members, like 150.')).toBeVisible();
    await toDishes(user, '49');
    expect(screen.getByText('The smallest function we take is 50 members.')).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Choose your dishes' })).not.toBeInTheDocument();
  });

  it('fills the leaf, sees every amount and sends an enquiry', async () => {
    const track = vi.spyOn(api.publicMenu, 'track');
    const { user } = renderApp('/m/kaveri-catering', api);
    await user.click(await screen.findByRole('radio', { name: 'Wedding' }));
    await toDishes(user, '200');
    await pick(user, 'Vegetable Biryani');
    await pick(user, 'Sambar');
    await pick(user, 'Rasam');
    const leaf = screen.getByRole('region', { name: 'Your banana leaf' });
    await user.click(within(leaf).getByRole('button', { name: 'Take Rasam off the leaf' }));
    expect(within(leaf).getAllByRole('button')).toHaveLength(2);
    expect(screen.getByText('₹22,000')).toBeVisible();
    await toQuote(user);
    expect(screen.getByRole('row', { name: /Vegetable Biryani/ })).toHaveTextContent('₹90 × 200₹18,000');
    expect(screen.getByRole('row', { name: /Price per person/ })).toHaveTextContent('₹110');
    expect(screen.getByRole('row', { name: /Approximate total/ })).toHaveTextContent('₹22,000');
    expect(screen.getByText(/This is an estimate, not a confirmed order/)).toBeVisible();
    await user.type(screen.getByLabelText('Note for Kaveri Catering (optional)'), 'No garlic');
    await waitFor(() => expect(send()).toHaveAttribute('href'));
    const text = new URL(send().getAttribute('href') ?? '').searchParams.get('text');
    expect(text).toContain('Number of members: 200\nOccasion: Wedding');
    expect(text).toContain('Approximate total: ₹22,000\n\nNote: No garlic');
    await user.click(send());
    expect(track.mock.calls.map(([event]) => event.type)).toEqual(['menu_open', 'whatsapp_click']);
    await user.click(screen.getByRole('button', { name: 'Start a new leaf' }));
    expect(await screen.findByLabelText('Number of members')).toHaveValue('');
  });

  it('cannot choose a day inside the notice period', async () => {
    const { user } = renderApp('/m/kaveri-catering', api);
    const date = await screen.findByLabelText('Date');
    await user.type(date, indianDay(Date.now(), 4));
    expect(screen.getByText(/Too soon\. The first date you can choose is/)).toBeVisible();
    await toDishes(user, '100');
    expect(screen.queryByRole('heading', { name: 'Choose your dishes' })).not.toBeInTheDocument();
    await user.clear(date);
    await user.type(date, indianDay(Date.now(), 5));
    await user.click(screen.getByRole('button', { name: 'Choose dishes' }));
    expect(screen.getByRole('heading', { name: 'Choose your dishes' })).toBeVisible();
  });

  it('hears about a new price and a dropped dish, and cannot send before accepting', async () => {
    const { user } = renderApp('/m/kaveri-catering', api);
    await toDishes(user, '100');
    for (const name of ['Idli', 'Sambar', 'Kesari']) await pick(user, name);
    const ravi = await owner('ravi@demo.menuza');
    await ravi.menu.updateItem(await dishId(ravi, 'demo-kaveri', 'Idli'), { price: 30 });
    await ravi.menu.updateItem(await dishId(ravi, 'demo-kaveri', 'Kesari'), { available: false });
    await toQuote(user);
    expect(await screen.findByText('Idli is now ₹30 per person. It was ₹25.')).toBeVisible();
    expect(screen.getByText('Kesari is no longer offered.')).toBeVisible();
    expect(send()).not.toHaveAttribute('href');
    await user.click(screen.getByRole('button', { name: 'OK, update my leaf' }));
    expect(screen.getByRole('row', { name: /Approximate total/ })).toHaveTextContent('₹5,000');
    expect(send()).toHaveAttribute('href');
  });

  it('chooses a package, adds a dish, and can take the package apart', async () => {
    const { user } = renderApp('/m/kaveri-catering', api);
    // Packages can be read before anything is filled in.
    const packages = await screen.findByRole('region', { name: 'Packages' });
    expect(packages).toHaveTextContent('₹299 per person');
    await user.click(screen.getByRole('button', { name: 'Choose this package: Biryani Feast' }));
    expect(screen.getByText('Enter the number of members, like 150.')).toBeVisible();
    await toDishes(user, '100');
    expect(screen.getByRole('button', { name: 'Chosen: Biryani Feast' })).toHaveAttribute('aria-pressed', 'true');
    // A dish of the package cannot be charged again or taken off on its own.
    expect(screen.getByRole('button', { name: /^Non-veg ?Chicken Curry/ })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Take Chicken Curry off the leaf' })).not.toBeInTheDocument();
    await pick(user, 'Kesari');
    await toQuote(user);
    expect(screen.getByRole('row', { name: /Biryani Feast/ })).toHaveTextContent('₹29,900');
    expect(screen.getByRole('row', { name: /Biryani Feast/ })).toHaveTextContent('With Chicken Biryani, Chicken 65, Chicken Curry, Badam Kheer');
    expect(screen.getByRole('row', { name: /Approximate total/ })).toHaveTextContent('₹32,400');
    await waitFor(() => expect(send()).toHaveAttribute('href'));
    expect(decodeURIComponent(send().getAttribute('href') ?? '')).toContain('Package with: Chicken Biryani');
    await user.click(screen.getByRole('button', { name: 'Change dishes' }));
    await user.click(screen.getByRole('button', { name: 'Choose each dish myself' }));
    await user.click(screen.getByRole('button', { name: 'Take Chicken Curry off the leaf' }));
    await toQuote(user);
    // Biryani 150, Chicken 65 at 70, Badam Kheer 45 and Kesari 25.
    expect(screen.getByRole('row', { name: /Approximate total/ })).toHaveTextContent('₹29,000');
  });

  it('is told when the package changed, before anything can be sent', async () => {
    const ravi = await owner('ravi@demo.menuza');
    const [first] = await ravi.menu.listPackages('demo-kaveri');
    const view = renderApp('/m/kaveri-catering', api);
    await toDishes(view.user, '100');
    await view.user.click(screen.getByRole('button', { name: 'Choose this package: Morning Muhurtham' }));
    view.unmount();
    await ravi.menu.updatePackage(first?.id ?? '', { price: 120 });
    const again = renderApp('/m/kaveri-catering?step=quote', api);
    expect(await screen.findByText('Morning Muhurtham is now ₹120 per person. It was ₹110.')).toBeVisible();
    await screen.findByRole('link', { name: 'Send on WhatsApp' });
    expect(send()).not.toHaveAttribute('href');
    await again.user.click(screen.getByRole('button', { name: 'OK, update my leaf' }));
    expect(screen.getByRole('row', { name: /Approximate total/ })).toHaveTextContent('₹12,000');
    again.unmount();
    await ravi.menu.updatePackage(first?.id ?? '', { enabled: false });
    const gone = renderApp('/m/kaveri-catering?step=quote', api);
    expect(await screen.findByText('Morning Muhurtham is no longer offered.')).toBeVisible();
    await gone.user.click(screen.getByRole('button', { name: 'OK, update my leaf' }));
    expect(await screen.findByRole('heading', { name: 'Choose your dishes' })).toBeVisible();
  });

  it('sees the catering button beside a normal menu, and counts as one visit', async () => {
    const track = vi.spyOn(api.publicMenu, 'track');
    const { user } = renderApp('/m/marina-spice?table=T01', api);
    await user.click(await screen.findByRole('link', { name: 'Catering for functions' }));
    await toDishes(user, '30');
    // Filter Coffee has no price per person; Chicken Biryani has its own.
    expect(screen.queryByRole('button', { name: /Filter Coffee/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Chicken Biryani/ })).toHaveTextContent('₹160');
    await user.click(screen.getByRole('link', { name: 'Menu' }));
    expect(await screen.findByRole('button', { name: 'Open the menu' })).toBeVisible();
    expect(track.mock.calls.filter(([event]) => event.type === 'menu_open')).toHaveLength(1);
  });

  it('sees nothing of it when it is off or has no dishes', async () => {
    const own = await owner();
    await own.business.update(MARINA, { catering: 'off' });
    const first = renderApp('/m/marina-spice', api);
    expect(await screen.findByRole('button', { name: 'Open the menu' })).toBeVisible();
    expect(screen.queryByRole('link', { name: /Catering/ })).not.toBeInTheDocument();
    first.unmount();
    const second = renderApp('/m/marina-spice/catering', api);
    expect(await screen.findByRole('heading', { name: 'Catering is not offered here now' })).toBeVisible();
    second.unmount();
    await own.business.update(MARINA, { catering: 'also' });
    for (const item of await own.menu.listItems(MARINA)) await (item.onMenu ? own.menu.updateItem(item.id, { guestPrice: null }) : own.menu.deleteItem(item.id));
    renderApp('/m/marina-spice', api);
    expect(await screen.findByRole('button', { name: 'Open the menu' })).toBeVisible();
    expect(screen.queryByRole('link', { name: /Catering/ })).not.toBeInTheDocument();
  });

  it('opens a shared leaf at its quotation, and keeps later changes', async () => {
    const ravi = await owner('ravi@demo.menuza');
    const idli = await dishId(ravi, 'demo-kaveri', 'Idli');
    const { user, router } = renderApp(`/m/kaveri-catering#members=300&for=birthday&dishes=${idli}.gone-dish`, api);
    expect(await screen.findByRole('row', { name: /Approximate total/ })).toHaveTextContent('₹7,500');
    expect(screen.getByText('A dish in this link is no longer offered.')).toBeVisible();
    await waitFor(() => expect(router.state.location.hash).toBe(''));
    await user.click(screen.getByRole('button', { name: 'OK, update my leaf' }));
    await user.click(screen.getByRole('button', { name: 'Change dishes' }));
    await pick(user, 'Sambar');
    expect(screen.getByText('₹13,500')).toBeVisible();
  });
});

describe('an owner', () => {
  it('switches catering on, sets limits and gives dishes a price per person', async () => {
    const meena = await owner('meena@demo.menuza');
    await signIn(api, 'meena@demo.menuza');
    const { user } = renderApp('/dashboard/catering', api);
    expect(await screen.findByRole('radio', { name: 'No catering' })).toBeChecked();
    expect(screen.queryByText('What you accept')).not.toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Catering beside our normal menu' }));
    const least = await screen.findByLabelText('Smallest number of members');
    await user.clear(least);
    await user.type(least, '0');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByText('Enter a number from 1 to 10,000.')).toBeVisible();
    await user.clear(least);
    await user.type(least, '40');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(async () => expect(await meena.business.getMine()).toMatchObject({ catering: 'also', cateringMinGuests: 40 }));
    expect(await screen.findByText(/No dish has a price per person yet/)).toBeVisible();
    const price = screen.getByLabelText('Degree Coffee: price per person in rupees');
    await user.type(price, 'x');
    await user.click(screen.getByRole('button', { name: 'Save prices' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Enter prices like 120 or 120.50.');
    await user.clear(price);
    await user.type(price, '18');
    await user.click(screen.getByRole('button', { name: 'Save prices' }));
    expect(await screen.findByText('Catering prices saved.')).toBeVisible();
    const coffee = (await meena.menu.listItems('demo-mylapore')).find((item) => item.nameEn === 'Degree Coffee');
    expect(coffee?.guestPrice).toBe(18);
    expect(coffee?.price).not.toBe(18);
    expect(screen.queryByText(/No dish has a price per person yet/)).not.toBeInTheDocument();
  });

  it('keeps a restaurant menu and a catering menu, each with its own dishes and rates', async () => {
    await signIn(api);
    const first = renderApp('/dashboard/catering', api);
    const { user } = first;
    await user.click(await screen.findByRole('button', { name: 'Add a catering dish' }));
    const form = within(screen.getByRole('dialog', { name: 'Add a dish' }));
    expect(form.getByRole('checkbox', { name: 'Restaurant menu' })).not.toBeChecked();
    await user.type(form.getByLabelText('Name in English'), 'Wedding Sambar');
    await user.click(form.getByRole('checkbox', { name: 'Catering menu' }));
    await user.click(form.getByRole('button', { name: 'Add dish' }));
    expect(form.getByText('Choose at least one menu.')).toBeVisible();
    await user.click(form.getByRole('checkbox', { name: 'Catering menu' }));
    await user.type(form.getByLabelText('Price per person'), '22');
    await user.click(form.getByRole('button', { name: 'Add dish' }));
    expect(await screen.findByText('Wedding Sambar added to your catering menu.')).toBeVisible();
    expect(screen.getByLabelText('Wedding Sambar: price per person in rupees')).toHaveValue('22');

    // It cannot be left on no menu at all.
    await user.clear(screen.getByLabelText('Wedding Sambar: price per person in rupees'));
    await user.click(screen.getByRole('button', { name: 'Save prices' }));
    expect(screen.getByRole('alert')).toHaveTextContent('press Edit and then Delete');
    await user.type(screen.getByLabelText('Wedding Sambar: price per person in rupees'), '24');
    // A shared dish gets a new rate without a new restaurant price.
    const biryani = screen.getByLabelText('Chicken Biryani: price per person in rupees');
    await user.clear(biryani);
    await user.type(biryani, '175');
    await user.click(screen.getByRole('button', { name: 'Save prices' }));
    expect(await screen.findByText('Catering prices saved.')).toBeVisible();
    const items = await api.menu.listItems(MARINA);
    expect(items.find((item) => item.nameEn === 'Wedding Sambar')).toMatchObject({ onMenu: false, price: 24, guestPrice: 24 });
    expect(items.find((item) => item.nameEn === 'Chicken Biryani')).toMatchObject({ onMenu: true, price: 260, guestPrice: 175 });
    first.unmount();

    const second = renderApp('/dashboard/menu', api);
    expect(await screen.findByRole('heading', { name: 'Restaurant menu' })).toBeVisible();
    expect(screen.getByText('Chicken Biryani')).toBeVisible();
    expect(screen.queryByText('Wedding Sambar')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /Wedding specials/ })).not.toBeInTheDocument();
    second.unmount();

    await api.auth.signOut();
    const third = renderApp('/m/marina-spice', api);
    await user.click(await screen.findByRole('button', { name: 'List' }));
    expect(await screen.findByText('Chicken Biryani')).toBeVisible();
    expect(screen.queryByText('Wedding Sambar')).not.toBeInTheDocument();
    third.unmount();
    const { user: guest } = renderApp('/m/marina-spice/catering', api);
    await toDishes(guest, '30');
    expect(screen.getByRole('button', { name: /Wedding Sambar/ })).toHaveTextContent('₹24');
    expect(screen.getByRole('button', { name: /Chicken Biryani/ })).toHaveTextContent('₹175');
  });

  it('puts a dish on the other menu from the dish form, with a price for each', async () => {
    await signIn(api);
    const { user } = renderApp('/dashboard/catering', api);
    await user.click(await screen.findByRole('button', { name: 'Edit Kesari' }));
    const form = within(screen.getByRole('dialog', { name: 'Edit dish' }));
    await user.click(form.getByRole('checkbox', { name: 'Restaurant menu' }));
    // The catering rate is never taken over as the restaurant price.
    expect(form.getByLabelText('Price for one plate')).toHaveValue('');
    await user.type(form.getByLabelText('Price for one plate'), '60');
    await user.click(form.getByRole('button', { name: 'Save dish' }));
    expect(await screen.findByText('Kesari saved.')).toBeVisible();
    expect((await api.menu.listItems(MARINA)).find((item) => item.nameEn === 'Kesari')).toMatchObject({ onMenu: true, price: 60, guestPrice: 25 });
  });

  it('makes, changes, hides and deletes a package', async () => {
    await signIn(api);
    const { user } = renderApp('/dashboard/catering', api);
    await user.click(await screen.findByRole('button', { name: 'Add a package' }));
    const form = within(screen.getByRole('dialog', { name: 'Add a package' }));
    await user.type(form.getByLabelText('Name in English'), 'Platinum');
    await user.click(form.getByRole('checkbox', { name: 'Mutton Biryani' }));
    await user.click(form.getByRole('button', { name: 'Add package' }));
    expect(form.getByText('Choose at least 2 dishes.')).toBeVisible();
    expect(form.getByText('Enter the price for one person in rupees, like 350.')).toBeVisible();
    // Only what is on the catering menu can be chosen.
    expect(form.queryByRole('checkbox', { name: 'Filter Coffee' })).not.toBeInTheDocument();
    await user.click(form.getByRole('checkbox', { name: 'Paneer Tikka' }));
    await user.type(form.getByLabelText('Price per person'), '290');
    expect(form.getByText('Chosen one by one: ₹310. Customers save ₹20 per person.')).toBeVisible();
    await user.click(form.getByRole('button', { name: 'Add package' }));
    expect(await screen.findByText('Platinum added.')).toBeVisible();
    const saved = async () => (await api.menu.listPackages(MARINA)).find((pack) => pack.nameEn === 'Platinum');
    expect(await saved()).toMatchObject({ price: 290, enabled: true });
    expect((await saved())?.itemIds).toHaveLength(2);

    await user.click(screen.getByRole('switch', { name: 'Platinum: shown to customers' }));
    await waitFor(async () => expect(await saved()).toMatchObject({ enabled: false }));
    // Taking a dish off the catering menu takes its packages away from customers, and the owner is told.
    const paneer = screen.getByLabelText('Medu Vada (2): price per person in rupees');
    await user.clear(paneer);
    await user.click(screen.getByRole('button', { name: 'Save prices' }));
    expect(await screen.findByText(/A dish in this package is no longer on your catering menu/)).toBeVisible();
    expect((await api.publicMenu.get('marina-spice'))?.packages.map((pack) => pack.nameEn)).toEqual(['Gold']);

    await user.click(screen.getByRole('button', { name: 'Edit Platinum' }));
    await user.click(within(screen.getByRole('dialog', { name: 'Edit package' })).getByRole('button', { name: 'Delete' }));
    await user.click(screen.getByRole('button', { name: 'Delete package' }));
    await waitFor(async () => expect(await saved()).toBeUndefined());
  });

  it('is asked before the meaning of every price changes', async () => {
    await signIn(api);
    const { user } = renderApp('/dashboard/catering', api);
    await user.click(await screen.findByRole('radio', { name: 'We only do catering' }));
    const question = screen.getByRole('dialog', { name: 'Show only the catering menu?' });
    await user.click(within(question).getByRole('button', { name: 'Cancel' }));
    expect(await api.business.getMine()).toMatchObject({ catering: 'also' });
    await user.click(screen.getByRole('radio', { name: 'We only do catering' }));
    await user.click(screen.getByRole('button', { name: 'Only catering' }));
    await waitFor(async () => expect(await api.business.getMine()).toMatchObject({ catering: 'only' }));
    expect(await screen.findByText(/everything on your Menu page that is switched on/)).toBeVisible();
  });
});
