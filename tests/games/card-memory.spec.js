const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors, assertModernGameChrome } = require('../helpers/test-env');

test.describe('Memory Card (card-memory)', () => {
  test('theme sync, Memory Blitz, Pairs Match with Bulk Import + Media URL + 2 teams, Whats Missing, and KlassKitSets reload', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/games/card-memory/index.html', { waitUntil: 'domcontentloaded' });

    await assertModernGameChrome(page, expect, {
      themeBtn: '#theme-btn',
      themeKey: 'theme_card-memory',
      restoreLight: false,
    });

    // Blitz mode: Start -> Hide -> Reveal
    await page.click('#btn-start');
    await page.click('#btn-hide');
    await expect(page.locator('.memory-card-inner.rotate-y-180')).toHaveCount(8);
    await page.click('#controls-reveal button:has-text("Reveal Answers")');
    await expect(page.locator('.memory-card-inner.rotate-y-180')).toHaveCount(0);

    // Setup + Bulk Import Pairs + KlassKitMediaInput Image URL + KlassKitSets Save
    await page.click('#setup-btn');
    await expect(page.locator('#setup-modal')).toHaveClass(/open/);

    await page.click('#bulk-import-btn');
    await expect(page.locator('#cm-bulk-import')).toHaveClass(/open/);
    await page.fill('#cm-bulk-import-textarea', 'Hot | Cold\nBig | Small\nFast | Slow');
    await page.click('#cm-bulk-import [data-role="confirm"]');
    await expect(page.locator('#cm-bulk-import')).not.toHaveClass(/open/);

    const svgImg = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="red"/></svg>';
    await page.click('#add-image-url-btn');
    await expect(page.locator('#kk-media-url-modal')).toBeVisible();
    await page.fill('#kk-url-modal-input', svgImg);
    await page.click('#kk-url-modal-confirm');
    await expect(page.locator('#image-preview img')).toHaveCount(1);

    await page.selectOption('#input-mode', 'pairs');
    await page.selectOption('#input-teams', '2');

    await page.locator('[data-kk-inline-action="save"]').click();
    await page.fill('#card-memory-save-modal [data-role="name-input"]', 'Opposites & Picture');
    await page.click('#card-memory-save-modal [data-role="save-confirm"]');
    await expect(page.locator('[data-kk-inline-set-id]')).toContainText('Opposites & Picture');

    await page.click('#setup-modal button:has-text("Apply & Play")');

    // Pairs Match verification: 4 pairs (8 cards), flip pair_0 -> Team 1 gets 1 pt
    await expect(page.locator('#pairs-scoreboard')).toBeVisible();
    await expect(page.locator('#game-grid .memory-card-shell')).toHaveCount(8);
    const pairZeroCards = page.locator('#game-grid .memory-card-shell[data-pair-id="pair_0"]');
    await expect(pairZeroCards).toHaveCount(2);
    await pairZeroCards.nth(0).click();
    await pairZeroCards.nth(1).click();
    await expect(page.locator('#pairs-teams-list .team-score-chip').first()).toContainText('1');
    await expect(page.locator('#pairs-progress-badge')).toContainText('1 / 4 pairs');

    // What's Missing mode verification (configured from Setup menu)
    await page.click('#setup-btn');
    await expect(page.locator('#setup-modal')).toHaveClass(/open/);
    await page.selectOption('#input-mode', 'missing');
    await page.click('#setup-modal button:has-text("Apply & Play")');
    await page.click('#btn-vanish');
    await expect(page.locator('[data-missing-slot="true"] .memory-card-inner.rotate-y-180')).toHaveCount(1);
    await page.click('#btn-reveal-missing');
    await expect(page.locator('[data-missing-slot="true"] .memory-card-inner.rotate-y-180')).toHaveCount(0);

    // Reload restores persisted KlassKitSets deck
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('#game-grid')).toContainText('Hot');

    errors.assertClean(expect);
  });
});
