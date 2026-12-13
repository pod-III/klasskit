const { test, expect } = require('@playwright/test');
const { TINY_PNG_DATA_URL, setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Crossword Clue Image Support', () => {
  test('live-update clue image after build, image-only clue, all print modes, and student view', async ({ context }) => {
    await setupTestEnv(context);
    const hostPage = await context.newPage();
    const studentPage = await context.newPage();
    await hostPage.emulateMedia({ reducedMotion: 'reduce' });
    await studentPage.emulateMedia({ reducedMotion: 'reduce' });
    const hostErrors = trackErrors(hostPage);
    const studentErrors = trackErrors(studentPage);

    await hostPage.goto('/apps/printables/crossword/index.html', { waitUntil: 'domcontentloaded' });
    await studentPage.goto('/apps/printables/crossword/index.html?player=1', { waitUntil: 'domcontentloaded' });

    // Defaults to Quick mode; verify Quick -> Custom handoff
    await expect(hostPage.locator('#btn-qc-quick')).toHaveClass(/active/);
    await expect(hostPage.locator('#controls')).toBeHidden();
    await hostPage.fill('#ws-quick-input', 'APPLE : Red fruit\nPEAR : Green fruit');
    await hostPage.click('#btn-qc-custom');
    await expect(hostPage.locator('#btn-qc-custom')).toHaveClass(/active/);
    await expect(hostPage.locator('#controls')).toBeVisible();
    await expect(hostPage.locator('#word-input')).toHaveValue('APPLE : Red fruit\nPEAR : Green fruit');

    await hostPage.click('#view-switch [data-view="game"]');

    // Build first with text clues, then attach image AFTER building -> must update immediately
    await hostPage.fill('#word-input', 'APPLE : Red fruit\nPEAR : Green fruit');
    await hostPage.click('#generate-btn');

    await hostPage.click('#toggle-clue-images-btn');
    await expect(hostPage.locator('#clue-images-panel')).toBeVisible();

    await hostPage.click('[data-cw-img-url="APPLE"]');
    await expect(hostPage.locator('#kk-media-url-modal')).toBeVisible();
    await hostPage.fill('#kk-url-modal-input', TINY_PNG_DATA_URL);
    await hostPage.click('#kk-url-modal-confirm');

    await expect(hostPage.locator('[data-cw-img-preview="APPLE"]')).toBeVisible();
    await expect(hostPage.locator('#clue-images-count')).toHaveText('1');

    // Screen clue list should immediately show the image without clicking Build again
    const screenImg = hostPage.locator('img[data-cw-clue-img]');
    await expect(screenImg).toBeVisible();
    await expect(screenImg).toHaveAttribute('src', TINY_PNG_DATA_URL);

    // Student view should also immediately show the image
    const studentImg = studentPage.locator('img[data-cw-clue-img]');
    await expect(studentImg).toBeVisible({ timeout: 10000 });
    await expect(studentImg).toHaveAttribute('src', TINY_PNG_DATA_URL);

    // Now test image-only clue (APPLE without ': clue text') and rebuild
    await hostPage.fill('#word-input', 'APPLE\nPEAR : Green fruit');
    await hostPage.click('#generate-btn');
    await expect(hostPage.locator('img[data-cw-clue-img]')).toHaveAttribute('src', TINY_PNG_DATA_URL);

    // Print media check across 1-page, 2-page, key, and custom print
    await hostPage.emulateMedia({ media: 'print' });
    for (const [mode, asKey] of [['combined', false], ['separate', false], ['combined', true]]) {
      await hostPage.evaluate(([m, k]) => window.setPrintMode(m, k), [mode, asKey]);
      const printImg = hostPage.locator('.cw-print-clue-img');
      await expect(printImg).toBeVisible();
      await expect(printImg).toHaveAttribute('src', TINY_PNG_DATA_URL);
    }
    await hostPage.evaluate(() => window.setPrintMode('custom-clues', false));
    await expect(hostPage.locator('.cw-custom-img')).toBeVisible();
    await expect(hostPage.locator('.cw-custom-img')).toHaveAttribute('src', TINY_PNG_DATA_URL);
    await hostPage.emulateMedia({ media: 'screen' });

    hostErrors.assertClean(expect);
    studentErrors.assertClean(expect);
  });
});
