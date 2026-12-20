const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Word List (unified wordlist)', () => {
  test('theme toggle, Board mode interactions, and Groups mode shuffle/split', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1366, height: 768 });

    await page.goto('/apps/tools/wordlist/index.html', { waitUntil: 'domcontentloaded' });

    // Light/dark toggle
    await page.click('#mode-toggle');
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.click('#mode-toggle');
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    // Custom list in Board view
    await page.click('[data-mode-tab="custom"]');
    await page.fill('#custom-input', 'Apple\nBanana\nCherry\nDate');
    await page.click('#generate-btn');
    await expect(page.locator('#list-container .list-item')).toHaveCount(4);

    // Hide All -> click item to reveal -> Quick Add
    await page.click('#hide-toggle-btn');
    await expect(page.locator('#list-container .is-hidden-item')).toHaveCount(4);
    await page.locator('#list-container .list-item').first().click();
    await expect(page.locator('#list-container .is-hidden-item')).toHaveCount(3);
    await page.click('#hide-toggle-btn');
    await expect(page.locator('#list-container .is-hidden-item')).toHaveCount(0);

    await page.fill('#quick-add-input', 'Elderberry');
    await page.click('#quick-add-form button[type="submit"]');
    await expect(page.locator('#list-container .list-item')).toHaveCount(5);

    // Switch to Groups view (Shuffle Each)
    await page.click('#view-groups-btn');
    await expect(page.locator('#groups-grid')).toBeVisible();
    await page.fill('#group-count', '2');
    await page.locator('#group-count').dispatchEvent('change');
    await page.click('#format-ordered');
    await page.click('#generate-btn');
    await expect(page.locator('#groups-grid .group-card')).toHaveCount(2);

    // Switch to Split Evenly
    await page.click('#group-mode-split');
    await expect(page.locator('#groups-grid .group-card')).toHaveCount(2);

    errors.assertClean(expect);
  });

  test('legacy instant-list route redirects to wordlist preserving query string', async ({ page }) => {
    await setupTestEnv(page);
    await page.goto('/apps/tools/instant-list/index.html?import=handoff', { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/apps\/tools\/wordlist\/index\.html\?import=handoff/);
  });
});
