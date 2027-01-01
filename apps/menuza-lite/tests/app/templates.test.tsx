import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, type MenuzaApi } from '../../src/services/api';
import { DEMO_ADMIN_EMAIL } from '../../src/services/demo/demoData';
import { createTestApi, renderApp, signIn } from '../support/renderApp';

const MARINA = 'demo-marina';
let api: MenuzaApi;
beforeEach(() => { api = createTestApi(); });
const asAdmin = () => api.auth.signIn({ email: DEMO_ADMIN_EMAIL, password: 'anything' });
const given = async () => (await api.admin.overview()).businesses.find((row) => row.id === MARINA);

describe('templates, for the SeptaMenu team', () => {
  it('shows all 50, and gives a restaurant the ticked ones', async () => {
    await asAdmin();
    const { user } = renderApp('/admin/templates', api);
    expect((await screen.findAllByText(/^(Classic list|Cards|Photo tiles|Elegant|Bold bands|Compact board)$/))).toHaveLength(50);
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Restaurant'), MARINA);
    expect(screen.getAllByRole('checkbox', { checked: true })).toHaveLength(6);
    expect(screen.getByRole('button', { name: 'Save templates' })).toBeDisabled();
    await user.type(screen.getByLabelText('Search templates'), 'பீட்சா கடை');
    await user.click(screen.getByRole('checkbox', { name: 'Pizza shop' }));
    // Looking at another restaurant loses nothing.
    await user.selectOptions(screen.getByLabelText('Restaurant'), 'demo-mylapore');
    expect(screen.getByRole('checkbox', { name: 'Pizza shop' })).not.toBeChecked();
    await user.selectOptions(screen.getByLabelText('Restaurant'), screen.getByRole('option', { name: /Marina Spice Kitchen.*\(not saved\)/ }));
    await user.click(screen.getByRole('button', { name: 'Save templates' }));
    expect(await screen.findByText('Marina Spice Kitchen can now use 7 templates.')).toBeVisible();
    expect((await given())?.allowedTemplates).toContain('pizza');
  });

  it('warns when a template in use is taken away, and keeps the ticks when saving fails', async () => {
    await signIn(api);
    await api.business.update(MARINA, { template: 'seafood' });
    await asAdmin();
    const { user } = renderApp(`/admin/templates?restaurant=${MARINA}`, api);
    await user.click(await screen.findByRole('checkbox', { name: 'Seafood restaurant' }));
    expect(screen.getByText(/uses “Seafood restaurant” now\. Its menu will go back to the plain design/)).toBeVisible();
    vi.spyOn(api.admin, 'setTemplates').mockRejectedValueOnce(new ApiError('network', 'No connection.'));
    await user.click(screen.getByRole('button', { name: 'Save templates' }));
    expect(await screen.findByText('No connection.')).toBeVisible();
    expect(screen.getByRole('checkbox', { name: 'Seafood restaurant' })).not.toBeChecked();
    await user.click(screen.getByRole('button', { name: 'Save templates' }));
    await waitFor(async () => expect(await given()).toMatchObject({ template: null }));
  });
});

describe('templates, for an owner', () => {
  beforeEach(() => signIn(api));

  it('shows only the given ones, and refuses another', async () => {
    renderApp('/dashboard/templates', api);
    expect(await screen.findByRole('button', { name: 'Biryani shop' })).toBeVisible();
    expect(within(screen.getByRole('main')).getAllByRole('button')).toHaveLength(6);
    await expect(api.business.update(MARINA, { template: 'pizza' })).rejects.toMatchObject({ code: 'validation' });
  });

  it('says whom to ask when there are none', async () => {
    await asAdmin();
    await api.admin.setTemplates(MARINA, []);
    await signIn(api);
    renderApp('/dashboard/templates', api);
    expect(await screen.findByText('No templates yet')).toBeVisible();
  });

  it('uses a design, adds only priced dishes, and goes back to the plain design', async () => {
    const { user } = renderApp('/dashboard/templates', api);
    await user.click(await screen.findByRole('button', { name: 'Seafood restaurant' }));
    const dialog = screen.getByRole('dialog', { name: 'Seafood restaurant' });
    await user.click(within(dialog).getByRole('button', { name: 'Use this design' }));
    expect(await within(dialog).findByText('In use')).toBeVisible();
    expect((await api.publicMenu.get('marina-spice'))?.business.template).toBe('seafood');

    const before = await api.menu.listItems(MARINA);
    // Nethili Fry is already on this menu.
    expect(within(dialog).queryByLabelText('Price of Nethili Fry')).not.toBeInTheDocument();
    await user.type(within(dialog).getByLabelText('Price of Prawn Fry'), 'abc');
    await user.type(within(dialog).getByLabelText('Price of Crab Masala'), '340.50');
    await user.click(within(dialog).getByRole('button', { name: 'Add 2 dishes' }));
    expect(within(dialog).getByLabelText('Price of Prawn Fry')).toHaveFocus();
    expect(await api.menu.listItems(MARINA)).toHaveLength(before.length);
    await user.clear(within(dialog).getByLabelText('Price of Prawn Fry'));
    await user.click(within(dialog).getByRole('button', { name: 'Add 1 dish' }));
    await waitFor(() => expect(within(dialog).queryByLabelText('Price of Crab Masala')).not.toBeInTheDocument());
    const after = await api.menu.listItems(MARINA);
    expect(after).toHaveLength(before.length + 1);
    const crab = after.find((row) => row.nameEn === 'Crab Masala');
    expect(crab).toMatchObject({ nameTa: 'நண்டு மசாலா', price: 340.5, foodType: 'non_veg', imagePath: null });
    expect((await api.menu.listCategories(MARINA)).find((row) => row.id === crab?.categoryId)).toMatchObject({ nameEn: 'Gravies', nameTa: 'குழம்பு வகைகள்' });

    await user.click(within(dialog).getByRole('button', { name: 'Close' }));
    await user.click(screen.getByRole('button', { name: 'Use plain design' }));
    await waitFor(async () => expect(await api.business.getMine()).toMatchObject({ template: null, brandColor: null }));
  });

  it('never loses the restaurant’s own colour, unless the owner gives it up', async () => {
    await api.business.update(MARINA, { brandColor: '#1a4d8f' });
    const { user } = renderApp('/dashboard/templates', api);
    await user.click(await screen.findByRole('button', { name: 'Seafood restaurant' }));
    await user.click(screen.getByRole('button', { name: 'Use this design' }));
    expect(await within(screen.getByRole('dialog')).findByText('In use')).toBeVisible();
    expect(await api.business.getMine()).toMatchObject({ template: 'seafood', brandColor: '#1a4d8f' });
    await user.click(screen.getByRole('button', { name: 'Close' }));
    await user.click(screen.getByRole('button', { name: 'Use plain design' }));
    await waitFor(async () => expect(await api.business.getMine()).toMatchObject({ template: null, brandColor: '#1a4d8f' }));

    await user.click(screen.getByRole('button', { name: 'Seafood restaurant' }));
    await user.click(screen.getByRole('checkbox', { name: /Keep my own colour/ }));
    await user.click(screen.getByRole('button', { name: 'Use this design' }));
    await waitFor(async () => expect(await api.business.getMine()).toMatchObject({ template: 'seafood', brandColor: null }));
    await user.click(screen.getByRole('button', { name: 'Close' }));
    await user.click(screen.getByRole('link', { name: 'Settings' }));
    expect(await screen.findByRole('radio', { name: 'Colour of your template' })).toBeChecked();
  });

  it('says so when a dish lands in a hidden category', async () => {
    await api.menu.createCategory(MARINA, { nameEn: 'gravies', nameTa: '', enabled: false });
    const { user } = renderApp('/dashboard/templates', api);
    await user.click(await screen.findByRole('button', { name: 'Seafood restaurant' }));
    await user.type(await screen.findByLabelText('Price of Crab Masala'), '340');
    await user.click(screen.getByRole('button', { name: 'Add 1 dish' }));
    expect(await screen.findByText(/1 dish added to your menu\. Customers cannot see gravies yet/)).toBeVisible();
  });

  it('asks before typed prices are thrown away, and explains a template that was taken back', async () => {
    const { user } = renderApp('/dashboard/templates', api);
    await user.click(await screen.findByRole('button', { name: 'Biryani shop' }));
    const dialog = screen.getByRole('dialog', { name: 'Biryani shop' });
    await user.type(await within(dialog).findByLabelText('Price of Kuska'), '90');
    await user.click(within(dialog).getByRole('button', { name: 'Close' }));
    const question = screen.getByRole('dialog', { name: 'Close without adding the dishes?' });
    await user.click(within(question).getByRole('button', { name: 'Cancel' }));
    expect(within(dialog).getByLabelText('Price of Kuska')).toHaveValue('90');
    vi.spyOn(api.business, 'update').mockRejectedValueOnce(new ApiError('validation', 'Some details were not accepted.'));
    await user.click(within(dialog).getByRole('button', { name: 'Use this design' }));
    expect(await within(dialog).findByText(/no longer offers you this template/)).toBeVisible();
    await user.click(within(dialog).getByRole('button', { name: 'Close' }));
    await user.click(screen.getByRole('button', { name: 'Discard prices' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('adds nothing twice after a lost connection', async () => {
    const { user } = renderApp('/dashboard/templates', api);
    await user.click(await screen.findByRole('button', { name: 'Biryani shop' }));
    const dialog = screen.getByRole('dialog', { name: 'Biryani shop' });
    await user.type(await within(dialog).findByLabelText('Price of Kuska'), '90');
    await user.type(within(dialog).getByLabelText('Price of Gobi 65'), '120');
    const create = api.menu.createItem;
    let calls = 0;
    vi.spyOn(api.menu, 'createItem').mockImplementation(async (...input) => {
      if (++calls === 2) throw new ApiError('network', 'No connection.');
      return create(...input);
    });
    await user.click(within(dialog).getByRole('button', { name: 'Add 2 dishes' }));
    expect(await within(dialog).findByText(/No connection\./)).toBeVisible();
    await user.click(await within(dialog).findByRole('button', { name: 'Add 1 dish' }));
    await waitFor(async () => expect((await api.menu.listItems(MARINA)).filter((row) => ['Kuska', 'Gobi 65'].includes(row.nameEn))).toHaveLength(2));
  });
});
