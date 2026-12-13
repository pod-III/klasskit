const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Media Deck (media-deck)', () => {
  test('loads demo deck, switches theme/dark mode, toggles notes & curtain', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/tools/media-deck/index.html', { waitUntil: 'domcontentloaded' });

    await page.click('#btn-toggle-mode');
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.click('#btn-toggle-mode');
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    await page.click('#btn-load-demo');
    await expect(page.locator('#slide-count-badge')).not.toHaveText('0');
    await expect(page.locator('#teacher-note-drawer')).toBeVisible();

    await page.click('#btn-toggle-notes');
    await expect(page.locator('#teacher-note-drawer')).toBeHidden();

    await page.click('#btn-curtain');
    await expect(page.locator('#curtain-overlay')).toBeVisible();
    await page.click('#curtain-overlay');
    await expect(page.locator('#curtain-overlay')).toBeHidden();

    errors.assertClean(expect);
  });
});
