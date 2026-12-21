const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Running Dictation printable overhaul', () => {
  test.use({ viewport: { width: 1366, height: 768 } });

  test('defaults to Quick mode with empty title/subtitle, essentials, and 1366x768 fit', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.goto('/apps/printables/running-dictation/index.html', { waitUntil: 'domcontentloaded' });

    await expect(page.locator('body')).toHaveAttribute('data-mode', 'quick');
    await expect(page.locator('#quick-title')).toHaveValue('');
    await expect(page.locator('#quick-source')).not.toHaveValue('');

    // Essentials visible in Quick mode without horizontal overflow
    for (const sel of ['#quick-library-btn', '#quick-example-btn', '[data-q-orient="portrait"]', '[data-q-orient="landscape"]', '#quick-wall-up', '#quick-ws-up', '#quick-print-all-btn']) {
      await expect(page.locator(sel)).toBeVisible();
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    expect(overflow).toBe(true);

    // Quick print footer CTA sits inside the 768px viewport
    const ctaBox = await page.locator('#quick-print-all-btn').boundingBox();
    expect(ctaBox.y + ctaBox.height).toBeLessThanOrEqual(768);

    // Orientation + font sizes sync to preview & print
    await page.click('[data-q-orient="landscape"]');
    await expect(page.locator('html')).toHaveAttribute('data-orient', 'landscape');

    await page.click('#quick-wall-up'); // 26 -> 28
    await page.click('#quick-ws-up'); // 16 -> 17
    await expect(page.locator('#quick-wall-val')).toHaveText('28pt');
    await expect(page.locator('#quick-ws-val')).toHaveText('17pt');

    // Blank title/subtitle fall back to input placeholders when printing
    await page.click('#quick-print-all-btn');
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('#print-wall-title')).toHaveText('e.g., The Secret Garden');
    await expect(page.locator('#print-wall-subtitle')).toHaveText('e.g., Listen to your runner and fill in the blanks.');
    await expect(page.locator('#print-ws-title')).toHaveText('e.g., The Secret Garden');
    await expect(page.locator('#print-ws-subtitle')).toHaveText('e.g., Listen to your runner and fill in the blanks.');
    await expect(page.locator('#print-wall-content .wall-text')).toHaveCSS('font-size', /28pt|37\.3/);
    await expect(page.locator('#print-ws-content')).toHaveCSS('font-size', /17pt|22\.6/);
    await page.emulateMedia({ media: 'screen' });

    // State handoff Quick -> Custom
    await page.fill('#quick-title', 'Morning Story');
    await page.click('#btn-qc-custom');
    await expect(page.locator('body')).toHaveAttribute('data-mode', 'custom');
    await expect(page.locator('#activity-title')).toHaveValue('Morning Story');
    await expect(page.locator('#activity-subtitle')).toHaveValue('');
    await expect(page.locator('#wall-pt-val')).toHaveText('28pt');
    await expect(page.locator('#ws-pt-val')).toHaveText('17pt');
    await expect(page.locator('input[name="page-orient"][value="landscape"]')).toBeChecked();

    errors.assertClean(expect);
  });

  test('syncs title/subtitle on New Set and Bulk Import, plus strips/bank parity and Undo/Redo', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.goto('/apps/printables/running-dictation/index.html', { waitUntil: 'domcontentloaded' });
    await page.click('#btn-qc-custom');

    // Fill title + subtitle, then create new blank set -> both clear
    await page.fill('#activity-title', 'Old Title');
    await page.fill('#activity-subtitle', 'Old Subtitle');
    await page.click('#new-set-btn');
    await page.getByRole('button', { name: 'Discard & Start New' }).click();
    await expect(page.locator('#activity-title')).toHaveValue('');
    await expect(page.locator('#activity-subtitle')).toHaveValue('');
    await expect(page.locator('#source-text')).toHaveValue('');

    // Bulk import with title + subtitle + [brackets] + strips
    await page.click('#open-import-btn');
    await page.locator('#rd-import-overlay textarea').fill(
      '## Market Trip\n> Find the missing food words.\n@A1\n!strips\n1. Buy fresh [apples] today.\n2. Grab warm [bread] now.\n3. Carry cold [milk] home.'
    );
    await page.locator('#rd-import-overlay').getByRole('button', { name: /Import/i }).first().click();

    await expect(page.locator('#activity-title')).toHaveValue('Market Trip');
    await expect(page.locator('#activity-subtitle')).toHaveValue('Find the missing food words.');
    await expect(page.locator('#stats')).toContainText('3 /');

    // Undo / Redo after clearing? Toggle a blank word first
    const firstWord = page.locator('#interactive-area .word').first();
    const wasBlank = await firstWord.evaluate((el) => el.classList.contains('blanked'));
    await firstWord.click();
    await expect(firstWord).toHaveClass(wasBlank ? /^(?!.*\bblanked\b).*/ : /\bblanked\b/);
    await page.click('#undo-btn');
    await expect(firstWord).toHaveClass(wasBlank ? /\bblanked\b/ : /^(?!.*\bblanked\b).*/);
    await page.click('#redo-btn');
    await expect(firstWord).toHaveClass(wasBlank ? /^(?!.*\bblanked\b).*/ : /\bblanked\b/);
    await page.click('#undo-btn');

    // 2-col strips & unnumbered strips & preview == print order
    await page.locator('input[name="strip-cols"][value="2"]').check({ force: true });
    await page.locator('label.toggle-container:has(#strip-numbers-toggle)').click();
    await expect(page.locator('#strip-numbers-toggle')).not.toBeChecked();
    await page.locator('label.toggle-container:has(#shuffle-strips)').click();
    await expect(page.locator('#shuffle-strips')).toBeChecked();
    await page.click('.view-tab[data-view="wall"]');
    const previewStrips = await page.locator('#interactive-area .strip-body').allTextContents();
    await expect(page.locator('#interactive-area .strip-num')).toHaveCount(0);
    await expect(page.locator('#interactive-area .strips-grid')).toHaveClass(/cols-2/);

    // Word bank A-Z + preview == print parity
    await page.locator('label.toggle-container:has(#word-bank-toggle)').click();
    await expect(page.locator('#word-bank-toggle')).toBeChecked();
    await page.locator('input[name="bank-order"][value="alpha"]').check({ force: true });
    await page.click('.view-tab[data-view="worksheet"]');
    const previewBank = await page.locator('#interactive-area .word-bank-items span').allTextContents();
    expect(previewBank).toEqual(['• apples', '• bread', '• milk']);

    await page.click('#print-all-btn');
    await page.emulateMedia({ media: 'print' });
    const printStrips = await page.locator('#print-wall-content .strip-body').allTextContents();
    const printBank = await page.locator('#print-word-bank-items span').allTextContents();
    expect(printStrips).toEqual(previewStrips);
    expect(printBank).toEqual(previewBank);
    await expect(page.locator('#print-ws-subtitle')).toHaveText('Find the missing food words.');
    await page.emulateMedia({ media: 'screen' });

    // Classroom Timer modal opens, presets switch, closes with Escape
    await page.click('#timer-open-btn');
    await expect(page.locator('#timerModal')).toBeVisible();
    await page.click('[data-timer-set="180"]');
    await expect(page.locator('#timer-display')).toHaveText('03:00');
    await page.keyboard.press('Escape');
    await expect(page.locator('#timerModal')).toBeHidden();

    // Library Set button opens modal
    await page.click('#btn-qc-quick');
    await page.click('#quick-library-btn');
    await expect(page.locator('.kk-sets-drawer-overlay.open, .kk-sets-modal-overlay.open').first()).toBeVisible();

    errors.assertClean(expect);
  });
});
