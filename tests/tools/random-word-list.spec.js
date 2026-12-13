const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Word List (random-word-list)', () => {
  test('theme toggle, word input, and generates multiple randomized lists', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/tools/random-word-list/index.html', { waitUntil: 'domcontentloaded' });

    await page.click('#themeToggleBtn');
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.click('#themeToggleBtn');
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    await page.fill('#wordInput', 'Apple\nBanana\nCherry\nDate');
    await page.fill('#listCount', '2');
    await page.click('#formatOrdered');
    await page.click('#generateButton');

    await expect(page.locator('#listsGrid > *')).toHaveCount(2);

    errors.assertClean(expect);
  });
});
