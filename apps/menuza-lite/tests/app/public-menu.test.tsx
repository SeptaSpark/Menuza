import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MenuzaApi } from '../../src/services/api';
import type { MenuItem } from '../../src/types';
import { createTestApi, memoryStorage, renderApp, signIn } from '../support/renderApp';

const MARINA = '/m/marina-spice';
const MYLAPORE = '/m/mylapore-coffee';

beforeEach(() => window.sessionStorage.clear());
afterEach(() => vi.useRealTimers());

const opened = (name = 'Marina Spice Kitchen') => screen.findByRole('heading', { level: 1, name });
/** Waits for the menu, which opens as a book, and shows every dish at once as a list. */
const loaded = async (name?: string) => {
  await opened(name);
  fireEvent.click(button(/^(List|பட்டியல்)$/));
};
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const openCart = async (user: ReturnType<typeof renderApp>['user']) => {
  await user.click(button(/View order/));
  return screen.findByRole('dialog', { name: 'Your order' });
};
const sendLink = (cart: HTMLElement) => within(cart).getByRole('link', { name: 'Send on WhatsApp' });
/** Waits for the check to finish, then reads the message out of the link. */
const readyLink = async (cart: HTMLElement) => {
  await waitFor(() => expect(sendLink(cart)).toHaveAttribute('href'));
  return new URL(sendLink(cart).getAttribute('href') ?? '');
};

/** A customer's page and its owner share one database but not one session, as on two phones. */
function twoPhones() {
  const storage = memoryStorage();
  const customer = createTestApi(storage);
  const asOwner = async (change: (owner: MenuzaApi, items: MenuItem[]) => Promise<unknown>) => {
    await signIn(customer);
    const business = await customer.business.getMine();
    if (!business) throw new Error('The demo owner has no restaurant');
    await change(customer, await customer.menu.listItems(business.id));
    await customer.auth.signOut();
  };
  return { customer, asOwner };
}
const itemId = (items: MenuItem[], name: string) => {
  const item = items.find((candidate) => candidate.nameEn === name);
  if (!item) throw new Error(`No dish called ${name}`);
  return item.id;
};

describe('opening a menu', () => {
  it('shows the restaurant the address names, and only its dishes', async () => {
    renderApp(MARINA);
    await loaded();
    expect(await screen.findByRole('button', { name: 'Masala Dosa' })).toBeInTheDocument();
    expect(screen.queryByText('Degree Coffee')).not.toBeInTheDocument();
    await waitFor(() => expect(document.title).toBe('Marina Spice Kitchen · SeptaMenu'));
  });

  it('says so in both languages when there is no such menu', async () => {
    renderApp('/m/no-such-place');
    expect(await screen.findByRole('heading', { name: 'This menu is not available' })).toBeInTheDocument();
    expect(screen.getByText('இந்த மெனு இப்போது இல்லை')).toBeInTheDocument();
  });

  it('hides a draft from the public but previews it, uncounted, for its owner', async () => {
    const { customer, asOwner } = twoPhones();
    await asOwner(async (owner) => {
      const business = await owner.business.getMine();
      if (business) await owner.business.update(business.id, { status: 'draft' });
    });
    renderApp(MARINA, customer);
    expect(await screen.findByText('This menu is not available')).toBeInTheDocument();
    cleanup();

    await signIn(customer);
    const track = vi.spyOn(customer.publicMenu, 'track');
    renderApp(MARINA, customer);
    await loaded();
    expect(screen.getByText('Preview: only you can see this.')).toBeInTheDocument();
    expect(track).not.toHaveBeenCalled();
  });

  it('offers a retry after a network failure', async () => {
    const api = createTestApi();
    vi.spyOn(api.publicMenu, 'get').mockRejectedValueOnce(new Error('offline'));
    const { user } = renderApp(MARINA, api);
    await user.click(await screen.findByRole('button', { name: /Try again/ }));
    await loaded();
  });

  it('explains a menu that has no dishes yet', async () => {
    const api = createTestApi();
    const menu = await api.publicMenu.get('marina-spice');
    if (!menu) throw new Error('missing demo menu');
    vi.spyOn(api.publicMenu, 'get').mockResolvedValue({ ...menu, items: [] });
    renderApp(MARINA, api);
    expect(await screen.findByText('The menu is on its way')).toBeInTheDocument();
  });
});

describe('language', () => {
  it('switches to Tamil, falls back to English per field and marks each language', async () => {
    const { user } = renderApp(MARINA);
    await loaded();
    await user.click(button('தமிழ்'));
    expect(screen.getByRole('heading', { name: 'மசாலா தோசை' })).toHaveAttribute('lang', 'ta');
    expect(screen.getByText('Two layered parottas with vegetable kurma')).toHaveAttribute('lang', 'en');
    expect(document.documentElement.lang).toBe('ta');
    await user.click(button('English'));
    expect(button('Masala Dosa')).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('en');
  });

  it("starts in the restaurant's language and remembers the customer's choice", async () => {
    const { user } = renderApp(MYLAPORE);
    await loaded('Mylapore Coffee House');
    expect(button('டிகிரி காபி')).toBeInTheDocument();
    await user.click(button('English'));
    cleanup();
    renderApp(MYLAPORE);
    await loaded('Mylapore Coffee House');
    expect(button('Degree Coffee')).toBeInTheDocument();
  });
});

describe('browsing', () => {
  it('searches in both languages whichever is on show', async () => {
    const { user } = renderApp(MARINA);
    await loaded();
    await user.click(button('Search dishes'));
    const box = screen.getByRole('searchbox');
    await user.type(box, 'biryani egg');
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Masala Dosa' })).not.toBeInTheDocument());
    expect(button('Egg Biryani')).toBeInTheDocument();
    await user.clear(box);
    await user.type(box, 'தோசை');
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Egg Biryani' })).not.toBeInTheDocument());
    expect(button('Masala Dosa')).toBeInTheDocument();
    await user.clear(box);
    await user.type(box, 'pizza');
    await user.click(await screen.findByRole('button', { name: 'Show all dishes' }));
    expect(await screen.findByRole('button', { name: 'Egg Biryani' })).toBeInTheDocument();
  });

  it('shows only vegetarian dishes with the veg filter', async () => {
    const { user } = renderApp(MARINA);
    await loaded();
    await user.click(button('Veg only'));
    expect(button('Masala Dosa')).toBeInTheDocument();
    for (const name of ['Chicken Biryani', 'Egg Biryani']) expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
  });

  it('shows sold-out dishes without a way to add them, in the list and in the details', async () => {
    const { user } = renderApp(MARINA);
    await loaded();
    expect(screen.queryByRole('button', { name: 'Add Medu Vada (2)' })).not.toBeInTheDocument();
    await user.click(button('Medu Vada (2)'));
    const details = await screen.findByRole('dialog', { name: 'Medu Vada (2)' });
    expect(within(details).getByText('Sold out')).toBeInTheDocument();
    expect(within(details).queryByRole('button', { name: /Add/ })).not.toBeInTheDocument();
  });

  it('shows only the facts supplied and never implies a dish is free of allergens', async () => {
    const { user } = renderApp(MARINA);
    await loaded();
    await user.click(button('Fresh Lime Soda'));
    const plain = await screen.findByRole('dialog', { name: 'Fresh Lime Soda' });
    expect(within(plain).queryByText('Allergens')).not.toBeInTheDocument();
    expect(within(plain).queryByText(/Nutrition/)).not.toBeInTheDocument();
    expect(within(plain).getByText(/ask the restaurant before you order/)).toBeInTheDocument();
    await user.click(within(plain).getByRole('button', { name: 'Close' }));
    await user.click(button('Chicken Biryani'));
    const full = within(await screen.findByRole('dialog', { name: 'Chicken Biryani' }));
    expect(full.getByRole('heading', { name: 'Nutrition per serving (350 g)' })).toBeInTheDocument();
    for (const value of ['540 kcal', '28 g', '58 g', '21 g', '3 g', '890 mg']) expect(full.getByText(value)).toBeInTheDocument();
    expect(full.getByText(/requires 2,000 kcal/)).toBeInTheDocument();
  });

  it('shows a serving size that stands alone', async () => {
    const api = createTestApi();
    await signIn(api);
    const soda = (await api.menu.listItems('demo-marina')).find((item) => item.nameEn === 'Fresh Lime Soda');
    await api.menu.updateItem(soda?.id ?? '', { servingG: 300 });
    const { user } = renderApp(`/m/marina-spice`, api);
    await loaded();
    await user.click(button('Fresh Lime Soda'));
    const details = within(await screen.findByRole('dialog', { name: 'Fresh Lime Soda' }));
    expect(details.getByText('300 g')).toBeInTheDocument();
    expect(details.queryByText(/Nutrition/)).not.toBeInTheDocument();
  });

  it('opens as a book, keeps hidden pages inert and shares the cart', async () => {
    const { user } = renderApp(MARINA);
    await opened();
    await user.click(await screen.findByRole('button', { name: 'Open the menu' }));
    expect(button('Add Lunch Combo')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: /Menu book/ })).toHaveFocus();
    await user.click(button('Next page'));
    await user.click(button('Add Masala Dosa'));
    expect(button(/1 item.*₹110/)).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('region', { name: /Menu book/ }), { key: 'ArrowRight' });
    expect(screen.getByText('Page 4 of 9')).toBeInTheDocument();
    expect(button('Chicken 65')).toBeInTheDocument();
    expect(document.querySelectorAll('.pm-leaf:not([inert])')).toHaveLength(1);
  });

  it('says on the cover and the last page of the book what the header of the list says', async () => {
    const { customer, asOwner } = twoPhones();
    await asOwner((owner) => owner.business.update('demo-marina', { googleReviewUrl: 'https://g.page/r/abc/review' }));
    const { user } = renderApp(`${MARINA}?table=T01`, customer);
    await opened();
    expect(screen.getByText('Table T01')).toBeInTheDocument();
    expect(screen.getByText(/^(Open now|Closed now|Closed today)$/)).toBeInTheDocument();
    await user.click(button('Visit us'));
    expect(screen.getByRole('table', { name: 'Opening hours for the week' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Beach Road/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Review us on Google' })).toBeInTheDocument();
    expect(button('Next page')).toBeDisabled();
    await user.click(button('Back to cover'));
    expect(button('Open the menu')).toBeInTheDocument();
  });

  it('opens the book at what a search finds', async () => {
    const { user } = renderApp(MARINA);
    await opened();
    await user.click(button('Search dishes'));
    await user.type(screen.getByRole('searchbox'), 'dosa');
    expect(await screen.findByRole('button', { name: 'Masala Dosa' })).toBeInTheDocument();
    expect(screen.getByRole('searchbox')).toHaveFocus();
    expect(screen.getByText('1 dish found')).toBeInTheDocument();
    // The browser's own Back does not turn a page.
    fireEvent.keyDown(screen.getByRole('region', { name: /Menu book/ }), { key: 'ArrowRight', altKey: true });
    expect(button('Masala Dosa')).toBeInTheDocument();
    // Closing the search goes back to the cover, where it began.
    await user.click(button('Close search'));
    expect(await screen.findByText('Page 1 of 9')).toBeInTheDocument();
  });

  it('keeps the order when the restaurant changes its address before a reload', async () => {
    const { customer, asOwner } = twoPhones();
    const { user } = renderApp(MARINA, customer);
    await loaded();
    await user.click(button('Add Masala Dosa'));
    cleanup();
    await asOwner((owner) => owner.business.update('demo-marina', { slug: 'marina-new' }));
    renderApp(MARINA, customer);
    await opened();
    expect(button(/1 item.*₹110/)).toBeInTheDocument();
  });

  it('remembers after a reload that a customer prefers the list', async () => {
    renderApp(MARINA);
    await loaded();
    cleanup();
    renderApp(MARINA);
    await opened();
    expect(button('List')).toHaveAttribute('aria-pressed', 'true');
    expect(button('Egg Biryani')).toBeInTheDocument();
  });
});

describe('combos', () => {
  it('charge the price they show, and tell the restaurant what is inside', async () => {
    const { user } = renderApp(MARINA);
    await loaded();
    expect(screen.getByText('₹315 separately. Save ₹26.')).toBeInTheDocument();
    await user.click(button('Add Lunch Combo'));
    await user.click(button('One more Lunch Combo'));
    await user.click(button('Add Masala Dosa'));
    const cart = await openCart(user);
    expect(within(cart).getByText('₹688')).toBeInTheDocument();
    const text = (await readyLink(cart)).searchParams.get('text');
    expect(text).toContain('Lunch Combo (Chicken Biryani + Filter Coffee) x 2 — ₹578');
    expect(text).toContain('Subtotal: ₹688');
  });

  it('are sold out with any of their dishes, and never count as veg with a non-veg dish', async () => {
    const { customer, asOwner } = twoPhones();
    const { user } = renderApp(MARINA, customer);
    await loaded();
    await user.click(button('Add Lunch Combo'));
    await asOwner((owner, items) => owner.menu.updateItem(itemId(items, 'Filter Coffee'), { available: false }));
    const cart = await openCart(user);
    expect(await within(cart).findByText(/Lunch Combo.*sold out/i)).toBeInTheDocument();
    cleanup();
    window.sessionStorage.clear();
    const again = renderApp(MARINA, customer);
    await loaded();
    expect(screen.queryByRole('button', { name: 'Add Lunch Combo' })).not.toBeInTheDocument();
    await again.user.click(button('Veg only'));
    await waitFor(() => expect(screen.queryByText('Lunch Combo')).not.toBeInTheDocument());
  });

  it('ask the customer to look again when their price or dishes change', async () => {
    const { customer, asOwner } = twoPhones();
    const { user } = renderApp(MARINA, customer);
    await loaded();
    await user.click(button('Add Lunch Combo'));
    await asOwner(async (owner, items) => {
      const [combo] = await owner.menu.listCombos('demo-marina');
      if (combo) await owner.menu.updateCombo(combo.id, { itemIds: [itemId(items, 'Masala Dosa'), itemId(items, 'Filter Coffee')] });
    });
    const cart = await openCart(user);
    expect(await within(cart).findByText('Lunch Combo now has: Masala Dosa + Filter Coffee.')).toBeInTheDocument();
    expect(sendLink(cart)).not.toHaveAttribute('href');
  });

  it('name every change once, also after a reload and while an earlier one is waiting', async () => {
    const { customer, asOwner } = twoPhones();
    const edit = (price: number, ...dishes: string[]) => asOwner(async (owner, items) => {
      const [combo] = await owner.menu.listCombos('demo-marina');
      if (combo) await owner.menu.updateCombo(combo.id, { price, itemIds: dishes.map((name) => itemId(items, name)) });
    });
    const both = 'Lunch Combo is now ₹350. It was ₹289. Lunch Combo now has: Chicken Biryani + Masala Dosa.';
    const first = renderApp(MARINA, customer);
    await loaded();
    await first.user.click(button('Add Lunch Combo'));

    // The price is waiting to be accepted when the dishes change too.
    await edit(350, 'Chicken Biryani', 'Filter Coffee');
    let cart = await openCart(first.user);
    expect(await within(cart).findByText('Lunch Combo is now ₹350. It was ₹289.')).toBeInTheDocument();
    await first.user.click(within(cart).getByRole('button', { name: 'Close' }));
    await edit(350, 'Chicken Biryani', 'Masala Dosa');
    cart = await openCart(first.user);
    expect(await within(cart).findByText(both)).toBeInTheDocument();
    cleanup();

    // Not accepted, so a reload says it again.
    const second = renderApp(MARINA, customer);
    await loaded();
    cart = await openCart(second.user);
    expect(await within(cart).findByText(both)).toBeInTheDocument();
    await second.user.click(within(cart).getByRole('button', { name: /OK|Got it|accept|continue/i }));
    await waitFor(() => expect(sendLink(cart)).toHaveAttribute('href'));
    cleanup();

    // Only the dishes change while the page is closed.
    await edit(350, 'Masala Dosa', 'Masala Dosa');
    const third = renderApp(MARINA, customer);
    await loaded();
    cart = await openCart(third.user);
    expect(await within(cart).findByText('Lunch Combo now has: 2 x Masala Dosa.')).toBeInTheDocument();
    expect(sendLink(cart)).not.toHaveAttribute('href');
  });
});

describe('the restaurant’s own look', () => {
  it('uses its colour and links to its Google reviews', async () => {
    const { customer, asOwner } = twoPhones();
    await asOwner((owner) => owner.business.update('demo-marina', { brandColor: '#7a1f5c', googleReviewUrl: 'https://g.page/r/abc/review' }));
    renderApp(MARINA, customer);
    await loaded();
    expect(document.querySelector<HTMLElement>('.pm')?.style.getPropertyValue('--theme')).toBe('#7a1f5c');
    const link = screen.getByRole('link', { name: 'Review us on Google' });
    expect(link).toHaveAttribute('href', 'https://g.page/r/abc/review');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });
});

describe('order', () => {
  it('counts quantities and adds up the subtotal', async () => {
    const { user } = renderApp(MARINA);
    await loaded();
    await user.click(button('Add Masala Dosa'));
    await user.click(button('One more Masala Dosa'));
    await user.click(button('Add Chicken Biryani'));
    expect(button(/3 items.*₹480/)).toBeInTheDocument();
    const cart = await openCart(user);
    await user.click(within(cart).getByRole('button', { name: 'One less Masala Dosa' }));
    expect(within(cart).getByText('₹370')).toBeInTheDocument();
    await user.click(within(cart).getByRole('button', { name: 'Remove Chicken Biryani' }));
    await user.click(within(cart).getByRole('button', { name: 'One less Masala Dosa' }));
    expect(within(cart).getByText(/Nothing here yet/)).toBeInTheDocument();
  });

  it('stops at 50 of one dish', async () => {
    window.sessionStorage.setItem('menuza.menu.demo-marina.cart', JSON.stringify({ quantities: { 'demo-marina-i2': 49 } }));
    const { user } = renderApp(MARINA);
    await loaded();
    await user.click(button('One more Masala Dosa'));
    expect(button('One more Masala Dosa')).toBeDisabled();
  });

  it('writes the exact request, with table and note, to the right WhatsApp number', async () => {
    const { user } = renderApp(`${MARINA}?table=t01`);
    await loaded();
    await user.click(button('Add Masala Dosa'));
    await user.click(button('One more Masala Dosa'));
    await user.click(button('தமிழ்'));
    expect(screen.getByText('டேபிள் T01')).toBeInTheDocument();
    await user.click(button('English'));
    await user.click(button('Book'));
    expect(screen.getByText('Table T01')).toBeInTheDocument();
    const cart = await openCart(user);
    await user.type(within(cart).getByRole('textbox'), 'Less spicy & no onion');
    const url = await readyLink(cart);
    expect(url.origin + url.pathname).toBe('https://wa.me/919000000000');
    expect(url.searchParams.get('text')).toBe([
      'Hello Marina Spice Kitchen,', 'I would like to place an order request.', 'Table: T01', '1. Masala Dosa x 2 — ₹220',
      'Subtotal: ₹220', 'Note: Less spicy & no onion', 'Please confirm availability and the final amount.',
    ].join('\n\n'));
    expect(sendLink(cart)).toHaveAttribute('target', '_blank');
    expect(sendLink(cart).getAttribute('rel')).toContain('noopener');
    expect(within(cart).getByText('Your order request will be sent to the restaurant through WhatsApp. The restaurant will confirm your order.')).toBeInTheDocument();
  });

  it('ignores a table code that cannot be real', async () => {
    renderApp(`${MARINA}?table=%3Cscript%3E`);
    await loaded();
    expect(screen.queryByText(/^Table/)).not.toBeInTheDocument();
  });

  it('reports price changes, sold-out and removed dishes, and sends only after they are accepted', async () => {
    const { customer, asOwner } = twoPhones();
    const { user } = renderApp(MARINA, customer);
    await loaded();
    for (const name of ['Masala Dosa', 'Chicken 65', 'Rose Milk', 'Ven Pongal']) await user.click(button(`Add ${name}`));
    await asOwner(async (owner, items) => {
      await owner.menu.updateItem(itemId(items, 'Masala Dosa'), { price: 125 });
      await owner.menu.updateItem(itemId(items, 'Chicken 65'), { available: false });
      await owner.menu.deleteItem(itemId(items, 'Rose Milk'));
    });
    const cart = await openCart(user);
    const notice = await within(cart).findByRole('alert');
    expect(notice).toHaveTextContent('Masala Dosa is now ₹125. It was ₹110.');
    expect(notice).toHaveTextContent('Chicken 65 is sold out.');
    expect(notice).toHaveTextContent('Rose Milk is no longer on the menu.');
    expect(sendLink(cart)).not.toHaveAttribute('href');
    await user.click(within(cart).getByRole('button', { name: 'OK, continue' }));
    const text = (await readyLink(cart)).searchParams.get('text');
    expect(text).toContain('1. Masala Dosa x 1 — ₹125\n2. Ven Pongal x 1 — ₹95\n\nSubtotal: ₹220');
    expect(text).not.toMatch(/Chicken|Rose/);
  });

  it('checks again after a minute and when the page is looked at again', async () => {
    const { customer, asOwner } = twoPhones();
    const { user } = renderApp(MARINA, customer);
    await loaded();
    await user.click(button('Add Masala Dosa'));
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    fireEvent.click(button(/View order/));
    const cart = screen.getByRole('dialog', { name: 'Your order' });
    await readyLink(cart);
    await asOwner((owner, items) => owner.menu.updateItem(itemId(items, 'Masala Dosa'), { price: 130 }));
    await act(() => vi.advanceTimersByTimeAsync(60_000));
    expect(await within(cart).findByText('Masala Dosa is now ₹130. It was ₹110.')).toBeInTheDocument();
    await asOwner((owner, items) => owner.menu.updateItem(itemId(items, 'Masala Dosa'), { price: 140 }));
    fireEvent(document, new Event('visibilitychange'));
    expect(await within(cart).findByText('Masala Dosa is now ₹140. It was ₹110.')).toBeInTheDocument();
  });

  it('will not send while the check is failing, and recovers on retry', async () => {
    const { api, user } = renderApp(MARINA);
    await loaded();
    await user.click(button('Add Masala Dosa'));
    vi.spyOn(api.publicMenu, 'get').mockRejectedValueOnce(new Error('offline'));
    const cart = await openCart(user);
    await within(cart).findByText(/could not check the latest prices/);
    expect(sendLink(cart)).not.toHaveAttribute('href');
    const track = vi.spyOn(api.publicMenu, 'track');
    await user.click(sendLink(cart));
    expect(track).not.toHaveBeenCalled();
    await user.click(within(cart).getByRole('button', { name: 'Try again' }));
    await readyLink(cart);
  });

  it('offers a phone call when the WhatsApp number cannot work', async () => {
    const api = createTestApi();
    const menu = await api.publicMenu.get('marina-spice');
    if (!menu) throw new Error('missing demo menu');
    vi.spyOn(api.publicMenu, 'get').mockResolvedValue({ ...menu, business: { ...menu.business, whatsapp: '12' } });
    const { user } = renderApp(MARINA, api);
    await loaded();
    await user.click(button('Add Masala Dosa'));
    const cart = await openCart(user);
    expect(within(cart).queryByRole('link', { name: 'Send on WhatsApp' })).not.toBeInTheDocument();
    expect(within(cart).getByRole('link', { name: /Call/ })).toHaveAttribute('href', 'tel:+919000000000');
  });

  it('keeps the order after sending until the customer starts a new one', async () => {
    const { user } = renderApp(MARINA);
    await loaded();
    await user.click(button('Add Masala Dosa'));
    const cart = await openCart(user);
    await readyLink(cart);
    await user.click(sendLink(cart));
    expect(within(cart).getByText('Masala Dosa')).toBeInTheDocument();
    await user.click(within(cart).getByRole('button', { name: 'Start a new order' }));
    expect(button('Add Masala Dosa')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /View order/ })).not.toBeInTheDocument();
  });
});

describe('session', () => {
  it('keeps the cart and note over a reload, separately for each restaurant and without prices', async () => {
    const { user } = renderApp(MARINA);
    await loaded();
    await user.click(button('Add Masala Dosa'));
    await user.type(within(await openCart(user)).getByRole('textbox'), 'No onion');
    expect(window.sessionStorage.getItem('menuza.menu.demo-marina.cart')).toBe('{"quantities":{"demo-marina-i2":1},"note":"No onion"}');
    cleanup();

    renderApp(MYLAPORE);
    await loaded('Mylapore Coffee House');
    expect(screen.queryByRole('button', { name: /ஆர்டரைப் பார்/ })).not.toBeInTheDocument();
    cleanup();

    const again = renderApp(MARINA);
    await loaded();
    expect(within(await openCart(again.user)).getByRole('textbox')).toHaveValue('No onion');
  });

  it('tells a returning customer about a dish that sold out meanwhile', async () => {
    window.sessionStorage.setItem('menuza.menu.demo-marina.cart', '{"quantities":{"demo-marina-i4":2},"note":""}');
    const { user } = renderApp(MARINA);
    await loaded();
    await user.click(button(/Your order has changed/));
    expect(await screen.findByText(/Medu Vada \(2\) is sold out/)).toBeInTheDocument();
  });

  it('tells a returning customer about a new price until they accept it', async () => {
    const { customer, asOwner } = twoPhones();
    const first = renderApp(MARINA, customer);
    await loaded();
    await first.user.click(button('Add Masala Dosa'));
    cleanup();
    await asOwner((owner, items) => owner.menu.updateItem(itemId(items, 'Masala Dosa'), { price: 125 }));
    for (const visit of ['after the change', 'again without accepting']) {
      const { user } = renderApp(MARINA, customer);
      await loaded();
      const cart = await openCart(user);
      expect(await within(cart).findByRole('alert'), visit).toHaveTextContent('Masala Dosa is now ₹125. It was ₹110.');
      expect(sendLink(cart)).not.toHaveAttribute('href');
      if (visit.startsWith('again')) await user.click(within(cart).getByRole('button', { name: 'OK, continue' }));
      cleanup();
    }
    const { user } = renderApp(MARINA, customer);
    await loaded();
    const cart = await openCart(user);
    await readyLink(cart);
    expect(within(cart).queryByRole('alert')).not.toBeInTheDocument();
  });

  it('survives corrupt and blocked storage', async () => {
    window.sessionStorage.setItem('menuza.menu.demo-marina.cart', '{"quantities":{"demo-marina-i2":-4,"x":"2"},"note":7');
    renderApp(MARINA);
    await loaded();
    cleanup();
    const blocked = () => { throw new DOMException('blocked', 'SecurityError'); };
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked);
    const { user } = renderApp(MARINA);
    await loaded();
    await user.click(button('Add Masala Dosa'));
    expect(button(/1 item/)).toBeInTheDocument();
  });
});

it('counts each kind of activity once, with language and table', async () => {
  const api = createTestApi();
  const track = vi.spyOn(api.publicMenu, 'track');
  const { user } = renderApp(`${MARINA}?table=T01`, api);
  await loaded();
  await user.click(button('English'));
  await user.click(button('தமிழ்'));
  await user.click(button('மசாலா தோசை'));
  await user.click(button('மூடு'));
  await user.click(button('மசாலா தோசை சேர்'));
  await user.click(button(/ஆர்டரைப் பார்/));
  const send = screen.getByRole('link', { name: 'வாட்ஸ்அப்பில் அனுப்பு' });
  await waitFor(() => expect(send).toHaveAttribute('href'));
  await user.click(send);
  const base = { businessId: 'demo-marina', tableCode: 'T01' };
  expect(track.mock.calls.map(([event]) => event)).toEqual([
    { ...base, type: 'menu_open', language: 'en' },
    { ...base, type: 'language_select', language: 'ta' },
    { ...base, type: 'item_view', itemId: 'demo-marina-i2', language: 'ta' },
    { ...base, type: 'whatsapp_click', language: 'ta' },
  ]);
});
