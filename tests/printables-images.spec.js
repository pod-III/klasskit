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
  test('Crossword: attach clue image, build puzzle, and render in screen, print, and student view', async ({ context }) => {
    const hostPage = await context.newPage();
    const studentPage = await context.newPage();
    const errors = [];
    hostPage.on('pageerror', (err) => errors.push(err.message));
    studentPage.on('pageerror', (err) => errors.push(err.message));
    await stubExternalCdns(context);

    await hostPage.goto('/apps/printables/crossword/index.html', { waitUntil: 'domcontentloaded' });
    await studentPage.goto('/apps/printables/crossword/index.html?player=1', { waitUntil: 'domcontentloaded' });

    await hostPage.fill('#word-input', 'APPLE\nPEAR : Green fruit');
    await hostPage.click('#toggle-clue-images-btn');
    await expect(hostPage.locator('#clue-images-panel')).toBeVisible();

    await hostPage.click('[data-cw-img-url="APPLE"]');
    await expect(hostPage.locator('#kk-media-url-modal')).toBeVisible();
    await hostPage.fill('#kk-url-modal-input', TINY_PNG_DATA_URL);
    await hostPage.click('#kk-url-modal-confirm');

    await expect(hostPage.locator('[data-cw-img-preview="APPLE"]')).toBeVisible();
    await expect(hostPage.locator('#clue-images-count')).toHaveText('1');

    await hostPage.click('#generate-btn');

    // Screen clue list (image-only clue for APPLE)
    const screenImg = hostPage.locator('img[data-cw-clue-img]');
    await expect(screenImg).toBeVisible();
    await expect(screenImg).toHaveAttribute('src', TINY_PNG_DATA_URL);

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

    // Student view
    const studentImg = studentPage.locator('img[data-cw-clue-img]');
    await expect(studentImg).toBeVisible({ timeout: 10000 });
    await expect(studentImg).toHaveAttribute('src', TINY_PNG_DATA_URL);

    expect(errors).toEqual([]);
  });

  test('Word Snake: attach clue image and render in word bank, print bank, and student view', async ({ context }) => {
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

    // Screen word bank image
    const bankImg = hostPage.locator('#word-bank button[data-word="APPLE"] img');
    await expect(bankImg).toBeVisible();
    await expect(bankImg).toHaveAttribute('src', TINY_PNG_DATA_URL);

    // Print media check: print bank image must be visible and loaded when printing
    await hostPage.emulateMedia({ media: 'print' });
    const printImg = hostPage.locator('#print-word-bank .wsn-print-word-img');
    await expect(printImg).toBeVisible();
    await expect(printImg).toHaveAttribute('src', TINY_PNG_DATA_URL);
    await hostPage.emulateMedia({ media: 'screen' });

    // Student view
    const studentImg = studentPage.locator('#word-bank button[data-word="APPLE"] img');
    await expect(studentImg).toBeVisible({ timeout: 10000 });
    await expect(studentImg).toHaveAttribute('src', TINY_PNG_DATA_URL);

    expect(errors).toEqual([]);
  });

  test('Word Search: attach clue image and render in word bank, print bank, and student view', async ({ context }) => {
    const hostPage = await context.newPage();
    const studentPage = await context.newPage();
    const errors = [];
    hostPage.on('pageerror', (err) => errors.push(err.message));
    studentPage.on('pageerror', (err) => errors.push(err.message));
    await stubExternalCdns(context);

    await hostPage.goto('/apps/printables/word-search/index.html', { waitUntil: 'domcontentloaded' });
    await studentPage.goto('/apps/printables/word-search/index.html?player=1', { waitUntil: 'domcontentloaded' });

    await hostPage.fill('#word-input', 'APPLE, BANANA, CHERRY');
    await hostPage.click('#generate-btn');

    await hostPage.click('#toggle-ws-images-btn');
    await expect(hostPage.locator('#ws-images-panel')).toBeVisible();

    await hostPage.click('[data-ws-img-url="APPLE"]');
    await expect(hostPage.locator('#kk-media-url-modal')).toBeVisible();
    await hostPage.fill('#kk-url-modal-input', TINY_PNG_DATA_URL);
    await hostPage.click('#kk-url-modal-confirm');

    await expect(hostPage.locator('[data-ws-img-preview="APPLE"]')).toBeVisible();
    await expect(hostPage.locator('#ws-images-count')).toHaveText('1');

    // Switch to Picture Clues Only mode
    await hostPage.selectOption('#ws-bank-mode', 'pictures');

    // Screen word bank image
    const bankImg = hostPage.locator('#word-bank li[data-word="APPLE"] img');
    await expect(bankImg).toBeVisible();
    await expect(bankImg).toHaveAttribute('src', TINY_PNG_DATA_URL);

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
    const studentImg = studentPage.locator('#word-bank li[data-word="APPLE"] img');
    await expect(studentImg).toBeVisible({ timeout: 10000 });
    await expect(studentImg).toHaveAttribute('src', TINY_PNG_DATA_URL);

    expect(errors).toEqual([]);
  });
});
