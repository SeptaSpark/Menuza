import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LibraryPhoto } from '../../src/gallery/photos';
import type { MenuzaApi } from '../../src/services/api';
import { createTestApi, renderApp, signIn } from '../support/renderApp';

const library = vi.hoisted(() => ({ photos: [] as LibraryPhoto[] }));
vi.mock('../../src/gallery/photos', async (original) => ({
  ...(await original<typeof import('../../src/gallery/photos')>()),
  get PHOTOS() { return library.photos; },
  photoUrl: (photo: LibraryPhoto) => `/test/${photo.file}`,
}));

const photo = (id: string, nameEn: string, nameTa: string, kind: LibraryPhoto['kind']): LibraryPhoto => ({
  id, nameEn, nameTa, kind, otherNames: [], file: `${id}.webp`, author: `Author of ${id}`, licence: 'CC BY 4.0',
  licenceUrl: 'https://creativecommons.org/licenses/by/4.0/', sourceUrl: `https://example.com/${id}`,
});
// Node's Response gives a Blob that jsdom's File cannot read, so it hands over one of jsdom's.
const answerWith = (text: string, type: string) => Object.assign(new Response(), { blob: async () => new Blob([text], { type }) });
const picture = () => answerWith('tiny', 'image/webp');

const MARINA = 'demo-marina';
let api: MenuzaApi;
beforeEach(async () => {
  library.photos = [photo('idli', 'Idli', 'இட்லி', 'tiffin'), photo('coffee', 'Filter Coffee', 'ஃபில்டர் காபி', 'drinks'), photo('dosa', 'Plain Dosa', 'சாதா தோசை', 'tiffin')];
  api = createTestApi();
  await signIn(api);
});

async function openForm() {
  const { user } = renderApp('/dashboard/menu', api);
  await user.click((await screen.findAllByRole('button', { name: /add (a )?dish/i }))[0] as HTMLElement);
  return { user, form: await screen.findByRole('dialog', { name: 'Add a dish' }) };
}
async function openLibrary(dish: string) {
  const { user, form } = await openForm();
  await user.type(within(form).getByLabelText('Name in English'), dish);
  await user.click(within(form).getByRole('button', { name: 'Choose from our photos' }));
  return { user, form, gallery: screen.getByRole('dialog', { name: 'Choose a photo' }) };
}
const shown = (gallery: HTMLElement) => within(gallery).getAllByRole('listitem').flatMap((row) => within(row).queryAllByRole('button').map((button) => button.textContent));

describe('the photo library in the dish form', () => {
  it('shows fitting photos first, searches, filters and gives credit', async () => {
    const { user, gallery } = await openLibrary('Dosai');
    expect(shown(gallery)).toEqual(['Plain Dosa சாதா தோசை', 'Idli இட்லி', 'Filter Coffee ஃபில்டர் காபி']);
    expect(within(within(gallery).getByRole('region', { name: 'Best matches for your dish' })).getAllByRole('button')).toHaveLength(1);
    expect(within(gallery).getByAltText('Photo of Idli')).toHaveAttribute('loading', 'lazy');
    expect(within(gallery).getByText(/A photo of your own dish is best/)).toBeVisible();

    await user.type(within(gallery).getByLabelText('Search photos'), 'இட்லி');
    expect(shown(gallery)).toEqual(['Idli இட்லி']);
    expect(within(gallery).getByRole('status')).toHaveTextContent('1 photo');
    await user.selectOptions(within(gallery).getByLabelText('Kind of dish'), 'Drinks');
    expect(within(gallery).getByText(/No photo found/)).toBeVisible();
    await user.click(within(gallery).getByRole('button', { name: 'Show all photos' }));
    expect(shown(gallery)).toHaveLength(3);
    expect(within(gallery).getByLabelText('Search photos')).toHaveFocus();

    await user.click(within(gallery).getByText('Photo credits'));
    expect(within(gallery).getByText(/Author of coffee/)).toBeVisible();
    expect(within(gallery).getByRole('link', { name: 'source of the Idli photo' })).toHaveAttribute('href', 'https://example.com/idli');
  });

  it('saves a chosen photo like an upload', async () => {
    const fetching = vi.spyOn(globalThis, 'fetch').mockResolvedValue(picture());
    const upload = vi.spyOn(api.images, 'upload').mockResolvedValue('demo/idli.webp');
    const { user, form, gallery } = await openLibrary('Test Idli');
    // Enter in the search box must not save the dish behind it.
    await user.type(within(gallery).getByLabelText('Search photos'), 'idli{Enter}');
    expect(within(form).queryByText(/price/i, { selector: '.field-error' })).not.toBeInTheDocument();
    await user.click(within(gallery).getByRole('button', { name: /^Idli/ }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Choose a photo' })).not.toBeInTheDocument());
    expect(fetching).toHaveBeenCalledWith('/test/idli.webp', expect.anything());
    expect(within(form).getByText(/Example photo of Idli chosen/)).toBeVisible();
    expect(within(form).getByRole('button', { name: 'Choose from our photos' })).toHaveFocus();

    await user.type(within(form).getByLabelText('Price for one plate'), '40');
    await user.click(within(form).getByRole('button', { name: 'Add dish' }));
    await waitFor(() => expect(upload).toHaveBeenCalledTimes(1));
    const [business, kind, file] = upload.mock.calls[0] ?? [];
    expect([business, kind]).toEqual([MARINA, 'item']);
    expect(file).toBeInstanceOf(File);
    expect(file).toMatchObject({ name: 'idli.webp', type: 'image/webp', size: 4 });
    await waitFor(async () => expect((await api.menu.listItems(MARINA)).find((item) => item.nameEn === 'Test Idli')).toMatchObject({ imagePath: 'demo/idli.webp' }));
  });

  it('forgets the example note when the owner uploads a picture instead', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(picture());
    const { user, form, gallery } = await openLibrary('Idli');
    await user.click(within(gallery).getByRole('button', { name: /^Idli/ }));
    expect(await within(form).findByText(/Example photo of Idli chosen/)).toBeVisible();
    await user.upload(within(form).getByLabelText(/^Photo/), new File(['x'], 'own.png', { type: 'image/png' }));
    expect(within(form).queryByText(/Example photo/)).not.toBeInTheDocument();
  });

  it.each([
    ['the connection is lost', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['the file is missing', () => Promise.resolve(new Response('', { status: 404 }))],
    ['the site answers with a page', () => Promise.resolve(answerWith('<html>', 'text/html'))],
  ])('says so and tries again when %s', async (_case, answer) => {
    const fetching = vi.spyOn(globalThis, 'fetch').mockImplementationOnce(answer).mockResolvedValue(picture());
    const { user, form, gallery } = await openLibrary('Idli');
    await user.click(within(gallery).getByRole('button', { name: /^Idli/ }));
    expect(await within(gallery).findByRole('alert')).toHaveTextContent('The photo of Idli could not be loaded.');
    expect(within(form).queryByText(/Example photo/)).not.toBeInTheDocument();
    await user.click(within(gallery).getByRole('button', { name: 'Try again' }));
    expect(await within(form).findByText(/Example photo of Idli chosen/)).toBeVisible();
    expect(fetching).toHaveBeenCalledTimes(2);
  });

  it('drops a photo that arrives after the library was closed', async () => {
    let arrive: (response: Response) => void = () => undefined;
    vi.spyOn(globalThis, 'fetch').mockReturnValue(new Promise((done) => { arrive = done; }));
    const { user, form, gallery } = await openLibrary('Idli');
    await user.click(within(gallery).getByRole('button', { name: /^Idli/ }));
    await user.click(within(gallery).getByRole('button', { name: 'Close' }));
    arrive(picture());
    await new Promise((done) => setTimeout(done, 20));
    expect(within(form).queryByText(/Example photo/)).not.toBeInTheDocument();
    expect(within(form).queryByRole('button', { name: 'Remove' })).not.toBeInTheDocument();
  });

  it('is not offered while it is empty', async () => {
    library.photos = [];
    const { form } = await openForm();
    expect(within(form).queryByRole('button', { name: 'Choose from our photos' })).not.toBeInTheDocument();
    expect(within(form).getByText('Choose picture')).toBeVisible();
  });

  it('is not offered for the logo and cover', async () => {
    renderApp('/dashboard/settings', api);
    expect((await screen.findAllByText(/Choose picture|Change picture/)).length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: 'Choose from our photos' })).not.toBeInTheDocument();
  });
});
