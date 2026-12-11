import { test, expect } from '@playwright/test';
const { setupTestEnv, trackErrors } = require('./helpers/test-env');

const CASES = [
  { app: 'happy-house', check: async (page) => {
      await expect(page.locator('#themeSelect')).toHaveCount(1);
      await expect(page.locator('#themeSelect option')).toHaveCount(10);
      const buddies = await page.locator('.kk-card-sm').count();
      expect(buddies).toBeGreaterThan(0);
    } },
  { app: 'instant-list', check: async (page) => {
      await expect(page.locator('#theme-select option')).toHaveCount(10);
      const items = await page.locator('#list-container .list-item').count();
      expect(items).toBeGreaterThan(0);
    } },
  { app: 'classroom-studio', stubExternal: false, check: async (page) => {
      await expect(page.locator('#current-theme-label')).toHaveText(/Nusantara|Rainbow/);
      const hasCanvas = await page.evaluate(() => Boolean(window.fabric && window.fabric.Canvas));
      expect(hasCanvas).toBe(true);
      await expect(page.locator('.canvas-container canvas').first()).toBeVisible();
    } },
];

for (const c of CASES) {
  test(`${c.app} loads themed with auth guard`, async ({ page }) => {
    await setupTestEnv(page, { stubExternal: c.stubExternal !== false });
    const env = trackErrors(page);
    await page.goto(`/apps/tools/${c.app}/index.html`);
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(1500);

    expect(await page.evaluate(() => Boolean(window.KlassKitTheme))).toBe(true);
    await c.check(page);

    await page.evaluate(() => window.KlassKitTheme.setDark(true));
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.evaluate(() => window.KlassKitTheme.setColorTheme('forest'));
    expect(await page.evaluate(() => window.KlassKitTheme.getColorTheme())).toBe('forest');
    await page.evaluate(() => { window.KlassKitTheme.setDark(false); window.KlassKitTheme.setColorTheme('nusantara'); });

    await page.screenshot({ path: `/tmp/opencode/${c.app}.png`, fullPage: false });
    env.assertClean(expect, { console: false });
  });
}
