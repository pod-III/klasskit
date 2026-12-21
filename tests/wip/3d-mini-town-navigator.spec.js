const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.use({ viewport: { width: 1366, height: 768 } });

test.describe('3D Mini-Town Navigator (Sunnybrook Town 3D)', () => {
  test('loads in Quick mode, switches to Custom directory, routes Buzzy, and persists mode', async ({ context }) => {
    test.setTimeout(60000);
    await setupTestEnv(context, { sandbox: true, clearStorage: false });
    const page = await context.newPage();
    const errors = trackErrors(page);

    await page.goto('/apps/worlds/3d-mini-town-navigator/index.html', { waitUntil: 'networkidle' });

    await expect(page).toHaveTitle(/3D Town/i);
    await expect(page.locator('#scene-wrap canvas')).toBeVisible();
    await expect(page.locator('body')).toHaveClass(/mode-quick/);
    await expect(page.locator('#sidebar')).toHaveClass(/collapsed/);
    await expect(page.locator('#btn-open-sb')).toBeVisible();
    await expect(page.locator('#minimap')).toBeVisible();

    // Switch to Custom mode -> directory sidebar opens and reveals time-of-day & labels.
    await page.click('#mode-switch [data-ui-mode="custom"]');
    await expect(page.locator('body')).toHaveClass(/mode-custom/);
    await expect(page.locator('#sidebar')).not.toHaveClass(/collapsed/);
    await expect(page.locator('#conn-badge')).toHaveText('30 / 30 Connected');
    await expect(page.locator('#dir-list .dir-item')).toHaveCount(30);

    // Search synonym support (theater -> Theatre (Theater)).
    await page.fill('#dir-search', 'theater');
    await expect(page.locator('#dir-list .dir-item')).toHaveCount(1);
    await page.click('#dir-list .dir-item');
    await expect(page.locator('#info-card')).toHaveClass(/show/);
    await expect(page.locator('#info-name')).toContainText('Theatre (Theater)');

    // Route Buzzy -> directions pill appears and camera switches to Follow.
    await page.click('#btn-drive-here');
    await expect(page.locator('#directions-pill')).toHaveClass(/show/);
    await expect(page.locator('.cam-btn[data-cam="follow"]')).toHaveClass(/active-sky/);

    // Time-of-day and labels toggles work.
    await page.click('.tod-btn[data-tod="sunset"]');
    await expect(page.locator('.tod-btn[data-tod="sunset"]')).toHaveClass(/active/);
    await page.click('#btn-labels');
    await expect(page.locator('#btn-labels')).toHaveClass(/active-mint/);

    // Mode preference survives reload.
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.locator('body')).toHaveClass(/mode-custom/);

    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });
});
