const { test, expect } = require('@playwright/test');

test.describe('Town Map & Direction Maker', () => {
  test('loads in Quick mode, switches to Custom & Asymmetric Info-Gap, and opens Customize modal without errors', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error' && !msg.text().includes('ERR_INTERNET_DISCONNECTED')) {
        errors.push(msg.text());
      }
    });

    await page.addInitScript(() => {
      localStorage.setItem('kk_mode', 'sandbox');
    });

    await page.goto('/apps/wip/town-map-maker/index.html', { waitUntil: 'domcontentloaded' });

    await expect(page.locator('h1')).toContainText('Town Map Maker');
    await expect(page.locator('#map-viewport svg')).toBeVisible();
    await expect(page.locator('#btn-qc-quick')).toBeVisible();
    await expect(page.locator('#custom-mode-bar')).toBeHidden();

    // Switch to Custom mode
    await page.click('#btn-qc-custom');
    await expect(page.locator('#custom-mode-bar')).toBeVisible();
    await expect(page.locator('#btn-open-customize')).toBeVisible();

    // Switch to Asymmetric Info-Gap
    await page.click('#btn-mode-asymmetric');
    await expect(page.locator('#map-viewport svg')).toHaveCount(2);

    // Open Customize modal and close it
    await page.click('#btn-open-customize');
    await expect(page.locator('#editor-modal')).toBeVisible();
    await expect(page.locator('#street-h-list input')).toHaveCount(4);
    await page.click('#editor-modal button:has-text("Close")');
    await expect(page.locator('#editor-modal')).toBeHidden();

    // Auto-Generate still works
    await page.click('button:has-text("Auto-Generate")');
    await expect(page.locator('#map-viewport svg')).toHaveCount(2);

    expect(errors).toEqual([]);
  });
});
