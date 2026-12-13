const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

async function openGame(page, { localText = '', cloud = null, sets = null } = {}) {
  const errors = trackErrors(page);
  const storage = {};
  if (localText) storage.sentenceBuilderSentences_v2 = localText;
  if (sets) storage.kk_sentence_unscrambler_sets = sets;

  await setupTestEnv(page, {
    sandbox: false,
    stubPrint: false,
    reducedMotion: false,
    storage,
  });

  await page.addInitScript(({ cloud }) => {
    window.__cloud = cloud;
    window.__saves = [];
    window.requireAuth = async () => {};
    window.getCloudUser = async () => ({ id: 'test-user' });
    window.isSandbox = () => false;
    window.loadProgress = async () => window.__cloud;
    window.saveProgress = async (key, payload) => window.__saves.push({ key, payload });
  }, { cloud });

  await page.route('**/supabase.js', (route) => route.fulfill({ contentType: 'application/javascript', body: '' }));
  await page.goto('/apps/games/sentence-unscrambler/index.html', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('[data-kk-inline-action="new"]')).toBeAttached();
  return errors;
}

test('saves, starts a new set, reloads and manages sentence sets without changing the playing lesson', async ({ page }) => {
  const errors = await openGame(page, { localText: 'A previous lesson.' });
  await page.locator('#setupBtn').click();
  await expect(page.locator('#sentenceInput')).toHaveValue('A previous lesson.');

  await page.locator('#sentenceInput').fill('First sentence.\nSecond sentence.');
  await page.locator('[data-kk-inline-action="new"]').click();
  const confirm = page.locator('#sentence-unscrambler-confirm-modal');
  await expect(confirm).toBeVisible();
  await confirm.locator('[data-role="confirm-cancel"]').click();
  await expect(page.locator('#sentenceInput')).toHaveValue('First sentence.\nSecond sentence.');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('[data-kk-inline-action="new"]')).toBeAttached();
  await page.locator('#setupBtn').click();
  await expect(page.locator('#sentenceInput')).toHaveValue('First sentence.\nSecond sentence.');

  await page.locator('[data-kk-inline-action="save"]').click();
  const save = page.locator('#sentence-unscrambler-save-modal');
  await save.locator('[data-role="name-input"]').fill('My lesson');
  await save.locator('[data-role="save-confirm"]').click();
  await expect(page.locator('[data-kk-inline-set-id]')).toContainText('My lesson');

  await page.locator('#sentenceInput').fill('Updated sentence.');
  await page.locator('[data-kk-inline-action="new"]').click();
  await expect(page.locator('#sentenceInput')).toHaveValue('');
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('kk_sentence_unscrambler_sets'))[0].rawText)).toBe('Updated sentence.');
  expect(await page.evaluate(() => localStorage.getItem('sentenceBuilderSentences_v2'))).toBe('A previous lesson.');

  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('[data-kk-inline-action="new"]')).toBeAttached();
  await page.locator('#setupBtn').click();
  await expect(page.locator('#sentenceInput')).toHaveValue('');
  await page.locator('[data-kk-inline-set-id]').click();
  await expect(page.locator('#sentenceInput')).toHaveValue('Updated sentence.');
  await page.locator('#setupModal button:has-text("Save & Play")').click();
  await expect(page.locator('#gameArea')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('sentenceBuilderSentences_v2'))).toBe('Updated sentence.');
  await page.locator('#setupBtn').click();
  await page.locator('[data-kk-inline-action="rename"]').click();
  await save.locator('[data-role="name-input"]').fill('Renamed lesson');
  await save.locator('[data-role="save-confirm"]').click();
  await expect(page.locator('[data-kk-inline-set-id]')).toContainText('Renamed lesson');
  await page.locator('[data-kk-inline-action="delete"]').click();
  await confirm.locator('[data-role="confirm-ok"]').click();
  await expect(page.locator('[data-kk-inline-set-id]')).toHaveCount(0);

  errors.assertClean(expect);
});

test('restores legacy cloud lesson and preserves old progress fields in library saves', async ({ page }) => {
  const errors = await openGame(page, { cloud: { rawText: 'One sentence.\nAnother sentence.', currentIndex: 1 } });
  await expect.poll(() => page.evaluate(() => localStorage.getItem('sentenceBuilderSentences_v2'))).toBe('One sentence.\nAnother sentence.');
  await page.locator('#setupBtn').click();
  await expect(page.locator('#sentenceInput')).toHaveValue('One sentence.\nAnother sentence.');
  await page.locator('[data-kk-inline-action="save"]').click();
  await page.locator('#sentence-unscrambler-save-modal [data-role="name-input"]').fill('Cloud lesson');
  await page.locator('#sentence-unscrambler-save-modal [data-role="save-confirm"]').click();
  await expect.poll(() => page.evaluate(() => window.__saves.length)).toBeGreaterThan(0);
  const saved = await page.evaluate(() => window.__saves.at(-1));
  expect(saved.key).toBe('sentence_unscrambler');
  expect(saved.payload.rawText).toBe('One sentence.\nAnother sentence.');
  expect(saved.payload.currentIndex).toBe(1);
  expect(saved.payload.workspace.rawText).toBe('One sentence.\nAnother sentence.');
  expect(saved.payload.sets[0].title).toBe('Cloud lesson');

  errors.assertClean(expect);
});

test('keeps a legacy local lesson ahead of a different legacy cloud lesson', async ({ page }) => {
  const errors = await openGame(page, { localText: 'Local lesson.', cloud: { rawText: 'Cloud lesson.', currentIndex: 0 } });
  await page.locator('#setupBtn').click();
  await expect(page.locator('#sentenceInput')).toHaveValue('Local lesson.');
  expect(await page.evaluate(() => localStorage.getItem('sentenceBuilderSentences_v2'))).toBe('Local lesson.');

  errors.assertClean(expect);
});

test('keeps a long saved-set list scrollable on desktop and mobile', async ({ page }) => {
  const sets = Array.from({ length: 25 }, (_, i) => ({
    id: String(i), title: `Lesson ${i}`, rawText: `Sentence ${i}.`, updated: Date.now() - i,
  }));
  const errors = await openGame(page, { sets });
  await page.locator('#setupBtn').click();
  const list = page.locator('[data-kk-inline-list]');
  for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    await expect.poll(() => list.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
    await list.evaluate((el) => { el.scrollTop = el.scrollHeight; });
    expect(await list.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  }

  errors.assertClean(expect);
});
