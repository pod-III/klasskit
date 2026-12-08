const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors, assertModernGameChrome } = require('./helpers/test-env');

test.describe('Word Sort', () => {
  test('theme sync, starter pack, tap-to-sort, bulk import, KlassKitSets, and Student View sync', async ({ context }) => {
    await setupTestEnv(context);
    const page = await context.newPage();
    const playerPage = await context.newPage();
    const hostErrors = trackErrors(page);
    const playerErrors = trackErrors(playerPage);

    await page.setViewportSize({ width: 1280, height: 800 });
    await playerPage.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/games/word-sort/index.html', { waitUntil: 'domcontentloaded' });

    await assertModernGameChrome(page, expect, {
      themeBtn: '#themeToggleBtn',
      themeKey: 'theme_word-sort',
      restoreLight: true,
    });

    // Load "Nouns, Verbs & Adjectives" starter pack from empty state
    await page.click('#empty-starter-pills button:has-text("Nouns, Verbs & Adjectives")');
    await expect(page.locator('#categories-container .category-zone')).toHaveCount(3);
    await expect(page.locator('#word-pool .word-chip')).toHaveCount(12);

    // Open Student View and verify sync
    await playerPage.goto('/apps/games/word-sort/index.html?player=1', { waitUntil: 'domcontentloaded' });
    await expect(playerPage.locator('#categories-container .category-zone')).toHaveCount(3, { timeout: 6000 });
    await expect(playerPage.locator('#word-pool .word-chip')).toHaveCount(12);

    // Tap-to-sort a word into its matching category zone
    const firstChip = page.locator('#word-pool .word-chip').first();
    const chipCategory = await firstChip.getAttribute('data-category');
    await firstChip.click();
    await expect(firstChip).toHaveClass(/is-selected/);

    const targetZone = page.locator(`.category-zone[data-category="${chipCategory}"]`);
    await targetZone.click();
    await expect(page.locator('#word-pool .word-chip')).toHaveCount(11);
    await expect(page.locator('#correct-count')).toHaveText('1');
    await expect(page.locator('#accuracy')).toHaveText('100%');

    // Open Setup Drawer, test Bulk Import & KlassKitSets save
    await page.click('#setupToggleBtn');
    await expect(page.locator('#controls')).not.toHaveClass(/is-collapsed/);

    await page.click('#controls button:has-text("Bulk Import")');
    await expect(page.locator('#word-sort-bulk-import')).toHaveClass(/open/);
    await page.fill('#word-sort-bulk-import-textarea', 'Fruit: apple, banana\nAnimal: cat, dog');
    await page.click('#word-sort-bulk-import [data-role="confirm"]');
    await expect(page.locator('#word-sort-bulk-import')).not.toHaveClass(/open/);

    await expect(page.locator('#categories-container .category-zone')).toHaveCount(2);
    await expect(page.locator('#word-pool .word-chip')).toHaveCount(4);

    // Save set in KlassKitSets
    await page.click('#setupToggleBtn');
    await page.locator('[data-kk-bar="save"]').click();
    await page.fill('#word-sort-save-modal [data-role="name-input"]', 'Fruit & Animals');
    await page.click('#word-sort-save-modal [data-role="save-confirm"]');
    await expect(page.locator('[data-kk-bar="rename"]')).toContainText('Fruit & Animals');

    hostErrors.assertClean(expect);
    playerErrors.assertClean(expect);
  });
});
