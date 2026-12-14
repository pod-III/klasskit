const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors, assertModernGameChrome } = require('../helpers/test-env');

test.describe('Memory Block (memory-block)', () => {
  test('immediately visible board, 2x3 grid, Bulk Import + Media URL + KlassKitSets, Reverse mode + keyboard 1-6, and Team mode', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/games/simon-memory/index.html', { waitUntil: 'domcontentloaded' });

    // Immediately visible arcade board (no blocking modal)
    await expect(page.locator('#pad-grid')).toBeVisible();
    await expect(page.locator('#pad-grid > button')).toHaveCount(4);

    await assertModernGameChrome(page, expect, {
      themeBtn: '#theme-toggle-btn',
      themeKey: 'theme_memory-block',
      restoreLight: false,
    });

    // Customize: switch to 2x3 + Reverse Mode + Fast + Bulk Import labels + URL image + 2 Teams + KlassKitSets save
    await page.click('#customize-btn');
    await expect(page.locator('#setup-modal')).toHaveClass(/open/);

    await page.click('#mode-2x3');
    await expect(page.locator('#pad-grid > button')).toHaveCount(6);

    await page.click('#bulk-import-btn');
    await expect(page.locator('#mb-bulk-import')).toHaveClass(/open/);
    await page.fill('#mb-bulk-import-textarea', 'Apple\nBanana\nCherry\nDate\nElderberry\nFig');
    await page.click('#mb-bulk-import [data-role="confirm"]');
    await expect(page.locator('#mb-bulk-import')).not.toHaveClass(/open/);

    const svgImg = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="green"/></svg>';
    await page.click('[data-url-pad="pink"]');
    await expect(page.locator('#kk-media-url-modal')).toBeVisible();
    await page.fill('#kk-url-modal-input', svgImg);
    await page.click('#kk-url-modal-confirm');
    await expect(page.locator('#preview-pink img')).toHaveCount(1);

    await page.click('[data-play-mode="reverse"]');
    await page.click('[data-speed="fast"]');

    await page.locator('[data-kk-inline-action="save"]').click();
    await page.fill('#memory-block-save-modal [data-role="name-input"]', 'Six Fruits Pack');
    await page.click('#memory-block-save-modal [data-role="save-confirm"]');
    await expect(page.locator('[data-kk-inline-set-id]')).toContainText('Six Fruits Pack');

    await page.click('#save-btn');
    await expect(page.locator('#setup-modal')).not.toHaveClass(/open/);
    await expect(page.locator('#pad-grid')).toContainText('Apple');
    await expect(page.locator('#pad-grid')).toContainText('Fig');
    await expect(page.locator('#img-display-pink')).toHaveCount(1);

    // Start Reverse + Fast sequence
    await page.click('#start-btn');

    await expect.poll(async () => await page.evaluate(() => window.__MB_TEST_STATE__.canClick)).toBe(true);

    // Replay Pattern helper re-plays sequence then returns turn
    await page.click('#replay-btn');
    await expect.poll(async () => await page.evaluate(() => window.__MB_TEST_STATE__.canClick)).toBe(true);

    // Enter level 1 key via keyboard
    const lvl1Key = await page.evaluate(() => {
      const st = window.__MB_TEST_STATE__;
      const padId = st.sequence[0];
      const btn = document.getElementById(padId);
      return btn ? btn.dataset.padIndex : '1';
    });
    await page.keyboard.press(lvl1Key);
    await expect(page.locator('#level-title')).toHaveText('Level 2');
    await expect(page.locator('#score')).toHaveText('1');

    // Wait for level 2 turn then solve IN REVERSE ORDER
    await expect.poll(async () => await page.evaluate(() => window.__MB_TEST_STATE__.canClick)).toBe(true);
    const revKeys = await page.evaluate(() => {
      const st = window.__MB_TEST_STATE__;
      return st.sequence.slice().reverse().map((id) => document.getElementById(id)?.dataset.padIndex || '1');
    });
    for (const k of revKeys) {
      await page.keyboard.press(k);
    }
    await expect(page.locator('#level-title')).toHaveText('Level 3');
    await expect(page.locator('#score')).toHaveText('2');

    // Enable Team Turn Mode inside Setup -> displays 2 teams with hearts on stage
    await page.click('#customize-btn');
    await page.selectOption('#team-mode-select', '2');
    await page.click('#save-btn');
    await expect(page.locator('#team-strip')).toBeVisible();
    await expect(page.locator('#team-strip .mb-team-chip')).toHaveCount(2);

    // Reload persists 2x3 custom pads via KlassKitSets
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('#pad-grid > button')).toHaveCount(6);
    await expect(page.locator('#pad-grid')).toContainText('Apple');

    errors.assertClean(expect);
  });
});
