const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors, assertModernGameChrome } = require('../helpers/test-env');

test.describe('Card Match Overhaul', () => {
  test('4 mode pills boot, click mode -> instant example play, flip & match, and return to modes', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/games/cardmatch/index.html', { waitUntil: 'domcontentloaded' });

    // Boots on 4-mode selection screen
    await expect(page.locator('#mode-selection')).not.toHaveClass(/is-hidden/);
    await expect(page.locator('[data-mode-card]')).toHaveCount(4);
    await expect(page.locator('#game-screen')).toHaveClass(/is-hidden/);

    await assertModernGameChrome(page, expect, {
      themeBtn: '#theme-toggle-btn',
      themeKey: 'theme_card-match',
      restoreLight: false,
    });

    // Click Term & Definition -> launches directly into example play on stage
    await page.click('[data-mode-card="text-definition"]');
    await expect(page.locator('#mode-selection')).toHaveClass(/is-hidden/);
    await expect(page.locator('#game-screen')).not.toHaveClass(/is-hidden/);

    const cards = page.locator('#game-grid .game-card');
    await expect(cards).toHaveCount(12);
    await expect(page.locator('#pairs-progress')).toHaveText('0 / 6');

    // Click first card and its matching partner
    await cards.nth(0).click();
    await expect(cards.nth(0)).toHaveClass(/flipped/);

    const firstMatchId = await cards.nth(0).getAttribute('data-match-id');
    const partnerIndex = await page.evaluate((matchId) => {
      const all = Array.from(document.querySelectorAll('#game-grid .game-card'));
      return all.findIndex((el, i) => i !== 0 && el.dataset.matchId === matchId);
    }, firstMatchId);

    expect(partnerIndex).toBeGreaterThan(0);
    await cards.nth(partnerIndex).click();
    await expect(cards.nth(0)).toHaveClass(/matched/);
    await expect(cards.nth(partnerIndex)).toHaveClass(/matched/);
    await expect(page.locator('#pairs-progress')).toHaveText('1 / 6');

    // Return to Modes and click Text to Image -> launches example image+text play
    await page.click('#modes-btn');
    await expect(page.locator('#mode-selection')).not.toHaveClass(/is-hidden/);
    await page.click('[data-mode-card="text-img"]');
    await expect(page.locator('#game-screen')).not.toHaveClass(/is-hidden/);
    await expect(page.locator('#game-grid .game-card')).toHaveCount(12);
    await expect(page.locator('#game-grid img')).toHaveCount(6);

    errors.assertClean(expect);
  });

  test('setup studio: team mode, bulk import, KlassKitSets, and full round win', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/games/cardmatch/index.html', { waitUntil: 'domcontentloaded' });
    await page.click('[data-mode-card="text-definition"]');

    // Open Setup Modal
    await page.click('#setup-btn');
    await expect(page.locator('#setup-modal')).toHaveClass(/is-open/);
    await expect(page.locator('#sets-library-slot .kk-sets-bar')).toBeVisible();

    // Ensure sets library bar fits cleanly without horizontal overflow
    const overflow = await page.evaluate(() => {
      const pane = document.querySelector('.setup-library-pane');
      const bar = document.querySelector('#sets-library-slot .kk-sets-bar');
      return {
        paneOverflow: pane ? pane.scrollWidth > pane.clientWidth + 1 : true,
        barOverflow: bar ? bar.scrollWidth > bar.clientWidth + 1 : true,
      };
    });
    expect(overflow).toEqual({ paneOverflow: false, barOverflow: false });

    // Enable 2 Teams
    await page.click('[data-team-count="2"]');
    await expect(page.locator('#team-config-panel')).not.toHaveClass(/is-hidden/);

    // Switch to Custom mode to access the pair editor & Paste List bulk import
    await page.click('#qc-btn-custom');
    await expect(page.locator('#setup-modal')).toHaveAttribute('data-setup-mode', 'custom');
    await expect(page.locator('#btn-bulk-import')).toBeVisible();

    // Load a 2-pair deck via Paste List (replace current deck)
    await page.click('#btn-bulk-import');
    const importModal = page.locator('.kk-import-overlay.open');
    await expect(importModal).toBeVisible();
    await importModal.locator('textarea').fill('Sun | Moon\nDay | Night');
    const replaceCheckbox = importModal.locator('input[type="checkbox"]').first();
    if (!(await replaceCheckbox.isChecked())) {
      await replaceCheckbox.check();
    }
    await importModal.locator('button:has-text("Import")').click();

    await expect(page.locator('#pair-count')).toHaveText('2 pairs');

    // Apply & Play
    await page.click('#start-game-btn');
    await expect(page.locator('#setup-modal')).not.toHaveClass(/is-open/);
    await expect(page.locator('#team-scoreboard')).not.toHaveClass(/is-hidden/);
    await expect(page.locator('#team-scoreboard .team-pill')).toHaveCount(2);

    const cards = page.locator('#game-grid .game-card');
    await expect(cards).toHaveCount(4);

    // Match all 2 pairs
    for (let step = 0; step < 2; step++) {
      const pairIndices = await page.evaluate(() => {
        const unmatched = Array.from(document.querySelectorAll('#game-grid .game-card:not(.matched)'));
        if (unmatched.length < 2) return null;
        const targetId = unmatched[0].dataset.matchId;
        const partner = unmatched.find((el, i) => i > 0 && el.dataset.matchId === targetId);
        return [Number(unmatched[0].dataset.index), Number(partner.dataset.index)];
      });
      expect(pairIndices).not.toBeNull();
      await cards.nth(pairIndices[0]).click();
      await cards.nth(pairIndices[1]).click();
      await expect(cards.nth(pairIndices[1])).toHaveClass(/matched/);
    }

    // Win modal appears with stats & pairs review
    await expect(page.locator('#win-modal')).toHaveClass(/is-open/, { timeout: 3000 });
    await expect(page.locator('#final-accuracy')).toHaveText('100%');
    await expect(page.locator('#win-team-podium')).not.toHaveClass(/is-hidden/);

    errors.assertClean(expect);
  });
});
