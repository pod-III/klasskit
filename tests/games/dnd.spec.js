const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('RPG Hub & Arcane Tabletop Smoke Tests (Sandbox Mode)', () => {
  test('RPG Hub landing page loads cleanly and displays all 4 tool cards', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);

    const response = await page.goto('/apps/games/dnd-hub/index.html', { waitUntil: 'domcontentloaded' });
    expect(response?.status()).toBe(200);

    await expect(page.locator('main h1')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('main h1')).toContainText('RPG HUB');

    await expect(page.locator('a[data-shortcut="1"]')).toBeVisible();
    await expect(page.locator('a[data-shortcut="1"]')).toContainText('Character Roster');
    await expect(page.locator('a[data-shortcut="2"]')).toBeVisible();
    await expect(page.locator('a[data-shortcut="2"]')).toContainText('Arcane Tabletop');
    await expect(page.locator('a[data-shortcut="3"]')).toBeVisible();
    await expect(page.locator('a[data-shortcut="3"]')).toContainText('Dungeon Printer');
    await expect(page.locator('a[data-shortcut="4"]')).toBeVisible();
    await expect(page.locator('a[data-shortcut="4"]')).toContainText('Arcane Soundboard');

    errors.assertClean(expect, { console: true });
  });

  test('Arcane Tabletop (dnd-map) loads cleanly and toggles DM/Player view', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);

    const response = await page.goto('/apps/games/dnd-hub/pages/dnd-map/index.html', { waitUntil: 'load' });
    expect(response?.status()).toBe(200);

    await expect(page.locator('#dm-sidebar')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#tool-sidebar')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#canvas-wrapper')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#layer-ruler')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#campaign-select')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#btn-new-map')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#mode-toggle')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#mode-toggle')).toContainText('Enter Player View');

    await expect(page.locator('#layer-map')).toBeAttached();
    await expect(page.locator('#layer-grid')).toBeAttached();
    await expect(page.locator('#layer-token')).toBeAttached();
    await expect(page.locator('#layer-fog')).toBeAttached();
    await expect(page.locator('#layer-los')).toBeAttached();

    await page.locator('#mode-toggle').click();
    await expect(page.locator('#dm-sidebar')).toBeHidden();
    await expect(page.locator('#tool-sidebar')).toBeHidden();
    await expect(page.locator('#player-toolbar')).toBeVisible();
    await expect(page.locator('#mode-toggle')).toContainText('Enter DM View');

    await page.locator('#mode-toggle').click();
    await expect(page.locator('#dm-sidebar')).toBeVisible();
    await expect(page.locator('#tool-sidebar')).toBeVisible();
    await expect(page.locator('#player-toolbar')).toBeHidden();
    await expect(page.locator('#mode-toggle')).toContainText('Enter Player View');

    errors.assertClean(expect, { console: true });
  });
});
