const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('RoomForge (room-forge)', () => {
  test('Quick/Custom dual mode, presets, catalog, orientation, theme, and JSON modal at 1366x768', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1366, height: 768 });

    await page.goto('/apps/worlds/room-forge/index.html', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('body')).toHaveAttribute('data-mode', 'quick');
    await expect(page.locator('#quick-dock')).toBeVisible();
    await expect(page.locator('#sidebar-left')).toBeHidden();
    await expect(page.locator('#sidebar-right')).toBeHidden();

    // Quick mode orientation toggle
    await expect(page.locator('body')).toHaveAttribute('data-print-orient', 'landscape');
    await page.click('#quick-orient-btn');
    await expect(page.locator('body')).toHaveAttribute('data-print-orient', 'portrait');

    // Dark mode toggle
    await page.click('#btn-dark-mode');
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.click('#btn-dark-mode');
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    // Quick custom prompt generation + state handoff to Custom mode
    await page.fill('#quick-room-input', 'Bakery');
    await page.click('#btn-quick-generate');
    await expect(page.locator('#topbar-room-title')).toHaveText('Bakery');

    await page.click('#btn-qc-custom');
    await expect(page.locator('body')).toHaveAttribute('data-mode', 'custom');
    await expect(page.locator('#sidebar-left')).toBeVisible();
    await expect(page.locator('#sidebar-right')).toBeVisible();
    await expect(page.locator('#custom-room-input')).toHaveValue('Bakery');

    // Dynamic catalog & preset counts
    await expect(page.locator('#preset-total-label')).toHaveText('21');
    await expect(page.locator('#catalog-count-tab')).toHaveText('86');

    // Switch to Catalog tab & search
    await page.click('#tab-catalog');
    await expect(page.locator('#panel-catalog')).toBeVisible();
    await page.fill('#catalog-search', 'piano');
    await expect(page.locator('#catalog-grid .rf-catalog-card')).toHaveCount(1);

    // Export dropdown & JSON modal
    await page.click('#btn-export-menu');
    await expect(page.locator('#export-dropdown')).toBeVisible();
    await page.click('#btn-json-modal');
    await expect(page.locator('#modal-json')).toHaveClass(/is-open/);
    const jsonText = await page.locator('#json-textarea').inputValue();
    expect(JSON.parse(jsonText).roomTitle).toBe('Bakery');
    await page.click('#btn-close-json');
    await expect(page.locator('#modal-json')).not.toHaveClass(/is-open/);

    // Check no horizontal overflow at 1366x768
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    expect(overflow).toBe(false);

    errors.assertClean(expect);
  });
});
