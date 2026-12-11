import { test, expect } from '@playwright/test';

const APPS = ['bingo','word-snake','maze-maker','roll-and-read','info-gap'];

for (const app of APPS) {
  test(`${app} loads themed`, async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    page.on('response', r => { if (r.status() === 404) errors.push('404: ' + r.url()); });
    await page.goto(`/apps/printables/${app}/index.html`);
    await page.waitForLoadState('networkidle');
    expect(errors).toEqual([]);
    const hasTheme = await page.evaluate(() => !!window.KlassKitTheme);
    expect(hasTheme).toBe(true);
    await page.evaluate(() => window.KlassKitTheme.setDark(true));
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.evaluate(() => window.KlassKitTheme.setColorTheme('earthy'));
    await page.evaluate(() => window.KlassKitTheme.setDark(false));
  });
}
