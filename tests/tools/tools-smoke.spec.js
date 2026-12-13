import { test, expect } from '@playwright/test';
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

const CASES = [
  {
    app: 'happy-house',
    check: async (page) => {
      await expect(page.locator('#themeSelect')).toHaveCount(1);
      await expect(page.locator('#themeSelect option')).toHaveCount(10);
      await expect(page.locator('.kk-card-sm').first()).toBeVisible();
    },
  },
  {
    app: 'instant-list',
    check: async (page) => {
      await expect(page.locator('#theme-select option')).toHaveCount(10);
      await expect(page.locator('#list-container .list-item').first()).toBeVisible();
    },
  },
  {
    app: 'classroom-studio',
    check: async (page) => {
      await expect(page.locator('#current-theme-label')).toHaveText(/Nusantara|Rainbow/);
      await page.waitForFunction(() => Boolean(window.fabric && window.fabric.Canvas));
      await expect(page.locator('.canvas-container canvas').first()).toBeVisible();
    },
  },
];

for (const c of CASES) {
  test(`${c.app} loads themed with auth guard`, async ({ page }) => {
    await setupTestEnv(page);
    const errors = trackErrors(page);
    await page.goto(`/apps/tools/${c.app}/index.html`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Boolean(window.KlassKitTheme));

    await c.check(page);

    await page.evaluate(() => window.KlassKitTheme.setDark(true));
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.evaluate(() => window.KlassKitTheme.setColorTheme('forest'));
    expect(await page.evaluate(() => window.KlassKitTheme.getColorTheme())).toBe('forest');
    await page.evaluate(() => {
      window.KlassKitTheme.setDark(false);
      window.KlassKitTheme.setColorTheme('nusantara');
    });

    errors.assertClean(expect, { console: false });
  });
}
