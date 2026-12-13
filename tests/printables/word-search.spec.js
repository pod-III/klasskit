const { test, expect } = require('@playwright/test');
const { TINY_PNG_DATA_URL, setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Word Search Clue Image Support', () => {
  test('preset toggle stability, clue image, bankMode persistence across reload, all print modes, and student view', async ({ context }) => {
    await setupTestEnv(context);
    const hostPage = await context.newPage();
    const studentPage = await context.newPage();
    await hostPage.emulateMedia({ reducedMotion: 'reduce' });
    await studentPage.emulateMedia({ reducedMotion: 'reduce' });
    const hostErrors = trackErrors(hostPage);
    const studentErrors = trackErrors(studentPage);

    await hostPage.goto('/apps/printables/word-search/index.html', { waitUntil: 'domcontentloaded' });
    await studentPage.goto('/apps/printables/word-search/index.html?player=1', { waitUntil: 'domcontentloaded' });

    // Defaults to Quick mode; verify Quick -> Custom handoff & Worksheet dock
    await expect(hostPage.locator('#btn-qc-quick')).toHaveClass(/active/);
    await expect(hostPage.locator('#controls')).toBeHidden();
    await hostPage.fill('#ws-quick-input', 'MANGO, PAPAYA');
    await hostPage.click('#btn-qc-custom');
    await expect(hostPage.locator('#btn-qc-custom')).toHaveClass(/active/);
    await expect(hostPage.locator('#controls')).toBeVisible();
    await expect(hostPage.locator('#word-input')).toHaveValue('MANGO, PAPAYA');

    await hostPage.click('#view-switch [data-view="game"]');

    // Load a quick preset first and ensure toggle button remains single-bound
    await hostPage.locator('.preset-btn').first().click();
    if (await hostPage.locator('#kk-qc-confirm-modal').isVisible()) {
      await hostPage.click('#kk-qc-confirm-modal [data-kk-cm="yes"]');
    }
    await hostPage.click('#toggle-ws-images-btn');
    await expect(hostPage.locator('#ws-images-panel')).toBeVisible();

    await hostPage.click('[data-ws-img-url="RED"]');
    await expect(hostPage.locator('#kk-media-url-modal')).toBeVisible();
    await hostPage.fill('#kk-url-modal-input', TINY_PNG_DATA_URL);
    await hostPage.click('#kk-url-modal-confirm');

    await expect(hostPage.locator('[data-ws-img-preview="RED"]')).toBeVisible();
    await expect(hostPage.locator('#ws-images-count')).toHaveText('1');

    // Switch to Picture Clues Only mode
    await hostPage.click('[data-ws-tab="sheet"]');
    await hostPage.selectOption('#ws-bank-mode', 'pictures');

    // Screen word bank image (picture-only)
    const redTag = hostPage.locator('#word-bank li[data-word="RED"]');
    await expect(redTag.locator('img')).toBeVisible();
    await expect(redTag.locator('img')).toHaveAttribute('src', TINY_PNG_DATA_URL);
    await expect(redTag.locator('span')).toHaveCount(0);

    // Print media check across 1-page, 2-page, key, and custom print
    await hostPage.emulateMedia({ media: 'print' });
    for (const [mode, asKey] of [['combined', false], ['separate', false], ['combined', true]]) {
      await hostPage.evaluate(([m, k]) => window.setPrintMode(m, k), [mode, asKey]);
      const printImg = hostPage.locator('#print-word-bank .ws-print-word-img');
      await expect(printImg).toBeVisible();
      await expect(printImg).toHaveAttribute('src', TINY_PNG_DATA_URL);
    }
    await hostPage.evaluate(() => window.setPrintMode('custom-words', false));
    await expect(hostPage.locator('.ws-custom-img')).toBeVisible();
    await expect(hostPage.locator('.ws-custom-img')).toHaveAttribute('src', TINY_PNG_DATA_URL);
    await hostPage.emulateMedia({ media: 'screen' });

    // Student view
    const studentImg = studentPage.locator('#word-bank li[data-word="RED"] img');
    await expect(studentImg).toBeVisible({ timeout: 10000 });
    await expect(studentImg).toHaveAttribute('src', TINY_PNG_DATA_URL);

    // Reload and verify 'pictures' bankMode persists cleanly
    await hostPage.reload({ waitUntil: 'domcontentloaded' });
    await hostPage.click('[data-ws-tab="sheet"]');
    await expect(hostPage.locator('#ws-bank-mode')).toHaveValue('pictures');

    hostErrors.assertClean(expect);
    studentErrors.assertClean(expect);
  });
});
