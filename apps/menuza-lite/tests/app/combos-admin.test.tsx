import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, type MenuzaApi } from '../../src/services/api';
import { createTestApi, renderApp, signIn } from '../support/renderApp';

const MARINA = 'demo-marina';
let api: MenuzaApi;
beforeEach(() => { api = createTestApi(); });

describe('combos page', () => {
  beforeEach(() => signIn(api));

  it('adds a combo and shows what customers save', async () => {
    const { user } = renderApp('/dashboard/combos', api);
    await user.click(await screen.findByRole('button', { name: 'Add a combo' }));
    const form = screen.getByRole('dialog', { name: 'Add a combo' });
    await user.click(within(form).getByRole('button', { name: 'Add combo' }));
    expect(within(form).getByLabelText('Name in English')).toHaveFocus();
    expect(within(form).getByText('Add at least 2 dishes.')).toBeVisible();

    await user.type(within(form).getByLabelText('Name in English'), 'Dosa for two');
    await user.selectOptions(within(form).getByLabelText('Dishes in this combo'), within(form).getByRole('option', { name: /^Masala Dosa/ }));
    await user.click(within(form).getByRole('button', { name: 'Add to combo' }));
    await user.click(within(form).getByRole('button', { name: 'One more Masala Dosa' }));
    await user.type(within(form).getByLabelText('Combo price'), '200');
    expect(within(form).getByText('Bought separately: ₹220. Customers save ₹20.')).toBeVisible();
    await user.click(within(form).getByRole('button', { name: 'Add combo' }));
    expect(await screen.findByText('Dosa for two added.')).toBeVisible();
    expect(screen.getByText('2 x Masala Dosa')).toBeVisible();
    expect((await api.menu.listCombos(MARINA)).at(-1)).toMatchObject({ nameEn: 'Dosa for two', price: 200, enabled: true });
  });

  it('hides, warns about a deleted dish, repairs and deletes', async () => {
    const coffee = (await api.menu.listItems(MARINA)).find((item) => item.nameEn === 'Filter Coffee');
    await api.menu.deleteItem(coffee?.id ?? '');
    const { user } = renderApp('/dashboard/combos', api);
    expect(await screen.findByText(/A dish in this combo was deleted/)).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Edit Lunch Combo' }));
    await user.click(screen.getByRole('button', { name: 'One more Chicken Biryani' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.queryByText(/A dish in this combo was deleted/)).not.toBeInTheDocument());

    await user.click(screen.getByRole('switch', { name: 'Lunch Combo: shown on menu' }));
    await waitFor(async () => expect((await api.menu.listCombos(MARINA))[0]).toMatchObject({ enabled: false }));
    await user.click(screen.getByRole('button', { name: 'Edit Lunch Combo' }));
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await user.click(await screen.findByRole('button', { name: 'Delete combo' }));
    expect(await screen.findByText('No combos yet')).toBeVisible();
  });
});

describe('combo form', () => {
  beforeEach(() => signIn(api));
  const openForm = async () => {
    const view = renderApp('/dashboard/combos', api);
    await view.user.click(await screen.findByRole('button', { name: 'Edit Lunch Combo' }));
    return { ...view, form: screen.getByRole('dialog', { name: 'Edit combo' }) };
  };

  it('sends nothing when nothing was edited', async () => {
    const update = vi.spyOn(api.menu, 'updateCombo');
    const { user, form } = await openForm();
    await user.click(within(form).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(form).not.toBeInTheDocument());
    expect(update).not.toHaveBeenCalled();
  });

  it('does not leave out a dish that was chosen but not added', async () => {
    const { user, form } = await openForm();
    const list = within(form).getByLabelText('Dishes in this combo');
    await user.selectOptions(list, within(form).getByRole('option', { name: /^Masala Dosa/ }));
    await user.click(within(form).getByRole('button', { name: 'Save' }));
    expect(await within(form).findByText(/Masala Dosa is chosen but not added/)).toBeVisible();
    expect(list).toHaveFocus();
    await user.click(within(form).getByRole('button', { name: 'Add to combo' }));
    await user.click(within(form).getByRole('button', { name: 'Save' }));
    await waitFor(async () => expect((await api.menu.listCombos(MARINA))[0]?.itemIds).toHaveLength(3));
  });

  it('keeps the keyboard focus when a dish goes and at the limit', async () => {
    const { user, form } = await openForm();
    await user.click(within(form).getByRole('button', { name: 'One less Filter Coffee' }));
    expect(within(form).getByLabelText('Dishes in this combo')).toHaveFocus();
    const more = within(form).getByRole('button', { name: 'One more Chicken Biryani' });
    for (let count = 1; count <= 12; count++) await user.click(more);
    expect(more).toHaveFocus();
    expect(within(form).getByText('Use at most 12 dishes.')).toBeVisible();
    expect(within(form).getByText('12')).toBeVisible();
  });

  it('closes without a question when only a deleted dish is missing', async () => {
    const coffee = (await api.menu.listItems(MARINA)).find((item) => item.nameEn === 'Filter Coffee');
    await api.menu.deleteItem(coffee?.id ?? '');
    const { user, form } = await openForm();
    await user.click(within(form).getByRole('button', { name: 'Cancel' }));
    expect(form).not.toBeInTheDocument();
    expect(screen.queryByText('Close without saving?')).not.toBeInTheDocument();
  });
});

describe('colour and review link', () => {
  beforeEach(() => signIn(api));

  it('saves them, says when a darker shade is used, and refuses other sites', async () => {
    const { user } = renderApp('/dashboard/settings', api);
    await user.click(await screen.findByRole('radio', { name: 'Your own colour' }));
    fireEvent.input(screen.getByLabelText('Choose your colour'), { target: { value: '#ffd400' } });
    expect(screen.getByText(/uses this darker shade/)).toBeVisible();
    const link = screen.getByLabelText(/Google review link/);
    fireEvent.change(link, { target: { value: 'https://example.com/review' } });
    await user.click(screen.getByRole('button', { name: 'Save settings' }));
    expect(await screen.findByText(/Paste the review link Google gives you/)).toBeVisible();
    fireEvent.change(link, { target: { value: 'g.page/r/abc/review' } });
    await user.click(screen.getByRole('button', { name: 'Save settings' }));
    expect(await screen.findByText('Settings saved.')).toBeVisible();
    expect(await api.business.getMine()).toMatchObject({ brandColor: '#ffd400', googleReviewUrl: 'https://g.page/r/abc/review' });
  });
});

describe('admin area', () => {
  it('opens for the SeptaMenu team, finds a restaurant and pauses it', async () => {
    const { user, router } = renderApp('/login', api);
    await user.click(await screen.findByRole('button', { name: 'See the SeptaMenu team’s view' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Restaurants' })).toBeVisible();
    expect(router.state.location.pathname).toBe('/admin');
    // A phone number is found however it is written.
    for (const number of ['+919000000001', '090000 00001', '90000-00001']) {
      await user.type(screen.getByLabelText('Search restaurants'), number);
      expect(screen.getByText('1 found.'), number).toBeInTheDocument();
      await user.clear(screen.getByLabelText('Search restaurants'));
    }
    await user.type(screen.getByLabelText('Search restaurants'), 'meena@');
    expect(screen.getByText('1 found.')).toBeInTheDocument();
    expect(screen.queryByText('Marina Spice Kitchen')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Pause / }));
    await user.click(await screen.findByRole('button', { name: 'Pause menu' }));
    expect(await screen.findByRole('button', { name: /^Switch on / })).toBeVisible();
    expect(await api.publicMenu.get('mylapore-coffee')).toBeNull();
    await user.click(screen.getByRole('link', { name: 'New accounts' }));
    expect(await screen.findByText('Kavya Selvam')).toBeVisible();
  });

  it('shows nothing of one account to the next, and can be refreshed', async () => {
    await signIn(api, 'priya@demo.menuza');
    const { user } = renderApp('/admin', api);
    expect(await screen.findByText('Marina Spice Kitchen')).toBeVisible();
    await api.admin.setSuspended(MARINA, true);
    await user.click(screen.getByRole('button', { name: 'Refresh' }));
    expect(await screen.findByRole('button', { name: 'Switch on Marina Spice Kitchen' })).toBeVisible();
    // A refresh that fails leaves the list and what was typed.
    await user.type(screen.getByRole('searchbox'), 'marina');
    vi.spyOn(api.admin, 'overview').mockRejectedValueOnce(new Error('offline'));
    await user.click(screen.getByRole('button', { name: 'Refresh' }));
    expect(await screen.findByText(/could not be refreshed/)).toBeVisible();
    expect(screen.getByRole('searchbox')).toHaveValue('marina');
    expect(screen.getByRole('button', { name: 'Switch on Marina Spice Kitchen' })).toBeVisible();
    await act(() => signIn(api));
    expect(await screen.findByRole('heading', { name: 'Overview' })).toBeVisible();
    expect(screen.queryByText('meena@demo.menuza')).not.toBeInTheDocument();
  });

  it('asks for the second step before showing anything, and explains a wrong code', async () => {
    await signIn(api, 'priya@demo.menuza');
    const step = vi.spyOn(api.admin, 'secondStep').mockResolvedValue('setup');
    vi.spyOn(api.admin, 'startSecondStep').mockResolvedValue({ id: 'f1', key: 'ABCDEFGH', uri: 'otpauth://totp/SeptaMenu:x?secret=ABCDEFGH' });
    const confirm = vi.spyOn(api.admin, 'confirmSecondStep').mockRejectedValueOnce(new ApiError('auth', 'That code is not right.'));
    const { user } = renderApp('/admin', api);
    await user.click(await screen.findByRole('button', { name: 'I have the app' }));
    expect(await screen.findByText('ABCD EFGH')).toBeVisible();
    expect(screen.queryByText('Marina Spice Kitchen')).not.toBeInTheDocument();
    const code = screen.getByLabelText('6-digit code');
    await user.type(code, '12{Enter}');
    expect(await screen.findByText('Enter the 6 digits the app shows.')).toBeVisible();
    expect(confirm).not.toHaveBeenCalled();
    await user.clear(code);
    await user.type(code, '123 456{Enter}');
    expect(await screen.findByText('That code is not right.')).toBeVisible();
    confirm.mockResolvedValueOnce();
    step.mockResolvedValue('done');
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    expect(confirm).toHaveBeenLastCalledWith('123456', 'f1');
    expect(await screen.findByText('Marina Spice Kitchen')).toBeVisible();
  });

  it('asks for the code when a new password needs it, then saves the password', async () => {
    await signIn(api, 'priya@demo.menuza');
    const update = vi.spyOn(api.auth, 'updatePassword').mockRejectedValueOnce(new ApiError('forbidden', 'Needs its second step.')).mockResolvedValue();
    const confirm = vi.spyOn(api.admin, 'confirmSecondStep').mockResolvedValue();
    const { user } = renderApp('/reset-password', api);
    await user.type(await screen.findByLabelText('New password'), 'another-long-one{Enter}');
    await user.type(await screen.findByLabelText('6-digit code'), '123456{Enter}');
    expect(await screen.findByText('Password changed')).toBeVisible();
    expect(confirm).toHaveBeenCalledWith('123456', undefined);
    expect(update.mock.calls).toEqual([['another-long-one'], ['another-long-one']]);
  });

  it('lists problems until they are marked as fixed', async () => {
    await api.problems.report({ kind: 'crash', message: 'TypeError: x', page: '/m/marina-spice' });
    await signIn(api, 'priya@demo.menuza');
    const { user } = renderApp('/admin', api);
    await user.click(await screen.findByRole('link', { name: /Problems\s*1/ }));
    expect(await screen.findByText('TypeError: x')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Mark as fixed' }));
    expect(await screen.findByText('No problems reported')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Problems' })).toBeVisible();
  });

  it('does not tell a paused owner that customers can see the menu', async () => {
    await signIn(api, 'priya@demo.menuza');
    await api.admin.setSuspended(MARINA, true);
    await signIn(api);
    await api.business.update(MARINA, { status: 'draft' });
    const { user } = renderApp('/dashboard/settings', api);
    await user.click(await screen.findByRole('button', { name: 'Publish menu' }));
    expect(await screen.findByText(/once SeptaMenu switches it on again/)).toBeVisible();
    expect(screen.queryByText(/menu is published/)).not.toBeInTheDocument();
  });

  it('tells the owner of a paused menu, and sends them to their own dashboard', async () => {
    await signIn(api, 'priya@demo.menuza');
    await api.admin.setSuspended(MARINA, true);
    await signIn(api);
    const { router } = renderApp('/admin', api);
    expect(await screen.findByText('Your menu is paused.')).toBeVisible();
    expect(router.state.location.pathname).toBe('/dashboard');
    expect(screen.queryByText(/Mylapore/)).not.toBeInTheDocument();
  });
});
