const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.use({ viewport: { width: 1366, height: 768 } });

test.describe('3D Mini-Town Navigator', () => {
  test('loads in Quick mode, drives the car, and reveals Custom tools without errors', async ({ context }) => {
    test.setTimeout(60000);
    await setupTestEnv(context, { sandbox: true, clearStorage: false });
    const page = await context.newPage();
    const errors = trackErrors(page);

    await page.goto('/apps/wip/3d-mini-town-navigator/index.html', { waitUntil: 'networkidle' });

    await expect(page.locator('h1')).toContainText('3D Mini-Town Navigator');
    await expect(page.locator('#town-canvas')).toBeVisible();
    await expect(page.locator('body')).toHaveClass(/mode-quick/);
    await expect(page.locator('#btn-shuffle-town')).toBeHidden();
    await expect(page.locator('#direction-log-card')).toBeHidden();
    await expect(page.locator('#minimap-canvas')).toBeVisible();

    // Drive: the mission counter and transcript update.
    const drivePad = page.locator('.brutal-card').filter({ hasText: 'Drive Controls' });
    await drivePad.locator('[data-drive="straight"]').click();
    await drivePad.locator('[data-drive="left"]').click();
    await expect(page.locator('#direction-log li')).toHaveCount(3);
    await expect(page.locator('#compass-dir')).toContainText('WEST');

    // Camera modes and missions keep working.
    await page.click('.cam-btn[data-cam="bird"]');
    await page.click('#btn-new-mission');
    await expect(page.locator('#target-name')).not.toBeEmpty();

    // Custom mode reveals layout tools and the transcript.
    await page.click('[data-ui-mode="custom"]');
    await expect(page.locator('body')).toHaveClass(/mode-custom/);
    await expect(page.locator('#btn-shuffle-town')).toBeVisible();
    await expect(page.locator('#direction-log-card')).toBeVisible();

    // Mode preference survives a reload.
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.locator('body')).toHaveClass(/mode-custom/);

    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });
});
