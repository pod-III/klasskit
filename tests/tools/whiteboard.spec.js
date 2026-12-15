const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Whiteboard (whiteboard)', () => {
  test('theme toggle, tool selection, grid toggle, and canvas visibility', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/tools/whiteboard/index.html', { waitUntil: 'domcontentloaded' });

    await expect(page.locator('#konva-container canvas')).toBeVisible();
    await page.click('#theme-toggle');
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.click('#theme-toggle');
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    await page.click('#tool-rect');
    await page.click('#tool-pen');
    await page.click('#grid-toggle');

    errors.assertClean(expect);
  });
});
