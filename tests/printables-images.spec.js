import { test, expect } from '@playwright/test';

const TINY_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

async function stubExternalCdns(target) {
  await target.addInitScript(() => {
    localStorage.setItem('kk_mode', 'sandbox');
  });
  await target.route(/^https:\/\/(cdn\.jsdelivr\.net|unpkg\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)\//, (route) => {
    const url = route.request().url();
    if (url.includes('supabase-js')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/javascript',
        body: 'window.supabase = { createClient: () => ({ auth: { getSession: async () => ({ data: { session: null } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } }) };'
      });
    }
    if (url.includes('lucide')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/javascript',
        body: 'window.lucide = { createIcons: () => {} };'
      });
    }
    return route.fulfill({ status: 200, contentType: 'application/javascript', body: '' });
  });
}

test.describe('Printables Clue Image Support', () => {
  test('Crossword: live-update clue image after build, image-only clue, all print modes, and student view', async ({ context }) => {
    const hostPage = await context.newPage();
    const studentPage = await context.newPage();
    const errors = [];
    hostPage.on('pageerror', (err) => errors.push(err.message));
    studentPage.on('pageerror', (err) => errors.push(err.message));
    await stubExternalCdns(context);

    await hostPage.goto('/apps/printables/crossword/index.html', { waitUntil: 'domcontentloaded' });
    await studentPage.goto('/apps/printables/crossword/index.html?player=1', { waitUntil: 'domcontentloaded' });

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
    await hostPage.evaluate(() => { window.print = () => {}; });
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

    expect(errors).toEqual([]);
  });

  test('Word Snake: attach clue image, Picture Clues Only, all 3 print modes, and student view', async ({ context }) => {
    const hostPage = await context.newPage();
    const studentPage = await context.newPage();
    const errors = [];
    hostPage.on('pageerror', (err) => errors.push(err.message));
    studentPage.on('pageerror', (err) => errors.push(err.message));
    await stubExternalCdns(context);

    await hostPage.goto('/apps/printables/word-snake/index.html', { waitUntil: 'domcontentloaded' });
    await studentPage.goto('/apps/printables/word-snake/index.html?player=1', { waitUntil: 'domcontentloaded' });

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

    expect(errors).toEqual([]);
  });

  test('Word Search: preset toggle stability, clue image, bankMode persistence across reload, all print modes, and student view', async ({ context }) => {
    const hostPage = await context.newPage();
    const studentPage = await context.newPage();
    const errors = [];
    hostPage.on('pageerror', (err) => errors.push(err.message));
    studentPage.on('pageerror', (err) => errors.push(err.message));
    await stubExternalCdns(context);

    await hostPage.goto('/apps/printables/word-search/index.html', { waitUntil: 'domcontentloaded' });
    await studentPage.goto('/apps/printables/word-search/index.html?player=1', { waitUntil: 'domcontentloaded' });

    // Load a quick preset first and ensure toggle button remains single-bound
    await hostPage.locator('.preset-btn').first().click();
    await hostPage.click('#toggle-ws-images-btn');
    await expect(hostPage.locator('#ws-images-panel')).toBeVisible();

    await hostPage.click('[data-ws-img-url="RED"]');
    await expect(hostPage.locator('#kk-media-url-modal')).toBeVisible();
    await hostPage.fill('#kk-url-modal-input', TINY_PNG_DATA_URL);
    await hostPage.click('#kk-url-modal-confirm');

    await expect(hostPage.locator('[data-ws-img-preview="RED"]')).toBeVisible();
    await expect(hostPage.locator('#ws-images-count')).toHaveText('1');

    // Switch to Picture Clues Only mode
    await hostPage.selectOption('#ws-bank-mode', 'pictures');

    // Screen word bank image (picture-only)
    const redTag = hostPage.locator('#word-bank li[data-word="RED"]');
    await expect(redTag.locator('img')).toBeVisible();
    await expect(redTag.locator('img')).toHaveAttribute('src', TINY_PNG_DATA_URL);
    await expect(redTag.locator('span')).toHaveCount(0);

    // Print media check across 1-page, 2-page, key, and custom print
    await hostPage.evaluate(() => { window.print = () => {}; });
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
    await expect(hostPage.locator('#ws-bank-mode')).toHaveValue('pictures');

    expect(errors).toEqual([]);
  });
});
