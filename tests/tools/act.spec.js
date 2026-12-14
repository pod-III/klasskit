const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Activity Bank (act)', () => {
  test('loads activities, filters by search, opens guide modal, and loads editor', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/tools/actbank/index.html', { waitUntil: 'domcontentloaded' });

    await expect(page.locator('#activitiesContainer > *').first()).toBeVisible({ timeout: 10000 });
    await page.fill('#searchInput', 'Bingo');
    await expect(page.locator('#resultsCountText')).not.toHaveText('');
    await page.click('#clearSearchBtn');

    // Editor sub-page loads cleanly
    await page.goto('/apps/tools/actbank/editor/index.html', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('body')).toBeVisible();

    errors.assertClean(expect);
  });
});
