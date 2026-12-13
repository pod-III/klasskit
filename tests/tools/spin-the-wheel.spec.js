const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Spin Wheel & Randomizers (spin-the-wheel)', () => {
  test('hub renders 5 mode cards and all 5 sub-pages load cleanly', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/tools/spin-the-wheel/index.html', { waitUntil: 'domcontentloaded' });
    for (let i = 1; i <= 5; i++) {
      await expect(page.locator(`#mode-card-${i}`)).toBeVisible();
    }

    for (const sub of ['wheel', 'card', 'elim', 'odd', 'pencil']) {
      await page.goto(`/apps/tools/spin-the-wheel/pages/${sub}.html`, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('body')).toBeVisible();
    }

    errors.assertClean(expect);
  });
});
