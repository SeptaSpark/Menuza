import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, type MenuzaApi } from '../../src/services/api';
import { createTestApi, renderApp, signIn } from '../support/renderApp';

const MARINA = 'demo-marina';
let api: MenuzaApi;
beforeEach(async () => {
  api = createTestApi();
  await signIn(api);
});

const categoryNames = async () => (await api.menu.listCategories(MARINA)).map((category) => category.nameEn);
const dish = async (name: string) => (await api.menu.listItems(MARINA)).find((item) => item.nameEn === name);
const dishesIn = async (category: string) => {
  const id = (await api.menu.listCategories(MARINA)).find((row) => row.nameEn === category)?.id;
  return (await api.menu.listItems(MARINA)).filter((item) => item.categoryId === id).map((item) => item.nameEn);
};
const networkError = () => new ApiError('network', 'Could not reach SeptaMenu.');

describe('categories', () => {
  it('adds a category with a Tamil name', async () => {
    const { user } = renderApp('/dashboard/categories', api);
    await user.click(await screen.findByRole('button', { name: 'Add a category' }));
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Add category' }));
    expect(within(dialog).getByLabelText('Name in English')).toHaveFocus();
    expect(within(dialog).getByText('Enter the category name in English.')).toBeVisible();

    await user.type(within(dialog).getByLabelText('Name in English'), 'Juices');
    await user.type(within(dialog).getByLabelText(/Name in Tamil/), 'ஜூஸ்');
    await user.click(within(dialog).getByRole('button', { name: 'Add category' }));
    expect(await screen.findByText('Juices added.')).toBeVisible();
    expect((await api.menu.listCategories(MARINA)).at(-1)).toMatchObject({ nameEn: 'Juices', nameTa: 'ஜூஸ்', enabled: true });
  });

  it('renames, hides and reorders', async () => {
    const { user } = renderApp('/dashboard/categories', api);
    await user.click(await screen.findByRole('button', { name: 'Edit Tiffin' }));
    const name = screen.getByLabelText('Name in English');
    await user.clear(name);
    await user.type(name, 'Breakfast');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await user.click(await screen.findByRole('switch', { name: 'Breakfast: shown on menu' }));
    await waitFor(async () => expect((await api.menu.listCategories(MARINA))[0]).toMatchObject({ nameEn: 'Breakfast', enabled: false }));

    await user.click(screen.getByRole('button', { name: 'Move Breakfast down' }));
    await waitFor(async () => expect((await categoryNames()).slice(0, 2)).toEqual(['Starters', 'Breakfast']));
    expect(screen.getByRole('button', { name: 'Move Breakfast down' })).toHaveFocus();
  });

  it('puts the order back when it cannot be saved', async () => {
    api.menu.reorderCategories = () => Promise.reject(networkError());
    const { user } = renderApp('/dashboard/categories', api);
    await user.click(await screen.findByRole('button', { name: 'Move Tiffin down' }));
    expect(await screen.findByText('Could not reach SeptaMenu.')).toBeVisible();
    expect(within(screen.getByRole('main')).getAllByRole('listitem')[0]).toHaveTextContent('Tiffin');
  });

  it('asks what to do with the dishes, then moves them', async () => {
    const { user } = renderApp('/dashboard/categories', api);
    await user.click(await screen.findByRole('button', { name: 'Edit Parotta' }));
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete Parotta?' });
    expect(dialog).toHaveTextContent('This category has 2 dishes');

    await user.click(within(dialog).getByRole('button', { name: 'Delete category' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Choose what should happen');
    expect(await categoryNames()).toContain('Parotta');

    await user.click(within(dialog).getByRole('radio', { name: 'Move to another category' }));
    await user.selectOptions(within(dialog).getByLabelText('Move to'), 'Starters');
    await user.click(within(dialog).getByRole('button', { name: 'Move and delete category' }));
    expect(await screen.findByText('Parotta deleted.')).toBeVisible();
    expect(await categoryNames()).not.toContain('Parotta');
    expect(await dishesIn('Starters')).toEqual(expect.arrayContaining(['Kothu Parotta', 'Veg Kurma Parotta']));
  });

  it('deletes the dishes too when the owner chooses that', async () => {
    const { user } = renderApp('/dashboard/categories', api);
    const before = (await api.menu.listItems(MARINA)).length;
    await user.click(await screen.findByRole('button', { name: 'Edit Parotta' }));
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await user.click(screen.getByRole('radio', { name: 'Delete 2 dishes too' }));
    await user.click(screen.getByRole('button', { name: 'Delete category and 2 dishes' }));
    await screen.findByText('Parotta deleted.');
    expect(await api.menu.listItems(MARINA)).toHaveLength(before - 2);
  });

  it('asks again when a dish was added in another window', async () => {
    const { user } = renderApp('/dashboard/categories', api);
    await user.click(await screen.findByRole('button', { name: 'Edit Parotta' }));
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await user.click(screen.getByRole('radio', { name: 'Delete 2 dishes too' }));
    const kothu = await dish('Kothu Parotta');
    if (!kothu) throw new Error('demo data changed');
    const { id: _id, businessId: _business, position: _position, ...input } = kothu;
    await api.menu.createItem(MARINA, { ...input, nameEn: 'Egg Parotta' });
    await user.click(screen.getByRole('button', { name: 'Delete category and 2 dishes' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('have just changed');
    expect(await dish('Egg Parotta')).toBeDefined();
    await user.click(await screen.findByRole('button', { name: 'Delete category and 3 dishes' }));
    await screen.findByText('Parotta deleted.');
    expect(await dish('Egg Parotta')).toBeUndefined();
  });
});

describe('dishes', () => {
  it('adds a dish and refuses a missing or negative price', async () => {
    const { user } = renderApp('/dashboard/menu?add=1', api);
    const dialog = await screen.findByRole('dialog', { name: 'Add a dish' });
    const price = within(dialog).getByLabelText('Price for one plate');
    await user.type(within(dialog).getByLabelText('Name in English'), 'Onion Uttapam');
    await user.type(price, '-20');
    await user.click(within(dialog).getByRole('button', { name: 'Add dish' }));
    expect(price).toHaveFocus();
    expect(price).toHaveAccessibleDescription(/Enter the price in rupees/);
    expect(await dish('Onion Uttapam')).toBeUndefined();

    await user.clear(price);
    await user.type(price, '120.50');
    await user.click(within(dialog).getByRole('radio', { name: 'Egg' }));
    await user.click(within(dialog).getByRole('button', { name: 'Add dish' }));
    expect(await screen.findByText('Onion Uttapam added to your menu.')).toBeVisible();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(await dish('Onion Uttapam')).toMatchObject({ price: 120.5, foodType: 'egg', nameTa: '', available: true });
    // The owner can find what still needs Tamil.
    await user.selectOptions(screen.getByLabelText('Show'), 'No Tamil name');
    expect(screen.getByText('Onion Uttapam')).toBeVisible();
    expect(screen.queryByText('Masala Dosa')).not.toBeInTheDocument();
  });

  it('keeps a price and a sold-out mark changed while the form was open', async () => {
    const { user } = renderApp('/dashboard/menu', api);
    await user.click(await screen.findByRole('button', { name: 'Edit Masala Dosa' }));
    const { id } = (await dish('Masala Dosa')) ?? { id: '' };
    await api.menu.updateItem(id, { price: 140, available: false });
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByLabelText('Name in English'), ' Special');
    await user.click(within(dialog).getByRole('button', { name: /^Save/ }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(await dish('Masala Dosa Special')).toMatchObject({ price: 140, available: false });
  });

  it('does not add a dish twice, or lose its picture, when the answer to a save is lost', async () => {
    const realCreate = api.menu.createItem;
    api.images.upload = async () => 'demo-marina/new.webp';
    const removePicture = vi.spyOn(api.images, 'remove');
    api.menu.createItem = async (...input) => {
      await realCreate(...input);
      throw networkError();
    };
    const { user } = renderApp('/dashboard/menu?add=1', api);
    const dialog = await screen.findByRole('dialog', { name: 'Add a dish' });
    await user.type(within(dialog).getByLabelText('Name in English'), 'Adai');
    await user.type(within(dialog).getByLabelText('Price for one plate'), '80');
    await user.upload(within(dialog).getByLabelText(/picture|photo/i), new File(['x'], 'a.png', { type: 'image/png' }));
    await user.click(within(dialog).getByRole('button', { name: 'Add dish' }));
    expect(await within(dialog).findByText('Could not reach SeptaMenu.')).toBeVisible();
    expect(removePicture).not.toHaveBeenCalled();
    api.menu.createItem = realCreate;
    await user.click(within(dialog).getByRole('button', { name: 'Add dish' }));
    await screen.findByText('Adai added to your menu.');
    expect((await api.menu.listItems(MARINA)).filter((item) => item.nameEn === 'Adai')).toHaveLength(1);
  });

  it('previews English where Tamil is missing', async () => {
    const { user } = renderApp('/dashboard/menu?add=1', api);
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText('Name in English'), 'Adai');
    const preview = within(dialog).getByRole('region', { name: 'Preview' });
    await user.click(within(preview).getByRole('button', { name: 'தமிழ்' }));
    expect(preview).toHaveTextContent('Adai');
    expect(preview).toHaveTextContent('No Tamil name yet');
    await user.type(within(dialog).getByLabelText(/Name in Tamil/), 'அடை');
    expect(preview).toHaveTextContent('அடை');
    expect(preview).not.toHaveTextContent('No Tamil name yet');
  });

  it('asks before discarding a filled form', async () => {
    const { user } = renderApp('/dashboard/menu?add=1', api);
    await user.type(await screen.findByLabelText('Name in English'), 'Adai');
    await user.click(screen.getByRole('button', { name: 'Close' }));
    const question = screen.getByRole('dialog', { name: 'Close without saving?' });
    await user.click(within(question).getByRole('button', { name: 'Cancel' }));
    expect(screen.getByLabelText('Name in English')).toHaveValue('Adai');
    await user.click(screen.getByRole('button', { name: 'Close' }));
    await user.click(screen.getByRole('button', { name: 'Discard changes' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('changes a price in the list', async () => {
    const { user } = renderApp('/dashboard/menu', api);
    await user.click(await screen.findByRole('button', { name: /Change price of Masala Dosa/ }));
    const input = screen.getByRole('textbox', { name: 'New price of Masala Dosa in rupees' });
    await user.clear(input);
    await user.type(input, '-5{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a price like 120');
    expect((await dish('Masala Dosa'))?.price).toBe(110);

    await user.clear(input);
    await user.type(input, '125{Enter}');
    expect(await screen.findByRole('button', { name: 'Change price of Masala Dosa, now ₹125' })).toHaveFocus();
    expect((await dish('Masala Dosa'))?.price).toBe(125);
  });

  it('leaves the price alone on Escape', async () => {
    const save = vi.spyOn(api.menu, 'updateItem');
    const { user } = renderApp('/dashboard/menu', api);
    await user.click(await screen.findByRole('button', { name: /Change price of Masala Dosa/ }));
    await user.keyboard('999{Escape}');
    expect(screen.getByRole('button', { name: 'Change price of Masala Dosa, now ₹110' })).toBeVisible();
    expect(save).not.toHaveBeenCalled();
  });

  it('marks a dish sold out, and undoes it when saving fails', async () => {
    const { user } = renderApp('/dashboard/menu', api);
    const dosa = await screen.findByRole('switch', { name: 'Masala Dosa is available' });
    await user.click(dosa);
    expect(await screen.findByText('Masala Dosa is marked sold out.')).toBeVisible();
    expect((await dish('Masala Dosa'))?.available).toBe(false);

    api.menu.updateItem = () => Promise.reject(networkError());
    await user.click(dosa);
    expect(await screen.findByText('Could not reach SeptaMenu.')).toBeVisible();
    expect(dosa).not.toBeChecked();
  });

  it('searches in Tamil and hides reordering while filtering', async () => {
    const { user } = renderApp('/dashboard/menu', api);
    await user.type(await screen.findByRole('searchbox'), 'பொங்கல்');
    expect(screen.getByText('Ven Pongal')).toBeVisible();
    expect(screen.queryByText('Masala Dosa')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Move/ })).not.toBeInTheDocument();
  });

  it('moves a dish within its category', async () => {
    const { user } = renderApp('/dashboard/menu', api);
    await user.click(await screen.findByRole('button', { name: 'Move Masala Dosa up' }));
    await waitFor(async () => expect((await dishesIn('Tiffin')).slice(0, 2)).toEqual(['Masala Dosa', 'Ghee Podi Idli']));
    expect((await dishesIn('Starters'))[0]).toBe('Chicken 65');
  });

  it('deletes a dish after confirmation', async () => {
    const { user } = renderApp('/dashboard/menu', api);
    await user.click(await screen.findByRole('button', { name: 'Edit Rose Milk' }));
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    const question = screen.getByRole('dialog', { name: 'Delete Rose Milk?' });
    expect(await dish('Rose Milk')).toBeDefined();
    await user.click(within(question).getByRole('button', { name: 'Delete dish' }));
    expect(await screen.findByText('Rose Milk deleted.')).toBeVisible();
    expect(await dish('Rose Milk')).toBeUndefined();
  });

  it('offers a retry when the menu cannot be loaded', async () => {
    const real = api.menu.listItems;
    api.menu.listItems = () => Promise.reject(networkError());
    const { user } = renderApp('/dashboard/menu', api);
    await screen.findByText('Could not reach SeptaMenu.');
    api.menu.listItems = real;
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Masala Dosa')).toBeVisible();
  });
});
