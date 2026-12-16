const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.use({ viewport: { width: 1366, height: 768 } });

test.describe('3D Preposition House', () => {
  test('runs the four classroom modes and Teacher Setup without errors', async ({ context }) => {
    test.setTimeout(60000);
    await setupTestEnv(context, { sandbox: true, clearStorage: true });
    const page = await context.newPage();
    const errors = trackErrors(page);

    await page.goto('/apps/wip/3d-preposition-house/index.html', { waitUntil: 'networkidle' });

    await expect(page.locator('h1')).toContainText('3D Preposition House');
    await expect(page.locator('#stage-3d canvas')).toBeVisible();
    await expect(page.locator('body')).toHaveClass(/mode-quick/);
    await expect(page.locator('#btn-setup')).toBeHidden();
    await expect(page.locator('#panel-explore')).toBeVisible();

    // Explore: 12 items, pick one and move it from the item list.
    await expect(page.locator('#explore-item-list button')).toHaveCount(12);
    await page.locator('#explore-item-list button').nth(1).click();
    await expect(page.locator('#inspector-title')).not.toBeEmpty();

    // Place It!
    await page.click('#mode-place');
    await expect(page.locator('#panel-place')).toBeVisible();
    await expect(page.locator('#place-prompt')).not.toBeEmpty();
    await page.click('#btn-place-next');
    await expect(page.locator('#place-prompt')).not.toBeEmpty();

    // Find & Say Quiz
    await page.click('#mode-quiz');
    await expect(page.locator('#panel-quiz')).toBeVisible();
    await expect(page.locator('#quiz-choices button').first()).toBeVisible();
    await page.locator('#quiz-choices button').first().click();

    // Navigate & Find
    await page.click('#mode-navigate');
    await expect(page.locator('#panel-navigate')).toBeVisible();
    await expect(page.locator('#nav-buttons button').first()).toBeVisible();
    await page.locator('#nav-buttons button').first().click();

    // Custom mode unlocks Teacher Setup.
    await page.click('[data-ui-mode="custom"]');
    await page.click('#btn-setup');
    await expect(page.locator('#setup-modal')).toBeVisible();
    await page.click('#preset-a0');
    await page.click('#btn-save-setup');
    await expect(page.locator('#setup-modal')).toBeHidden();

    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });
});
