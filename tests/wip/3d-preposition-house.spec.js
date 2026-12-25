const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.use({ viewport: { width: 1366, height: 768 } });

test.describe('Sunny House 3D (3d-preposition-house)', () => {
  test('renders two-story cartoon house, teleport/swap/carry flows, fullscreen control, and minimap without errors', async ({ context }) => {
    test.setTimeout(150000);
    await setupTestEnv(context, { sandbox: true, clearStorage: true });
    const page = await context.newPage();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const errors = trackErrors(page);

    await page.goto('/apps/worlds/3d-preposition-house/index.html', { waitUntil: 'networkidle' });

    await expect(page.locator('#top-bar h1')).toContainText('Sunny House 3D');
    await expect(page.locator('#canvas-wrap canvas')).toBeVisible();
    await expect(page.locator('#minimap-canvas')).toBeVisible();
    await expect(page.locator('#items-list [data-item-id]')).toHaveCount(16);
    await expect(page.locator('#sentence-text')).toContainText('Teddy Bear');

    // View modes and lighting moods
    await page.click('[data-view="floor1"]');
    await page.click('[data-view="floor2"]');
    await page.click('[data-view="full"]');
    await page.click('[data-view="dollhouse"]');
    await page.click('[data-mood="golden"]');
    await page.click('[data-mood="night"]');
    await page.click('[data-mood="day"]');

    // Labels, SFX, Hide UI, and Fullscreen controls
    await page.click('#btn-labels');
    await expect(page.locator('#labels-text')).toContainText('Selected');
    await page.click('#btn-sfx');
    await expect(page.locator('#btn-sfx')).toHaveAttribute('aria-pressed', 'false');
    await page.click('#btn-sfx');
    await expect(page.locator('#btn-sfx')).toHaveAttribute('aria-pressed', 'true');

    await page.click('#btn-clean');
    await expect(page.locator('body')).toHaveClass(/ui-hidden/);
    await page.click('#btn-clean');
    await expect(page.locator('body')).not.toHaveClass(/ui-hidden/);

    await expect(page.locator('#btn-fullscreen')).toBeVisible();
    await expect(page.locator('#btn-fullscreen')).toHaveAttribute('aria-label', 'Toggle fullscreen');

    // Hide/show sentence toggle
    await page.click('#btn-toggle-sentence');
    await expect(page.locator('#sentence-text')).toContainText('hidden');
    await page.click('#btn-toggle-sentence');
    await expect(page.locator('#sentence-text')).toContainText('Teddy Bear');

    // Rooms tab & minimap floor switching
    await page.click('#tab-rooms');
    await expect(page.locator('#rooms-list [data-room-id]')).toHaveCount(8);
    await page.click('#tab-items');
    await page.click('#mm-f2');
    await expect(page.locator('#mm-f2')).toHaveClass(/active/);
    await page.click('#mm-f1');

    // Floor filter
    await page.click('#floor-filters [data-filter="2"]');
    const f2Count = await page.locator('#items-list [data-item-id]').count();
    expect(f2Count).toBeGreaterThan(0);
    expect(f2Count).toBeLessThan(16);
    await page.click('#floor-filters [data-filter="all"]');
    await expect(page.locator('#items-list [data-item-id]')).toHaveCount(16);

    // Teleport mode banner toggle
    await page.click('#btn-tp-mode');
    await expect(page.locator('#teleport-banner')).toHaveClass(/open/);
    await page.click('#btn-cancel-tp');
    await expect(page.locator('#teleport-banner')).not.toHaveClass(/open/);

    // Pick Spot modal & Undo
    await page.click('#btn-pick-spot');
    await expect(page.locator('#modal-pick')).toHaveClass(/open/);
    await page.locator('#pick-spots-container [data-anchor-id="k_table"]').click();
    await expect(page.locator('#modal-pick')).not.toHaveClass(/open/);
    await expect(page.locator('#btn-undo')).toBeEnabled();
    await page.click('#btn-undo');
    await expect(page.locator('#btn-undo')).toBeDisabled();

    // Swap 2 modal
    await page.click('#btn-swap-modal');
    await expect(page.locator('#modal-swap')).toHaveClass(/open/);
    await page.click('#confirm-swap');
    await expect(page.locator('#modal-swap')).not.toHaveClass(/open/);
    await expect(page.locator('#btn-undo')).toBeEnabled();

    // Pick Up / Drop Here
    await page.click('#btn-carry');
    await expect(page.locator('#carry-text')).toHaveText('Drop Here');
    await page.click('#btn-carry');
    await expect(page.locator('#carry-text')).toHaveText('Pick Up');

    // Surprise & Reset
    await page.click('#btn-surprise');
    await page.click('#btn-reset');
    await expect(page.locator('#btn-undo')).toBeDisabled();

    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });
});
