import { expect, test } from '@playwright/test';

for (const path of ['/', '/explore', '/login', '/dashboard', '/m/any-restaurant?table=T01']) {
  test(`without settings, ${path} explains what is missing and shows no sample data`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole('heading', { name: 'SeptaMenu is not connected to its database' })).toBeVisible();
    await expect(page.getByText('VITE_SUPABASE_URL').first()).toBeVisible();
    await expect(page.getByText('Marina Spice Kitchen')).toHaveCount(0);
  });
}
