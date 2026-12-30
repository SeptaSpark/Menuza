import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { expectNoSidewaysScroll } from './support';

const CARD = 'tests/e2e/fixtures/menu-card.jpg';
const SHOTS = process.env.SCAN_SHOTS;

/** The headers the hosts send with every file, the reader's own files included. Returns what they blocked, and every address used. */
async function likeProduction(page: Page): Promise<{ blocked: string[]; hosts: Set<string> }> {
  const policy = /Content-Security-Policy: (.+)/.exec(readFileSync('public/_headers', 'utf8'))?.[1]?.trim() ?? '';
  expect(policy).toContain("'wasm-unsafe-eval'");
  const seen = { blocked: [] as string[], hosts: new Set<string>() };
  page.on('console', (message) => { if (/Content Security Policy/i.test(message.text())) seen.blocked.push(message.text()); });
  page.on('request', (request) => { if (/^http/.test(request.url())) seen.hosts.add(new URL(request.url()).host); });
  await page.route('**/*', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, headers: { ...response.headers(), 'content-security-policy': policy } });
  });
  return seen;
}

async function openScan(page: Page) {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Open the demo dashboard' }).click();
  await page.getByRole('link', { name: 'Dishes' }).first().click();
  await page.getByRole('link', { name: 'Scan a menu card' }).click();
  await expect(page.getByRole('heading', { name: 'Start with a picture of your menu' })).toBeVisible();
}

/** A PDF with real text, as a print shop would send. */
function pdfCard(lines: string[]): Buffer {
  const text = `BT /F1 26 Tf 34 TL 60 700 Td ${lines.map((line) => `(${line}) Tj T*`).join(' ')} ET`;
  const objects = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[3 0 R]/Count 1>>', '<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>', `<</Length ${text.length}>>stream\n${text}\nendstream`, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>'];
  let file = '%PDF-1.4\n';
  const places = objects.map((object, index) => {
    const at = file.length;
    file += `${index + 1} 0 obj${object}endobj\n`;
    return `${String(at).padStart(10, '0')} 00000 n \n`;
  });
  return Buffer.from(`${file}xref\n0 6\n0000000000 65535 f \n${places.join('')}trailer<</Size 6/Root 1 0 R>>\nstartxref\n${file.length}\n%%EOF`);
}

test('a photo of a menu card becomes dishes, without leaving this site', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 390, height: 844 });
  const seen = await likeProduction(page);
  await openScan(page);
  await expectNoSidewaysScroll(page);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/scan-choose-390.png`, fullPage: true });
  await page.getByLabel('Choose photos or a PDF').setInputFiles(CARD);
  await expect(page.getByRole('heading', { name: 'Check what was read' })).toBeFocused({ timeout: 60_000 });
  const dish = (name: string) => page.getByRole('listitem', { name, exact: true });
  // Already on the demo menu, so it is not offered again.
  await expect(dish('Chicken Biryani')).toContainText('On your menu');
  await expect(dish('Prawn Biryani').getByLabel('Price')).toHaveValue('320');
  await expect(dish('Prawn Biryani').getByLabel('Tamil name')).toHaveValue('இறால் பிரியாணி');
  await expect(dish('Prawn Biryani').getByLabel('Food type')).toHaveValue('non_veg');
  await expect(dish('House Special Cooler').getByLabel('Price')).toHaveValue('90');
  expect(await dish('House Special Cooler').getByRole('img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(200);
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await expectNoSidewaysScroll(page);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/scan-check-${width}.png`, fullPage: true });
  }
  await page.getByRole('button', { name: /^Add \d+ dish/ }).click();
  await expect(page.getByRole('alert')).toContainText('marked place');
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/scan-marked-1280.png` });
  await page.getByRole('button', { name: 'Mark the rest as veg' }).click();
  for (const right of await page.getByRole('button', { name: 'this is right' }).all()) await right.click();
  await page.getByRole('button', { name: /^Add \d+ dish/ }).click();
  await expect(page.getByText(/added to your menu\./)).toBeVisible();
  await expect(page.getByText('House Special Cooler', { exact: true })).toBeVisible();
  expect(seen.blocked).toEqual([]);
  expect([...seen.hosts]).toEqual([new URL(page.url()).host]);
});

test('a PDF is read too, and other files are refused in words', async ({ page }) => {
  test.setTimeout(90_000);
  const seen = await likeProduction(page);
  await openScan(page);
  const files = page.getByLabel('Choose photos or a PDF');
  await files.setInputFiles({ name: 'card.heic', mimeType: 'image/heic', buffer: Buffer.from('x') });
  await expect(page.getByRole('alert')).toContainText('HEIC');
  await files.setInputFiles({ name: 'broken.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('x') });
  await expect(page.getByRole('alert')).toContainText('could not be opened as a picture', { timeout: 30_000 });
  await files.setInputFiles({ name: 'menu.pdf', mimeType: 'application/pdf', buffer: pdfCard(['TIFFIN', 'Ghee Pongal             65', 'Rava Kichadi             70', 'Poori Masala             80']) });
  await expect(page.getByRole('listitem', { name: 'Rava Kichadi', exact: true }).getByLabel('Price')).toHaveValue('70', { timeout: 60_000 });
  expect(seen.blocked).toEqual([]);
});
