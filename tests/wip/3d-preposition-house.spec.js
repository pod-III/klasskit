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
    await expect(page.locator('#items-list [data-item-id]')).toHaveCount(24);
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
    expect(f2Count).toBeLessThan(24);
    await page.click('#floor-filters [data-filter="all"]');
    await expect(page.locator('#items-list [data-item-id]')).toHaveCount(24);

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

    // Multi-camera views: 3rd person, 1st person (with crosshair), single room exclusive, view resets to Orbit
    await page.click('[data-cam="third"]');
    await expect(page.locator('[data-cam="third"]')).toHaveClass(/active/);
    await page.click('[data-cam="first"]');
    await expect(page.locator('#fp-crosshair')).toBeVisible();
    await page.click('[data-view="dollhouse"]');
    await expect(page.locator('[data-cam="orbit"]')).toHaveClass(/active/);
    await expect(page.locator('#fp-crosshair')).toBeHidden();
    await page.click('[data-cam="room"]');
    await expect(page.locator('#room-excl-bar')).toBeVisible();
    const firstRoom = await page.locator('#room-excl-name').textContent();
    await page.click('#room-next');
    const secondRoom = await page.locator('#room-excl-name').textContent();
    expect(secondRoom).not.toBe(firstRoom);
    await page.click('[data-cam="orbit"]');
    await expect(page.locator('#room-excl-bar')).toBeHidden();
    await expect(page.locator('#fp-crosshair')).toBeHidden();

    // Controls Guide modal
    await page.click('#btn-help');
    await expect(page.locator('#modal-help')).toHaveClass(/open/);
    await page.click('#close-help');
    await expect(page.locator('#modal-help')).not.toHaveClass(/open/);

    // Family (5) tab, context-aware bottom bar & Action Mode (multi-slot non-overlapping eating)
    await page.click('[data-mode="actions"]');
    await expect(page.locator('#panel-family')).toBeVisible();
    await expect(page.locator('#family-list [data-char-id]')).toHaveCount(5);
    await expect(page.locator('#btn-tp-mode')).toBeHidden();
    await expect(page.locator('#btn-act-once')).toBeVisible();
    await expect(page.locator('#btn-random-action')).toBeVisible();
    await page.click('#action-grid [data-action-id="eating"]');
    await expect(page.locator('#sentence-text')).toContainText('eating');
    await page.click('#family-list [data-char-id="dad"]');
    await page.click('#action-grid [data-action-id="eating"]');
    await expect(page.locator('#sentence-text')).toContainText('eating');
    await page.click('#action-grid [data-action-id="sleeping"]');
    await expect(page.locator('#sentence-text')).toContainText('sleeping');
    await page.click('#btn-act-once');
    await page.click('#btn-random-action');
    await page.click('[data-mode="prepositions"]');
    await expect(page.locator('#btn-act-once')).toBeHidden();
    await expect(page.locator('#btn-random-action')).toBeHidden();
    await expect(page.locator('#btn-tp-mode')).toBeVisible();

    // Final reset to defaults
    await page.click('#btn-reset');

    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });
});
