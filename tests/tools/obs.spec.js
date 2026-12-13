const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Observation Form (obs)', () => {
  test('renders form fields, orientation toggle, and observation table', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/tools/obs/index.html', { waitUntil: 'domcontentloaded' });

    await page.fill('#teacher_name', 'Ms. Clara');
    await page.fill('#observer_name', 'Mr. Budi');
    await page.fill('#class_name', 'Grade 4A');
    await expect(page.locator('#observationTable')).toBeVisible();

    await page.click('#orientBtn');
    await expect(page.locator('#orientLabel')).not.toHaveText('');

    errors.assertClean(expect);
  });
});
