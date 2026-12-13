const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors, assertModernGameChrome } = require('../helpers/test-env');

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

    // Close Setup drawer before dragging on stage
    await page.keyboard.press('Escape');
    await expect(page.locator('#controls')).toHaveClass(/is-collapsed/);

    // Drag-and-drop from #word-pool to matching category zone
    const dragChip = page.locator('#word-pool .word-chip').first();
    const dragChipCat = await dragChip.getAttribute('data-category');
    const dragChipText = (await dragChip.textContent()).trim();
    const dragTargetZone = page.locator(`.category-zone[data-category="${dragChipCat}"]`);
    const otherZone = page.locator(`.category-zone:not([data-category="${dragChipCat}"])`).first();

    const chipBox = await dragChip.boundingBox();
    const targetBox = await dragTargetZone.boundingBox();
    await page.mouse.move(chipBox.x + chipBox.width / 2, chipBox.y + chipBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(targetBox.x + targetBox.width / 2, targetBox.y + targetBox.height / 2, { steps: 10 });
    await page.mouse.up();

    await expect(dragTargetZone.locator('.word-counter')).toHaveText('1');
    await expect(dragTargetZone.locator(`.word-chip:has-text("${dragChipText}")`)).toBeVisible();
    await expect(page.locator('#word-pool .word-chip')).toHaveCount(3);

    // Drag placed chip from one zone to another zone and verify old zone counter decrements
    const placedChip = dragTargetZone.locator(`.word-chip:has-text("${dragChipText}")`);
    const placedBox = await placedChip.boundingBox();
    const otherBox = await otherZone.boundingBox();
    await page.mouse.move(placedBox.x + placedBox.width / 2, placedBox.y + placedBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(otherBox.x + otherBox.width / 2, otherBox.y + otherBox.height / 2, { steps: 10 });
    await page.mouse.up();

    await expect(dragTargetZone.locator('.word-counter')).toHaveText('0');
    await expect(otherZone.locator('.word-counter')).toHaveText('1');

    // Drag placed chip back to word bank (drop on #word-bank-container)
    const movedChip = otherZone.locator(`.word-chip:has-text("${dragChipText}")`);
    const movedBox = await movedChip.boundingBox();
    const bankBox = await page.locator('#word-bank-container').boundingBox();
    await page.mouse.move(movedBox.x + movedBox.width / 2, movedBox.y + movedBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(bankBox.x + bankBox.width / 2, bankBox.y + bankBox.height / 2, { steps: 10 });
    await page.mouse.up();

    await expect(otherZone.locator('.word-counter')).toHaveText('0');
    await expect(page.locator('#word-pool .word-chip')).toHaveCount(4);

    // Place one word correctly, then reload and verify full workspace persistence
    const persistChip = page.locator('#word-pool .word-chip').first();
    const persistCat = await persistChip.getAttribute('data-category');
    await persistChip.click();
    await page.locator(`.category-zone[data-category="${persistCat}"]`).click();
    await expect(page.locator('#word-pool .word-chip')).toHaveCount(3);
    await expect(page.locator('#correct-count')).toHaveText('1');

    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('#categories-container .category-zone')).toHaveCount(2);
    await expect(page.locator(`.category-zone[data-category="${persistCat}"] .word-counter`)).toHaveText('1');
    await expect(page.locator('#word-pool .word-chip')).toHaveCount(3);
    await expect(page.locator('#correct-count')).toHaveText('1');
    await expect(page.locator('[data-kk-bar="rename"]')).toContainText('Fruit & Animals');

    hostErrors.assertClean(expect);
    playerErrors.assertClean(expect);
  });
});
