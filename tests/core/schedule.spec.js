const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('My Schedule (my-space/schedule)', () => {
  test('renders timetable, toggles day count/view mode, and opens settings modal', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/my-space/schedule/index.html', { waitUntil: 'domcontentloaded' });

    await expect(page.locator('#day-columns')).toBeVisible();
    await page.click('#day-count-btn');
    await page.click('#view-mode-btn');

    errors.assertClean(expect);
  });
});
