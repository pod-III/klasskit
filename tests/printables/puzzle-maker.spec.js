const { test, expect } = require('@playwright/test');
const { TINY_PNG_BUFFER, setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Puzzle Maker (puzzle-maker)', () => {
  test('Quick/Custom modes, starter sample, layouts, Try Puzzle, upload, placeholder sync, and KlassKitSets', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1366, height: 768 });

    await page.goto('/apps/printables/puzzle-maker/index.html', { waitUntil: 'domcontentloaded' });

    // Defaults to Quick mode with starter example puzzle ready immediately
    await expect(page.locator('body')).toHaveAttribute('data-mode', 'quick');
    await expect(page.locator('#canvasWrap')).toBeVisible();
    await expect(page.locator('#qc-btn-quick')).toHaveClass(/active/);

    // No horizontal overflow on 1366x768 Chromebook viewport
    const overflowEdit = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    expect(overflowEdit).toBe(false);

    // Dark toggle
    await page.click('#darkToggle');
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.click('#darkToggle');
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    // Quick essentials: Example set loads 4 pages, Orientation + Cut-Out/Scrambled layouts work
    await page.click('#quickExampleBtn');
    await expect(page.locator('#pageCountLbl')).toHaveText('4');
    await page.click('#orientLandscape');
    await expect(page.locator('#sheetFrame')).toHaveAttribute('data-orient', 'landscape');
    await page.click('.layout-btn[data-layout="scrambled"]');
    await expect(page.locator('#gapRow')).toBeVisible();
    await expect(page.locator('#sheetFrame')).toHaveClass(/is-sheet/);
    await page.click('#shuffleBtn');

    // Interactive Try Puzzle stage dominates viewport
    await page.click('#tryPuzzleBtn');
    await expect(page.locator('#playWrap')).toBeVisible();
    await expect(page.locator('#playWinOverlay')).toBeHidden();
    await expect(page.locator('#playHintOverlay')).toBeHidden();
    await expect(page.locator('body')).toHaveClass(/play-mode/);
    const playBox = await page.locator('#playCanvas').boundingBox();
    expect(playBox.width).toBeGreaterThan(300);
    expect(playBox.height).toBeGreaterThan(250);
    await page.keyboard.press('Escape');
    await expect(page.locator('#playWrap')).toBeHidden();
    await expect(page.locator('#canvasWrap')).toBeVisible();

    // State handoff: Quick -> Custom preserves pages, orientation, and layout
    await page.click('#qc-btn-custom');
    await expect(page.locator('body')).toHaveAttribute('data-mode', 'custom');
    await expect(page.locator('#pageCountLbl')).toHaveText('4');
    await expect(page.locator('#orientLandscape')).toHaveClass(/active/);
    await expect(page.locator('.layout-btn[data-layout="scrambled"]')).toHaveClass(/active/);

    // Empty Title / Instructions fall back to placeholder in preview header
    await expect(page.locator('#sheetTitle')).toHaveValue('');
    await expect(page.locator('#sheetSubtitle')).toHaveValue('');
    await page.locator('label.toggle-chip').filter({ hasText: 'Show Header' }).click();
    await expect(page.locator('#previewHeader')).toBeVisible();
    await expect(page.locator('#previewTitle')).toHaveText('Classroom Puzzle');
    await expect(page.locator('#previewSubtitle')).toHaveText('Cut along the lines and solve the picture.');

    // Customizing title updates live header; New Set resets back to empty placeholders
    await page.fill('#sheetTitle', 'Animals Unit 3');
    await expect(page.locator('#previewTitle')).toHaveText('Animals Unit 3');
    await page.click('#qc-btn-quick');
    await page.click('#quickNewBtn');
    const confirmBtn = page.locator('#kk-confirm-modal button').filter({ hasText: /New Set/i });
    if (await confirmBtn.isVisible().catch(() => false)) {
      await confirmBtn.click();
    }
    await expect(page.locator('#empty')).toBeVisible();

    // Upload a PNG to generate puzzle canvas
    await page.setInputFiles('#fileIn', {
      name: 'puzzle.png',
      mimeType: 'image/png',
      buffer: TINY_PNG_BUFFER,
    });
    await expect(page.locator('#canvasWrap')).toBeVisible();

    // Switch back to Custom to verify title reset & save via KlassKitSets
    await page.click('#qc-btn-custom');
    await expect(page.locator('#sheetTitle')).toHaveValue('');
    await page.locator('#sets-library-slot [data-kk-bar="save"], #sets-library-slot [data-kk-inline-action="save"]').first().click();
    await page.fill('[id*="save-modal"] [data-role="name-input"]', 'Sample Puzzle');
    await page.click('[id*="save-modal"] [data-role="save-confirm"]');

    // Bulk Import with @title/@subtitle metadata (replacing current set)
    await page.click('#bulkImportBtn');
    const importOverlay = page.locator('#puzzle-bulk-import-overlay');
    await expect(importOverlay).toBeVisible();
    await importOverlay.locator('textarea').fill('@title: Weather Pack\n@subtitle: Match each weather scene.\n🌞 | SUNNY | Bright sky\n🌧️ | RAINY | Wet clouds');
    const appendBox = importOverlay.locator('input[type="checkbox"]').first();
    if (await appendBox.isChecked()) await appendBox.uncheck();
    await importOverlay.locator('button').filter({ hasText: /Create Puzzle Pages/i }).click();
    await expect(page.locator('#sheetTitle')).toHaveValue('Weather Pack');
    await expect(page.locator('#sheetSubtitle')).toHaveValue('Match each weather scene.');
    await expect(page.locator('#pageCountLbl')).toHaveText('2');

    errors.assertClean(expect);
  });
});
