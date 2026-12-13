const { test, expect } = require('@playwright/test');
const { TINY_PNG_DATA_URL, setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Word Snake Clue Image Support', () => {
  test('attach clue image, Picture Clues Only, all 3 print modes, and student view', async ({ context }) => {
    await setupTestEnv(context);
    const hostPage = await context.newPage();
    const studentPage = await context.newPage();
    await hostPage.emulateMedia({ reducedMotion: 'reduce' });
    await studentPage.emulateMedia({ reducedMotion: 'reduce' });
    const hostErrors = trackErrors(hostPage);
    const studentErrors = trackErrors(studentPage);

    await hostPage.goto('/apps/printables/word-snake/index.html', { waitUntil: 'domcontentloaded' });
    await hostPage.click('#btn-qc-custom'); // default is Quick; Custom reveals the sidebar
    await studentPage.goto('/apps/printables/word-snake/index.html?player=1', { waitUntil: 'domcontentloaded' });
    await hostPage.click('#view-switch [data-view="game"]');

    await hostPage.waitForSelector('#toggle-wsn-images-btn');
    await hostPage.click('#toggle-wsn-images-btn');
    await expect(hostPage.locator('#wsn-images-panel')).toBeVisible();

    await hostPage.click('[data-wsn-img-url="APPLE"]');
    await expect(hostPage.locator('#kk-media-url-modal')).toBeVisible();
    await hostPage.fill('#kk-url-modal-input', TINY_PNG_DATA_URL);
    await hostPage.click('#kk-url-modal-confirm');

    await expect(hostPage.locator('[data-wsn-img-preview="APPLE"]')).toBeVisible();
    await expect(hostPage.locator('#wsn-images-count')).toHaveText('1');

    // Switch to Picture Clues Only mode
    await hostPage.click('[data-wsn-tab="sheet"]');
    await hostPage.selectOption('#bank-mode', 'pictures');

    // Screen word bank image (picture-only: no text span inside APPLE button)
    const appleBtn = hostPage.locator('#word-bank button[data-word="APPLE"]');
    await expect(appleBtn.locator('img')).toBeVisible();
    await expect(appleBtn.locator('img')).toHaveAttribute('src', TINY_PNG_DATA_URL);
    await expect(appleBtn.locator('span')).toHaveCount(0);

    // Print media check across 1-page, 2-page, and key print buttons
    await hostPage.evaluate(() => {
      window.__printDoneCount = 0;
      window.print = () => { window.__printDoneCount++; };
    });
    for (let idx = 0; idx < 3; idx++) {
      const btnSel = ['#print-btn', '#print-2page-btn', '#print-key-btn'][idx];
      await hostPage.emulateMedia({ media: 'screen' });
      await hostPage.click(btnSel);
      await hostPage.waitForFunction((n) => window.__printDoneCount === n, idx + 1);
      await hostPage.emulateMedia({ media: 'print' });
      const printImg = hostPage.locator('#print-word-bank .wsn-print-word-img');
      await expect(printImg).toBeVisible();
      await expect(printImg).toHaveAttribute('src', TINY_PNG_DATA_URL);
    }
    await hostPage.emulateMedia({ media: 'screen' });

    // Student view
    const studentImg = studentPage.locator('#word-bank button[data-word="APPLE"] img');
    await expect(studentImg).toBeVisible({ timeout: 10000 });
    await expect(studentImg).toHaveAttribute('src', TINY_PNG_DATA_URL);

    hostErrors.assertClean(expect);
    studentErrors.assertClean(expect);
  });
});
