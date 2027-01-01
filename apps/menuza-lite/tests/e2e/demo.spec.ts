import { expect, test, type CDPSession, type Page } from '@playwright/test';
import { DEMO_CATERER_SLUG, DEMO_SLUG } from '../../src/services/demo/demoData';
import { blockWhatsApp, expectNoSidewaysScroll, openList, whatsAppRequest } from './support';

const banner = /Sample data, saved only in this browser|Sample menu, not a real restaurant/;

test('the demo is labelled on every page, for owners and customers', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Open the demo dashboard' }).click();
  await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible();
  for (const path of ['/dashboard', '/dashboard/menu', '/dashboard/categories', '/dashboard/combos', '/dashboard/catering', '/dashboard/qr', '/dashboard/analytics', '/dashboard/templates', '/dashboard/support', '/dashboard/settings', '/explore', '/privacy', '/nothing-here', '/m/not-a-restaurant', `/m/${DEMO_SLUG}`]) {
    await page.goto(path);
    await expect(page.getByText(banner).first(), path).toBeVisible();
  }
  await page.goto('/dashboard/analytics');
  await expect(page.getByText('These figures include made-up sample activity.')).toBeVisible();
});

test('the Save button in Settings stays clear of the bottom menu on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  await page.goto('/login');
  await page.getByRole('button', { name: 'Open the demo dashboard' }).click();
  await page.waitForURL(/dashboard/);
  await page.goto('/dashboard/settings');
  const save = page.getByRole('button', { name: 'Save settings' });
  await expect(save).toBeVisible();
  for (const end of [false, true]) {
    if (end) await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect.poll(() => save.evaluate((button) => {
      const box = button.getBoundingClientRect();
      return [box.top + 4, box.bottom - 4].every((y) => button.contains(document.elementFromPoint(box.left + box.width / 2, y)));
    })).toBe(true);
  }
});

for (const width of [320, 360, 768, 1280]) {
  test(`every page for customers fits a ${width} px screen`, async ({ page }) => {
    await page.setViewportSize({ width, height: 760 });
    for (const path of ['/', '/explore', '/login', '/signup', '/privacy', '/nothing-here', `/m/${DEMO_SLUG}?table=T01`, '/m/not-a-restaurant']) {
      await page.goto(path);
      await expect(page.getByRole('heading').first()).toBeVisible();
      await expectNoSidewaysScroll(page);
    }
    await page.goto(`/m/${DEMO_SLUG}?table=T01`);
    for (const next of ['Open the menu', 'Next page', 'Visit us', 'தமிழ்']) {
      await page.getByRole('button', { name: next }).click();
      await expectNoSidewaysScroll(page);
    }
    await openList(page, `/m/${DEMO_SLUG}?table=T01`);
    await expectNoSidewaysScroll(page);
  });

  test(`every page for owners and the team fits a ${width} px screen`, async ({ page }) => {
    await page.setViewportSize({ width, height: 760 });
    await page.goto('/login');
    await page.getByRole('button', { name: 'Open the demo dashboard' }).click();
    await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible();
    for (const path of ['', '/menu', '/menu?add=1', '/scan', '/categories', '/combos', '/catering', '/qr', '/analytics', '/templates', '/support', '/settings']) {
      await page.goto(`/dashboard${path}`);
      await expect(page.getByRole('heading').first()).toBeVisible();
      await page.waitForLoadState('networkidle');
      await expectNoSidewaysScroll(page);
    }
    await page.getByRole('button', { name: 'Sign out' }).click();
    await page.getByRole('button', { name: 'See the SeptaMenu team’s view' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Restaurants' })).toBeVisible();
    // The bar at the bottom of a phone leaves out Stickers, which every restaurant in the list links to.
    await expect(page.getByRole('navigation', { name: 'Admin' }).getByRole('link', { name: 'Stickers' })).toBeVisible({ visible: width > 800 });
    await expect(page.getByRole('link', { name: 'Stickers of Marina Spice Kitchen' })).toBeVisible();
    for (const [path, name] of [['', 'Restaurants'], ['/templates', 'Templates'], ['/stickers', 'Stickers'], ['/accounts', 'New accounts'], ['/tickets', 'Tickets'], ['/problems', 'Problems']] as const) {
      await page.goto(`/admin${path}`);
      await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
      await expect(page.getByText(banner).first()).toBeVisible();
      await expectNoSidewaysScroll(page);
    }
  });
}

for (const width of [320, 390, 1280]) {
  test(`a family plans a function on a ${width} px screen, in both languages`, async ({ page }) => {
    await blockWhatsApp(page);
    await page.setViewportSize({ width, height: 740 });
    await page.goto(`/m/${DEMO_CATERER_SLUG}`);
    await page.getByRole('button', { name: 'Choose dishes' }).click();
    await expect(page.getByLabel('Number of members')).toBeFocused();
    await expect(page.getByText('Enter the number of members, like 150.')).toBeVisible();
    await expectNoSidewaysScroll(page);
    await page.getByLabel('Number of members').fill('1,200');
    await page.getByRole('button', { name: 'Choose dishes' }).click();
    for (const dish of ['Vegetable Biryani', 'Sambar', 'Kesari']) await page.getByRole('button', { name: new RegExp(`^Veg ?${dish}`) }).click();
    const leaf = page.getByRole('region', { name: 'Your banana leaf' });
    await expect(leaf.getByRole('button')).toHaveCount(3);
    // Every serving lies on the leaf and can be tapped where it lies.
    await leaf.getByRole('button', { name: 'Take Sambar off the leaf' }).click();
    await expect(leaf.getByRole('button')).toHaveCount(2);
    await expectNoSidewaysScroll(page);
    await page.getByRole('button', { name: 'தமிழ்' }).click();
    await expectNoSidewaysScroll(page);
    await page.getByRole('button', { name: 'பட்டியல்' }).click();
    await expectNoSidewaysScroll(page);
    await page.getByRole('button', { name: 'விலை பார்' }).click();
    await expect(page.getByRole('row', { name: /உத்தேச மொத்தம்/ })).toContainText('₹1,38,000');
    await expectNoSidewaysScroll(page);
    const { number, text } = await whatsAppRequest(page.getByRole('link', { name: 'வாட்ஸ்அப்பில் அனுப்பு' }));
    expect(number).toBe('919000000002');
    expect(text).toContain('1. Vegetable Biryani: ₹90 x 1,200 = ₹1,08,000');
    // Back goes one step back and keeps the leaf.
    await page.goBack();
    await expect(page.getByText('₹1,38,000')).toBeVisible();
  });
}

/** Everything on the page that a finger must hit, except links inside a sentence. */
const smallTargets = (page: Page) => page.locator('button, input, select, textarea, a').evaluateAll((all) => all.filter((element) => {
  const { width, height } = (element.closest('label') ?? element).getBoundingClientRect();
  return width > 0 && !element.matches('.skip-link, .muted a') && (width < 44 || height < 43.5);
}).map((element) => element.outerHTML.slice(0, 120)));

for (const width of [320, 390, 1280]) {
  test(`a visitor finds a restaurant in the list on a ${width} px screen, in both languages`, async ({ page }) => {
    await page.setViewportSize({ width, height: 760 });
    await page.goto('/');
    // The home page shows them at once, without an account.
    await expect(page.locator('.home-restaurants .dir-card')).toHaveCount(3);
    await expect(page.getByRole('heading', { name: 'Restaurants on SeptaMenu' })).toBeInViewport();
    expect(await smallTargets(page)).toEqual([]);
    await expectNoSidewaysScroll(page);
    await page.getByRole('link', { name: 'Browse restaurants' }).first().click();
    await expect(page.getByRole('heading', { level: 1, name: 'Restaurants on SeptaMenu' })).toBeVisible();
    await expect(page.locator('.dir-card')).toHaveCount(3);
    expect(await smallTargets(page)).toEqual([]);
    await page.getByRole('button', { name: 'தமிழ்' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'SeptaMenu உணவகங்கள்' })).toBeVisible();
    await expectNoSidewaysScroll(page);
    expect(await smallTargets(page)).toEqual([]);
    await page.getByRole('button', { name: 'கேட்டரிங் செய்பவை' }).click();
    await expect(page.locator('.dir-card')).toHaveCount(2);
    await page.getByRole('button', { name: 'English' }).click();
    await page.getByRole('searchbox').fill('triplicane');
    await expect(page.locator('.dir-card')).toHaveCount(1);
    await expectNoSidewaysScroll(page);
    await page.getByRole('link', { name: 'Catering menu of Marina Spice Kitchen' }).click();
    await expect(page).toHaveURL(/\/m\/marina-spice\/catering$/);
    // Back shows the same list.
    await page.goBack();
    await expect(page.getByRole('searchbox')).toHaveValue('triplicane');
    await expect(page.locator('.dir-card')).toHaveCount(1);
    await page.getByRole('searchbox').fill('nowhere');
    await expect(page.getByText('No restaurant matches')).toBeVisible();
    await expectNoSidewaysScroll(page);
  });

  test(`an owner raises a ticket and the team answers it on a ${width} px screen`, async ({ page }) => {
    await page.setViewportSize({ width, height: 760 });
    await page.goto('/login');
    await page.getByRole('button', { name: 'Open the demo dashboard' }).click();
    await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible();
    // On a phone Support is reached through Settings.
    if (width < 800) {
      await page.getByRole('link', { name: 'Settings' }).click();
      await page.getByRole('link', { name: 'Open support' }).click();
    } else await page.getByRole('link', { name: 'Support' }).click();
    await page.getByRole('button', { name: 'Raise a ticket' }).click();
    const form = page.getByRole('dialog', { name: 'Raise a ticket' });
    await form.getByLabel('Subject').fill(`Averyveryverylongwordwithoutanyspaces${'x'.repeat(60)}`);
    await form.getByLabel('Message').fill('The first line.\nThe second line.');
    expect(await smallTargets(page)).toEqual([]);
    await expectNoSidewaysScroll(page);
    await form.getByRole('button', { name: 'Send ticket' }).click();
    await expect(form).toBeHidden();
    await expect(page.getByRole('list', { name: 'Your tickets' }).getByRole('listitem')).toHaveCount(3);
    await expectNoSidewaysScroll(page);

    await page.getByRole('button', { name: 'Sign out' }).click();
    await page.getByRole('button', { name: 'See the SeptaMenu team’s view' }).click();
    await page.getByRole('link', { name: /^Tickets/ }).click();
    await expect(page.getByRole('button', { name: /^Open ticket/ })).toHaveCount(4);
    await expectNoSidewaysScroll(page);
    await page.getByRole('button', { name: /^Open ticket: Avery/ }).click();
    const answer = page.getByRole('dialog');
    await answer.getByLabel('Status').selectOption('Resolved');
    await answer.getByLabel(/Reply to the owner/).fill('Done. Look again, please.');
    expect(await smallTargets(page)).toEqual([]);
    await expectNoSidewaysScroll(page);
    await answer.getByRole('button', { name: 'Save' }).click();
    await expect(answer).toBeHidden();
    await expect(page.getByRole('button', { name: /^Open ticket: Avery/ })).toBeFocused();
    await page.getByRole('button', { name: 'Sign out' }).click();
    await page.getByRole('button', { name: 'Open the demo dashboard' }).click();
    await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible();
    await page.goto('/dashboard/support');
    await expect(page.getByText('Done. Look again, please.')).toBeVisible();
  });
}

test('the restaurant list works with the keyboard only, and a menu page never downloads it', async ({ page }) => {
  const files: string[] = [];
  page.on('request', (request) => files.push(request.url()));
  await openList(page, `/m/${DEMO_SLUG}`);
  await page.waitForLoadState('networkidle');
  expect(files.filter((url) => /directory/i.test(url))).toEqual([]);
  await page.goto('/explore');
  await expect(page.locator('.dir-card')).toHaveCount(3);
  expect(files.filter((url) => /DirectoryPage.*\.js/.test(url))).not.toEqual([]);
  const search = page.getByRole('searchbox');
  await search.focus();
  await page.keyboard.type('coffee');
  await expect(page.locator('.dir-card')).toHaveCount(1);
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Open now' })).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'View menu of Mylapore Coffee House' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/m\/mylapore-coffee$/);
});

test('a customer can order with the keyboard only', async ({ page }) => {
  await blockWhatsApp(page);
  await openList(page, `/m/${DEMO_SLUG}?table=T01`);
  const add = page.getByRole('button', { name: 'Add Masala Dosa' });
  await add.focus();
  await page.keyboard.press('Enter');
  const more = page.getByRole('button', { name: 'One more Masala Dosa' });
  await expect(more).toBeFocused();
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: /View order/ }).focus();
  await page.keyboard.press('Enter');
  const order = page.getByRole('dialog', { name: 'Your order' });
  await expect(order).toBeVisible();
  expect((await whatsAppRequest(order.getByRole('link', { name: 'Send on WhatsApp' }))).text).toContain('Masala Dosa x 2');
  await page.keyboard.press('Escape');
  await expect(order).toBeHidden();
  await expect(page.getByRole('button', { name: /View order/ })).toBeFocused();
});

/** One finger, moved by the browser itself, so that scrolling and page turns compete as on a phone. */
async function drag(touch: CDPSession, from: { x: number; y: number }, across: number, down: number) {
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
  for (let step = 1; step <= 10; step++) {
    await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from.x + (across * step) / 10, y: from.y + (down * step) / 10 }] });
  }
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

test('the menu opens as a book whose pages turn by button, key and swipe', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto(`/m/${DEMO_SLUG}?table=T01`);
  await expect(page.getByText('Table T01')).toBeVisible();
  // On the smallest phones the texts scroll and the button stays.
  await page.setViewportSize({ width: 320, height: 568 });
  await expect(page.getByRole('button', { name: 'Open the menu' })).toBeInViewport({ ratio: 1 });
  await page.setViewportSize({ width: 390, height: 780 });
  await page.getByRole('button', { name: 'Open the menu' }).click();
  // It turns as a sheet of its own, which is gone once it has landed.
  const strips = page.locator('.pm-strip');
  await expect.poll(() => strips.count()).toBeGreaterThan(3);
  await expect(strips).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Add Lunch Combo' })).toBeInViewport();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByText(/Page 3 of/)).toBeVisible();
  await page.getByRole('button', { name: 'Add Masala Dosa' }).tap();
  await expect(page.getByRole('button', { name: /View order/ })).toBeInViewport({ ratio: 1 });

  const touch = await context.newCDPSession(page);
  // Like paper, the book stays where it is when a finger moves up.
  const top = (await page.locator('.pm-leaf-open').boundingBox())?.y;
  await drag(touch, { x: 150, y: 420 }, 0, -200);
  expect((await page.locator('.pm-leaf-open').boundingBox())?.y).toBe(top);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await expect(page.getByText(/Page 3 of/)).toBeVisible();
  // The page follows a finger across it, and falls back after a short move.
  const angles = () => strips.evaluateAll((all) => all.map((strip) => Number(/rotateY\((-?[\d.]+)rad/.exec((strip as HTMLElement).style.transform)?.[1])));
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 320, y: 420 }] });
  for (const x of [305, 295, 285]) await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: 420 }] });
  // The paper bends: its edge is lifted more than the part at the spine.
  await expect.poll(async () => { const all = await angles(); return Math.abs(all.at(-1) ?? 0) - Math.abs(all[0] ?? 0); }).toBeGreaterThan(0.3);
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(strips).toHaveCount(0);
  await expect(page.getByText(/Page 3 of/)).toBeVisible();
  await drag(touch, { x: 320, y: 420 }, -220, 0);
  await expect(page.getByText(/Page 4 of/)).toBeVisible();
  await expect(strips).toHaveCount(0);
  // A tap on the lifting page does not reach the dish under it.
  await page.getByRole('button', { name: 'Next page' }).tap();
  await expect(page.locator('.pm-book-stage[data-lifted]')).toHaveCount(1);
  expect(await page.evaluate(() => {
    const add = document.querySelector('.pm-leaf-open .pm-add')?.getBoundingClientRect();
    return add ? document.elementFromPoint(add.x + 10, add.y + 10)?.closest('.pm-add') ?? null : 'no dish';
  })).toBeNull();
  await expect(page.locator('.pm-book-stage[data-lifted]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Previous page' }).tap();
  await expect(strips).toHaveCount(0);
  // Turned on and back before it lands, it ends up where the reader wants it, and nothing stays hidden.
  await page.getByRole('button', { name: 'Next page' }).tap();
  await page.getByRole('button', { name: 'Previous page' }).tap();
  await expect(page.getByText(/Page 4 of/)).toBeVisible();
  await expect(strips).toHaveCount(0);
  await expect(page.locator('.pm-leaf-open')).toHaveCSS('opacity', '1');
  // What the finger touched goes away in the middle of a swipe, like a photo that fails to load. The page still turns.
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 320, y: 420 }] });
  for (const x of [300, 260, 200]) await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: 420 }] });
  await expect.poll(() => strips.count()).toBeGreaterThan(3);
  await page.evaluate(() => { document.elementsFromPoint(320, 420).find((element) => element.closest('.pm-leaf-open'))?.remove(); });
  await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 100, y: 420 }] });
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(page.getByText(/Page 5 of/)).toBeVisible();
  await expect(strips).toHaveCount(0);
  await context.close();
});

test('a category tab opens the first page of the category, also after reading further in it', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  await page.goto(`/m/${DEMO_SLUG}?table=T01`);
  const tab = (name: string) => page.locator('.pm-tabs').getByRole('button', { name });
  const part = page.locator('.pm-leaf-open .pm-page-head span');
  await tab('Tiffin').click();
  await expect(part).toHaveText(/^1 \/ /);
  await page.getByRole('button', { name: 'Next page' }).click();
  await expect(part).toHaveText(/^2 \/ /);
  await tab('Combos').click();
  await expect(page.locator('.pm-leaf-open h2')).toHaveText('Combos');
  await tab('Tiffin').click();
  await expect(part).toHaveText(/^1 \/ /);
});

test('a phone held sideways shows the list, and the book is back when it is upright', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto(`/m/${DEMO_SLUG}`);
  await page.getByRole('navigation').getByRole('button', { name: 'Starters' }).tap();
  await expect(page.locator('.pm-leaf-open h2')).toHaveText('Starters');
  await page.getByRole('button', { name: 'Next page' }).tap();
  const status = page.locator('.pm-book-controls [role=status]');
  const before = await status.innerText();
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.locator('.pm-book')).toHaveCount(0);
  await expect(page.locator('.pm-section h2').first()).toBeVisible();
  // A finger on the dishes reaches the end of the menu.
  const touch = await context.newCDPSession(page);
  await expect(async () => {
    await drag(touch, { x: 300, y: 320 }, 0, -180);
    // Not exactly all of it: heights are parts of a pixel.
    await expect(page.locator('.pm-footer')).toBeInViewport({ ratio: 0.99, timeout: 200 });
  }).toPass({ timeout: 20_000 });
  await page.setViewportSize({ width: 390, height: 780 });
  // Open at the same page as before.
  await expect(status).toHaveText(before);
  await context.close();
});

test('the menu book shows the same dishes and order, with or without animation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openList(page, `/m/${DEMO_SLUG}`);
  await page.getByRole('button', { name: 'Add Masala Dosa' }).click();
  await page.getByRole('button', { name: 'Book', exact: true }).click();
  await page.getByRole('button', { name: 'Open the menu' }).click();
  await expect(page.getByRole('heading', { name: 'Combos' })).toBeVisible();
  await page.getByRole('button', { name: 'Next page' }).click();
  await expect(page.getByRole('group', { name: '1 Masala Dosa in your order' })).toBeVisible();
  await page.getByRole('navigation').getByRole('button', { name: 'Starters' }).click();
  await expect(page.getByRole('heading', { name: 'Starters' })).toBeVisible();
  await page.getByRole('button', { name: 'Next page' }).click();
  await expect(page.locator('.pm-strip')).toHaveCount(0, { timeout: 1 });
});

test('every sample picture loads, and in Tamil on a small phone nothing covers a heading', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto('/m/marina-spice');
  await page.getByRole('button', { name: 'List', exact: true }).click();
  const pictures = page.locator('.pm-section img');
  await expect(pictures).toHaveCount(17);
  await pictures.evaluateAll((images) => images.forEach((image) => image.setAttribute('loading', 'eager')));
  await expect.poll(() => pictures.evaluateAll((images) => images.filter((image) => !(image as HTMLImageElement).naturalWidth).length)).toBe(0);

  await page.getByRole('button', { name: 'தமிழ்' }).click();
  const heading = page.locator('.pm-section h2').first();
  await expect(heading).toHaveText('காம்போ');
  const [above, below] = await Promise.all([page.locator('.pm-view-switch').boundingBox(), heading.boundingBox()]);
  expect((above?.y ?? 0) + (above?.height ?? 0)).toBeLessThanOrEqual((below?.y ?? 0) + 1);
  await context.close();
});

for (const [width, height] of [[320, 568], [360, 640], [390, 700]] as const) {
  test(`on a ${width} x ${height} phone most of the screen is the menu, and no control is cut off`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    await page.goto(`/m/${DEMO_SLUG}?table=T01`);
    for (const language of ['English', 'தமிழ்']) {
      await page.getByRole('button', { name: language }).tap();
      await page.locator('.pm-tabs button').nth(2).tap();
      const open = page.locator('.pm-leaf-open .pm-page');
      await expect(open.getByRole('heading', { level: 3 }).first()).toBeInViewport({ ratio: 1 });
      expect(((await open.boundingBox())?.height ?? 0) / height).toBeGreaterThan(0.55);
      for (const button of await page.locator('.pm-controls button, .pm-book-controls button').all()) {
        await expect(button).toBeInViewport({ ratio: 1 });
        const box = await button.boundingBox();
        expect(Math.min(box?.width ?? 0, box?.height ?? 0)).toBeGreaterThanOrEqual(43.5);
        // On one line.
        expect(box?.height).toBeLessThan(50);
      }
      // The page itself never scrolls sideways.
      expect(await open.locator('.pm-page-body').evaluate((body) => body.scrollWidth - body.clientWidth)).toBe(0);
    }
    // With an order started, it stands between the page buttons and covers neither.
    await page.locator('.pm-leaf-open .pm-add').first().tap();
    const [previous, bar, next] = await Promise.all(['.pm-previous', '.pm-bar', '.pm-next'].map((name) => page.locator(name).boundingBox()));
    expect((previous?.x ?? 0) + (previous?.width ?? 0)).toBeLessThanOrEqual(bar?.x ?? 0);
    expect((bar?.x ?? 0) + (bar?.width ?? 0)).toBeLessThanOrEqual(next?.x ?? 0);
    await context.close();
  });

  test(`on a ${width} x ${height} phone every dish is on one page of the book, and nothing scrolls`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.goto(`/m/${DEMO_SLUG}`);
    await page.evaluate(() => document.fonts.ready);
    await page.getByRole('button', { name: 'Open the menu' }).tap();
    const names: string[] = [];
    const next = page.getByRole('button', { name: 'Next page' });
    for (let turns = 0; turns < 40; turns += 1) {
      const body = page.locator('.pm-leaf-open .pm-page-body');
      expect(await body.evaluate((element) => element.scrollHeight - element.clientHeight)).toBeLessThanOrEqual(1);
      names.push(...await body.getByRole('heading', { level: 3 }).allInnerTexts());
      if (await next.isDisabled()) break;
      await next.tap();
    }
    expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(0);
    await expect(page.locator('.pm-leaf-open').getByRole('link', { name: 'Privacy' })).toBeInViewport({ ratio: 1 });
    // The same dishes in the same order as the list, each once.
    await page.getByRole('button', { name: 'List', exact: true }).tap();
    await expect(page.locator('.pm-section h3').first()).toBeVisible();
    const listed = await page.locator('.pm-section h3').allInnerTexts();
    expect(listed.length).toBeGreaterThan(15);
    expect(names).toEqual(listed);
    await context.close();
  });
}

for (const [width, height] of [[320, 568], [360, 640], [360, 740]] as const) {
  test(`on a ${width} x ${height} phone the cover shows all its text, and the order is easy to read`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.goto(`/m/${DEMO_SLUG}?table=T01`);
    for (const language of ['English', 'தமிழ்']) {
      await page.getByRole('button', { name: language }).tap();
      await page.evaluate(() => document.fonts.ready);
      expect(await page.locator('.pm-book-text').evaluate((text) => text.scrollHeight - text.clientHeight), language).toBeLessThanOrEqual(1);
    }
    // Also with a very long name and address.
    await page.locator('.pm-book-cover').evaluate((cover) => {
      cover.classList.add('pm-book-long');
      const texts = [...cover.querySelectorAll('.pm-book-text p')];
      const [name, address] = [cover.querySelector('.pm-book-name'), texts.at(-1)];
      if (!name || !address) throw new Error('No cover texts');
      name.textContent = 'Sri Annapoorna Lakshmi Bhavan Pure Vegetarian Restaurant';
      address.textContent = 'Shop 14B, Second Floor, Old No 221, New No 45, Thiruvalluvar Salai, Ramapuram, Chennai, Tamil Nadu 600089';
    });
    await expect.poll(() => page.locator('.pm-book-text').evaluate((text) => text.scrollHeight - text.clientHeight)).toBeLessThanOrEqual(1);
    await page.locator('.pm-tabs button').nth(2).tap();
    await page.locator('.pm-leaf-open .pm-add').first().tap();
    await page.locator('.pm-bar button').tap();
    const [each, remove] = await Promise.all(['.pm-line-each', '.pm-remove'].map((name) => page.locator(name).first().boundingBox()));
    expect(each?.height).toBeLessThan(30);
    // On its own row, or beside the button, but never under it.
    expect((each?.y ?? 0) + (each?.height ?? 0) <= (remove?.y ?? 0) + 1 || (each?.x ?? 0) + (each?.width ?? 0) <= (remove?.x ?? 0)).toBe(true);
    await context.close();
  });
}

test('the settings page jumps to a section', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Open the demo dashboard' }).click();
  await page.getByRole('link', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Menu design' }).click();
  await expect(page.getByRole('heading', { name: 'How your menu looks' })).toBeInViewport();
});
