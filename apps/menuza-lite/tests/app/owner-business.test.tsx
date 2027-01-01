import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { NO_CATERING } from '../../src/utils/catering';
import type { UserEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, type MenuzaApi } from '../../src/services/api';
import { createTestApi, renderApp, signIn } from '../support/renderApp';

let api: MenuzaApi;
beforeEach(() => {
  api = createTestApi();
});
const signUp = () => api.auth.signUp({ email: 'new@demo.menuza', password: 'unused', fullName: 'Kavya' });
const fill = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

async function fillBasics(user: UserEvent, name = 'Adyar Tiffin Room') {
  await user.type(await screen.findByLabelText('Restaurant name'), name);
  fill('Address', '5 Lattice Bridge Road, Adyar');
  fill('Phone number', '044 2442 0000');
  fill('WhatsApp number', '98400 12345');
}

describe('menu preview', () => {
  it('shows the real menu at a phone’s size, and opens the plain link on a phone', async () => {
    await signIn(api);
    const { user } = renderApp('/dashboard', api);
    await user.click(await screen.findByRole('link', { name: 'View menu' }));
    const dialog = screen.getByRole('dialog', { name: 'Your menu on a phone' });
    const screenFrame = within(dialog).getByTitle('Menu preview');
    expect(screenFrame).toHaveAttribute('src', '/m/marina-spice');
    expect(screenFrame).toHaveStyle({ width: '410px' });
    await user.click(within(dialog).getByRole('button', { name: 'Small phone' }));
    expect(within(dialog).getByText(/360 × 640/)).toBeVisible();
    expect(screenFrame).toHaveStyle({ width: '380px' });
    expect(within(dialog).getByRole('link', { name: 'Open full page' })).toHaveAttribute('href', '/m/marina-spice');
    await user.click(within(dialog).getByRole('button', { name: 'Close' }));

    vi.stubGlobal('innerWidth', 390);
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    // jsdom cannot open pages, so the test stops the click after the dashboard has seen it.
    let taken = true;
    document.addEventListener('click', (event) => { taken = event.defaultPrevented; event.preventDefault(); }, { once: true });
    fireEvent(screen.getByRole('link', { name: 'View menu' }), click);
    expect(taken).toBe(false);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    vi.unstubAllGlobals();
  });
});

describe('onboarding', () => {
  it('creates a draft with a suggested web address and goes to the dashboard', async () => {
    await signUp();
    const { user } = renderApp('/onboarding', api);
    await fillBasics(user);
    expect(screen.getByLabelText('Menu web address')).toHaveValue('adyar-tiffin-room');
    expect(screen.getByText('Order requests will go to +91 98400 12345.')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Save and continue' }));
    expect(await screen.findByRole('heading', { name: 'Overview' })).toBeVisible();
    expect(await api.business.getMine()).toMatchObject({ slug: 'adyar-tiffin-room', whatsapp: '919840012345', status: 'draft' });
    expect(await screen.findByText('0 of 4 done')).toBeVisible();
  });

  it('still asks before Back drops the first edits in Settings', async () => {
    await signUp();
    const { user, router } = renderApp('/onboarding', api);
    await fillBasics(user);
    await user.click(screen.getByRole('button', { name: 'Save and continue' }));
    await screen.findByRole('heading', { name: 'Overview' });
    await user.click(screen.getByRole('link', { name: 'Settings' }));
    await screen.findByLabelText('Address');
    fill('Address', '6 Lattice Bridge Road, Adyar');
    void router.navigate(-1);
    expect(await screen.findByRole('dialog', { name: 'Leave without saving?' })).toBeVisible();
    expect(router.state.location.pathname).toBe('/dashboard/settings');
  });

  it('marks what is missing and moves to the first problem', async () => {
    await signUp();
    const { user } = renderApp('/onboarding', api);
    await user.click(await screen.findByRole('button', { name: 'Save and continue' }));
    expect(screen.getByLabelText('Restaurant name')).toHaveFocus();
    expect(screen.getByText('Enter the address customers should come to.')).toBeVisible();
    expect(await api.business.getMine()).toBeNull();
  });

  it('says early that an address is taken, and stops suggesting once it is edited', async () => {
    await signUp();
    const { user } = renderApp('/onboarding', api);
    await fillBasics(user, 'Marina Spice');
    expect(await screen.findByText('This address is already taken. Try another one.')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Save and continue' }));
    const slug = screen.getByLabelText('Menu web address');
    expect(slug).toHaveFocus();
    fill('Menu web address', 'my-own');
    await user.type(screen.getByLabelText('Restaurant name'), ' Two');
    expect(slug).toHaveValue('my-own');
  });

  it('shows a conflict found only when saving', async () => {
    await signUp();
    api.business.isSlugAvailable = async () => true;
    const { user } = renderApp('/onboarding', api);
    await fillBasics(user, 'Marina Spice');
    await user.click(screen.getByRole('button', { name: 'Save and continue' }));
    const slug = screen.getByLabelText('Menu web address');
    await waitFor(() => expect(slug).toHaveAccessibleDescription(/already taken/));
    expect(slug).toHaveFocus();
  });

  it('keeps the restaurant when its picture cannot be uploaded', async () => {
    await signUp();
    api.images.upload = () => Promise.reject(new ApiError('network', 'Offline'));
    const { user } = renderApp('/onboarding', api);
    await fillBasics(user);
    await user.upload(screen.getByLabelText(/^Logo/), new File(['x'], 'logo.png', { type: 'image/png' }));
    await user.click(screen.getByRole('button', { name: 'Save and continue' }));
    expect(await screen.findByText(/the picture could not be added. You can add it in Settings/)).toBeVisible();
    expect(await api.business.getMine()).toMatchObject({ slug: 'adyar-tiffin-room', logoPath: null });
  });

  it('sends an owner who already has a restaurant to the dashboard', async () => {
    await signIn(api);
    renderApp('/onboarding', api);
    expect(await screen.findByRole('heading', { name: 'Overview' })).toBeVisible();
  });
});

describe('settings', () => {
  beforeEach(() => signIn(api));

  it('marks the address field when too many addresses are kept', async () => {
    for (let n = 1; n <= 10; n++) await api.business.update('demo-marina', { slug: `marina-${n}` });
    const { user } = renderApp('/dashboard/settings', api);
    const field = await screen.findByLabelText('Menu web address');
    fill('Menu web address', 'marina-11');
    await user.click(screen.getByRole('button', { name: 'Save settings' }));
    await user.click(await screen.findByRole('button', { name: 'Change address' }));
    await waitFor(() => expect(field).toHaveAccessibleDescription(/already changed your web address 10 times/));
    expect(field).toHaveFocus();
  });

  it('changes the web address only after confirmation', async () => {
    const { user } = renderApp('/dashboard/settings', api);
    await screen.findByLabelText('Menu web address');
    fill('Menu web address', 'marina-new');
    await user.click(screen.getByRole('button', { name: 'Save settings' }));
    const question = await screen.findByRole('dialog', { name: 'Change your menu web address?' });
    expect(question).toHaveTextContent('already printed keep working');
    await user.click(within(question).getByRole('button', { name: 'Cancel' }));
    expect((await api.business.getMine())?.slug).toBe('marina-spice');
    expect(screen.getByLabelText('Menu web address')).toHaveValue('marina-new');

    await user.click(await screen.findByRole('button', { name: 'Save settings' }));
    await user.click(await screen.findByRole('button', { name: 'Change address' }));
    expect(await screen.findByText('Settings saved.')).toBeVisible();
    expect((await api.business.getMine())?.slug).toBe('marina-new');
    expect((await api.publicMenu.get('marina-spice'))?.business.slug).toBe('marina-new');
  });

  it('saves other changes, split hours and theme without that question', async () => {
    const { user } = renderApp('/dashboard/settings', api);
    await screen.findByLabelText('Address');
    fill('Monday closing time 2', '01:00');
    expect(screen.getByText('Closes at 1 AM the next day.')).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Red Chilli' }));
    await user.click(screen.getByRole('button', { name: 'Save settings' }));
    expect(await screen.findByText('Settings saved.')).toBeVisible();
    const saved = await api.business.getMine();
    expect(saved).toMatchObject({ theme: 'chilli', status: 'published', whatsapp: '919000000000' });
    expect(saved?.openingHours[1]).toEqual([{ open: '07:00', close: '15:30' }, { open: '18:00', close: '01:00' }]);
    expect(screen.queryByText('You have unsaved changes.')).not.toBeInTheDocument();
  });

  it('saves only what was edited, so another window’s changes survive', async () => {
    await api.business.update('demo-marina', { logoPath: 'demo-marina/old.webp' });
    const { user } = renderApp('/dashboard/settings', api);
    await screen.findByLabelText('Address');
    await api.business.update('demo-marina', { logoPath: null, phone: '044 11112222' });
    const update = vi.spyOn(api.business, 'update');
    fill('Address', '5 New Street, Chennai');
    await user.click(screen.getByRole('button', { name: 'Save settings' }));
    await screen.findByText('Settings saved.');
    expect(update.mock.calls).toEqual([['demo-marina', { address: '5 New Street, Chennai' }]]);
    expect(await api.business.getMine()).toMatchObject({ logoPath: null, phone: '044 11112222' });
  });

  it('keeps what is typed while saving', async () => {
    const realUpdate = api.business.update;
    let finish = () => {};
    api.business.update = async (id, patch) => {
      await new Promise<void>((resolve) => { finish = resolve; });
      return realUpdate(id, patch);
    };
    const { user } = renderApp('/dashboard/settings', api);
    await screen.findByLabelText('Address');
    fill('Address', 'First');
    await user.click(screen.getByRole('button', { name: 'Save settings' }));
    fill('Address', 'Second');
    finish();
    await screen.findByText('Settings saved.');
    expect(screen.getByLabelText('Address')).toHaveValue('Second');
    expect(screen.getByText('You have unsaved changes.')).toBeInTheDocument();
  });

  it('still asks while a save is running, and keeps the edit when it then fails', async () => {
    let fail = () => {};
    api.business.update = () => new Promise((_resolve, reject) => { fail = () => reject(new ApiError('network', 'Could not reach SeptaMenu.')); });
    const { user, router } = renderApp('/dashboard/settings', api);
    await screen.findByLabelText('Address');
    fill('Address', 'Edited');
    await user.click(screen.getByRole('button', { name: 'Save settings' }));
    void router.navigate('/dashboard/menu');
    await user.click(within(await screen.findByRole('dialog', { name: 'Leave without saving?' })).getByRole('button', { name: 'Cancel' }));
    fail();
    expect(await screen.findByText('Could not reach SeptaMenu.')).toBeVisible();
    expect(screen.getByLabelText('Address')).toHaveValue('Edited');
  });

  it('asks before signing out with unsaved changes', async () => {
    const { user } = renderApp('/dashboard/settings', api);
    await screen.findByLabelText('Address');
    fill('Address', 'Edited');
    await user.click(screen.getByRole('button', { name: 'Sign out' }));
    const question = await screen.findByRole('dialog', { name: 'Leave without saving?' });
    expect(await api.auth.getUser()).not.toBeNull();
    await user.click(within(question).getByRole('button', { name: 'Leave page' }));
    expect(await screen.findByLabelText('Password')).toBeVisible();
    expect(await api.auth.getUser()).toBeNull();
  });

  it('asks before leaving with unsaved changes', async () => {
    const { user, router } = renderApp('/dashboard/settings', api);
    await screen.findByLabelText('Address');
    fill('Address', '5 New Street, Chennai');
    void router.navigate('/dashboard/menu');
    const question = await screen.findByRole('dialog', { name: 'Leave without saving?' });
    await user.click(within(question).getByRole('button', { name: 'Cancel' }));
    expect(screen.getByLabelText('Address')).toHaveValue('5 New Street, Chennai');
    void router.navigate('/dashboard/menu');
    await user.click(await screen.findByRole('button', { name: 'Leave page' }));
    expect(await screen.findByRole('heading', { name: 'Menu', level: 1 })).toBeVisible();
  });

  it('removes a replaced logo only after saving, and the new one when saving is refused', async () => {
    await api.business.update('demo-marina', { logoPath: 'demo-marina/old.webp' });
    api.images.upload = async () => 'demo-marina/new.webp';
    const remove = vi.spyOn(api.images, 'remove');
    const realUpdate = api.business.update;
    api.business.update = () => Promise.reject(new ApiError('forbidden', 'Could not reach SeptaMenu.'));
    const { user } = renderApp('/dashboard/settings', api);
    await user.upload(await screen.findByLabelText(/^Logo/), new File(['x'], 'logo.png', { type: 'image/png' }));
    await user.click(screen.getByRole('button', { name: 'Save settings' }));
    expect(await screen.findByText('Could not reach SeptaMenu.')).toBeVisible();
    expect(remove.mock.calls).toEqual([['demo-marina/new.webp']]);

    api.business.update = realUpdate;
    await user.click(screen.getByRole('button', { name: 'Save settings' }));
    await screen.findByText('Settings saved.');
    expect(remove.mock.calls.at(-1)).toEqual(['demo-marina/old.webp']);
    expect((await api.business.getMine())?.logoPath).toBe('demo-marina/new.webp');
  });

  it('unpublishes after confirmation and publishes again', async () => {
    const { user } = renderApp('/dashboard/settings', api);
    await user.click(await screen.findByRole('button', { name: 'Unpublish menu' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('will see that the menu is not available');
    expect((await api.business.getMine())?.status).toBe('published');
    await user.click(screen.getByRole('button', { name: 'Unpublish' }));
    await user.click(await screen.findByRole('button', { name: 'Publish menu' }));
    expect(await screen.findByRole('button', { name: 'Unpublish menu' })).toBeVisible();
    expect((await api.business.getMine())?.status).toBe('published');
  });

  it('warns before publishing a menu without dishes', async () => {
    await api.business.update('demo-marina', { status: 'draft' });
    for (const category of await api.menu.listCategories('demo-marina')) {
      const deleteCount = (await api.menu.listItems('demo-marina')).filter((item) => item.categoryId === category.id).length;
      await api.menu.deleteCategory(category.id, { deleteCount });
    }
    const { user } = renderApp('/dashboard/settings', api);
    await user.click(await screen.findByRole('button', { name: 'Publish menu' }));
    expect(await screen.findByRole('dialog', { name: 'Publish an empty menu?' })).toBeVisible();
    expect((await api.business.getMine())?.status).toBe('draft');
  });
});

describe('overview', () => {
  it('still shows the menu figures when the activity cannot be loaded', async () => {
    await signIn(api);
    api.analytics.summary = () => Promise.reject(new ApiError('network', 'Could not reach SeptaMenu.'));
    renderApp('/dashboard', api);
    const figures = await screen.findByRole('region', { name: 'Your menu' });
    expect(within(figures).getByText('Sold out').closest('div')).toHaveTextContent('2');
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach SeptaMenu.');
    expect(screen.queryByText(/of 4 done/)).not.toBeInTheDocument();
  });

  it('starts a new menu from suggested categories', async () => {
    await signUp();
    const place = await api.business.create({
      slug: 'new-place', name: 'New Place', description: '', descriptionTa: '', address: 'Adyar', phone: '044 24420000', whatsapp: '919840012345',
      openingHours: [[], [], [], [], [], [], []], logoPath: null, coverPath: null, defaultLanguage: 'en', theme: 'burgundy', brandColor: null, template: null, googleReviewUrl: '', status: 'draft', ...NO_CATERING,
    });
    expect(place.listed).toBe(false); // the public list is the owner’s own choice
    const { user } = renderApp('/dashboard/menu?add=1', api);
    await user.click(await screen.findByRole('link', { name: 'Add a category' }));
    await user.click(await screen.findByRole('button', { name: /Tiffin/ }));
    expect(await screen.findByText('Tiffin added.')).toBeVisible();
    expect(screen.getByRole('button', { name: /Beverages/ })).toBeVisible();
  });
});
