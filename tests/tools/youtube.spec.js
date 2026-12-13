const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Video Library (youtube)', () => {
  test('theme toggle, Bulk Import modal, search filter, and view mode switch', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/tools/youtube/index.html', { waitUntil: 'domcontentloaded' });

    await page.click('#theme-btn');
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.click('#theme-btn');
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    await page.click('#view-list-btn');
    await page.click('#view-grid-btn');

    await page.click('#bulk-import-btn');
    await expect(page.locator('.kk-bulk-overlay.open, [id*="bulk-import"].open')).toBeVisible();
    await page.locator('.kk-bulk-overlay.open textarea, [id*="bulk-import"].open textarea').fill(
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ | Sample Lesson | Warmup'
    );
    await page.locator('.kk-bulk-overlay.open [data-role="confirm"], [id*="bulk-import"].open [data-role="confirm"]').click();

    await page.fill('#search-input', 'Sample');
    await page.click('#clear-search-btn');

    errors.assertClean(expect);
  });
});
