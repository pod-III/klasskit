const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Text Workshop (text-workshop)', () => {
  test('theme toggle, sample text, formatter/cleaner/case/analyzer tabs, and sub-pages load cleanly', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/workshop/text-workshop/index.html', { waitUntil: 'domcontentloaded' });

    await page.click('#themeToggle');
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.click('#themeToggle');
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    await page.click('#sampleBtn');
    await expect(page.locator('#statWords')).not.toHaveText('0');

    await page.click('#tab-cleaner');
    await expect(page.locator('#panel-cleaner')).toBeVisible();
    await page.click('#tab-case');
    await page.click('#tab-analyzer');
    await page.click('#tab-formatter');

    for (const sub of ['analyzer', 'case', 'formatter']) {
      await page.goto(`/apps/workshop/text-workshop/pages/${sub}.html`, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('body')).toBeVisible();
    }

    errors.assertClean(expect);
  });
});
