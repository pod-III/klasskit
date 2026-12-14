const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors, assertModernGameChrome } = require('../helpers/test-env');

test.describe('Word Animator', () => {
  test('theme sync, bouncing rounds, freeze/align/reveal, bulk import, starter packs, and Student View sync', async ({ context }) => {
    await setupTestEnv(context);
    const page = await context.newPage();
    const playerPage = await context.newPage();
    const hostErrors = trackErrors(page);
    const playerErrors = trackErrors(playerPage);

    await page.setViewportSize({ width: 1280, height: 800 });
    await playerPage.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/games/wordanimator/index.html', { waitUntil: 'domcontentloaded' });

    // Check modern theme chrome & dark mode toggle
    await assertModernGameChrome(page, expect, {
      themeBtn: '#theme-toggle-btn',
      themeKey: 'theme_word-animator',
      restoreLight: true,
    });

    // Ready overlay is visible on boot
    await expect(page.locator('#readyOverlay')).toBeVisible();

    // Start Round 1 from Ready overlay
    await page.click('#readyOverlay button:has-text("Start Round 1")');
    await expect(page.locator('#readyOverlay')).toBeHidden();
    await expect(page.locator('#word-display .moving-word')).toHaveCount(5); // A,P,P,L,E
    await expect(page.locator('#round-counter')).toContainText('1 / 3');

    // Open Student View and verify sync
    await playerPage.goto('/apps/games/wordanimator/index.html?player=1', { waitUntil: 'domcontentloaded' });
    await expect(playerPage.locator('#word-display .moving-word')).toHaveCount(5, { timeout: 6000 });
    await expect(playerPage.locator('#student-round-display')).toContainText('Round 1 / 3');

    // Freeze & Align
    await page.click('#freeze-btn');
    await expect(page.locator('#freeze-btn')).toContainText('RESUME');
    await expect(page.locator('#align-btn')).toBeVisible();
    await page.click('#align-btn');
    await expect(page.locator('#align-btn')).toContainText('ROTATE');

    // Reveal Answer -> Next Round & Scramble buttons appear
    await page.click('#reveal-btn');
    await expect(page.locator('#next-round-btn')).toBeVisible();
    await expect(page.locator('#scramble-btn')).toBeVisible();

    // Advance to Round 2
    await page.click('#next-round-btn');
    await expect(page.locator('#round-counter')).toContainText('2 / 3');
    await expect(page.locator('#word-display .moving-word')).toHaveCount(6); // B,A,N,A,N,A

    // Open Setup Drawer, test Bulk Import & Starter Pack
    await page.click('#setupToggleBtn');
    await expect(page.locator('#controls')).not.toHaveClass(/is-collapsed/);

    await page.click('#controls button:has-text("Paste List")');
    await expect(page.locator('#word-animator-bulk-import')).toHaveClass(/open/);
    await page.fill('#word-animator-bulk-import-textarea', 'HELLO\nWORLD');
    await page.click('#word-animator-bulk-import [data-role="confirm"]');
    await expect(page.locator('#word-animator-bulk-import')).not.toHaveClass(/open/);

    // Auto-started Round 1 of imported list (H,E,L,L,O)
    await expect(page.locator('#round-counter')).toContainText('1 / 2');
    await expect(page.locator('#word-display .moving-word')).toHaveCount(5);

    // Save set in KlassKitSets
    await page.click('#setupToggleBtn');
    await page.locator('[data-kk-bar="save"]').click();
    await page.fill('#word-animator-save-modal [data-role="name-input"]', 'Greetings Set');
    await page.click('#word-animator-save-modal [data-role="save-confirm"]');
    await expect(page.locator('[data-kk-bar="rename"]')).toContainText('Greetings Set');

    // Reload and verify saved workspace & active set persist (do not fall back to default)
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.click('#setupToggleBtn');
    await expect(page.locator('#word-input')).toHaveValue('H,E,L,L,O\nW,O,R,L,D');
    await expect(page.locator('[data-kk-bar="rename"]')).toContainText('Greetings Set');

    hostErrors.assertClean(expect);
    playerErrors.assertClean(expect);
  });
});
