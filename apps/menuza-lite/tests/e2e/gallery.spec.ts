import { expect, test } from '@playwright/test';
import { expectNoSidewaysScroll } from './support';

const SHOTS = process.env.SCAN_SHOTS;

for (const width of [320, 1280]) {
  test(`an owner picks one of our photos for a dish at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    const pictures: string[] = [];
    page.on('request', (request) => { if (/\/(gallery|assets)\/.*\.webp/.test(request.url())) pictures.push(request.url()); });
    await page.goto('/login');
    await page.getByRole('button', { name: 'Open the demo dashboard' }).click();
    await page.waitForURL(/dashboard/);
    await page.goto('/dashboard/menu?add=1');
    await page.getByLabel('Name in English').fill('Filter Coffee');
    // The sample dishes have photos of their own; nothing else from the library may load before it opens.
    const onMenu = await page.locator('main img').evaluateAll((images) => images.map((image) => (image as HTMLImageElement).src));
    const early = pictures.filter((url) => !onMenu.includes(url));
    await page.getByRole('button', { name: 'Choose from our photos' }).click();
    const library = page.getByRole('dialog', { name: 'Choose a photo' });
    await expect(library.getByRole('heading', { name: 'Best matches for your dish' })).toBeVisible();
    const coffee = library.getByRole('button', { name: /Filter Coffee/ });
    // The picture itself arrives, not just its place.
    await expect.poll(() => coffee.locator('img').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(1000);
    expect(early).toEqual([]);
    expect(pictures.some((url) => !onMenu.includes(url))).toBe(true);
    await expectNoSidewaysScroll(page);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/gallery-${width}.png` });

    await library.getByLabel('Search photos').fill('briyani');
    await expect(library.getByRole('button', { name: /Biryani/ })).toHaveCount(3);
    await library.getByLabel('Search photos').fill('');
    await coffee.click();
    await expect(library).toBeHidden();
    await expect(page.getByText(/example photo/i)).toBeVisible();
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/gallery-chosen-${width}.png` });
  });
}
