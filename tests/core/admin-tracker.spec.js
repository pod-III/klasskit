const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('My Admin (my-space/admin-tracker)', () => {
  test('renders summary rings, view switches, and timeframe filters in Sandbox mode', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/my-space/admin-tracker/index.html', { waitUntil: 'domcontentloaded' });

    await expect(page.locator('#summary-bar')).toBeVisible();
    await page.click('#view-table');
    await page.click('#view-cards');
    await page.click('#filter-week');

    errors.assertClean(expect);
  });
});
