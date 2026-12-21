const { test, expect } = require('@playwright/test');
const { TINY_PNG_BUFFER, setupTestEnv, trackErrors } = require('../helpers/test-env');

const image = {
  name: 'picture.png',
  mimeType: 'image/png',
  buffer: TINY_PNG_BUFFER,
};

let errors;

test.beforeEach(async ({ page }) => {
  test.setTimeout(60000);
  errors = trackErrors(page);
  await setupTestEnv(page);
  await page.goto('/apps/printables/card-maker/index.html', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.brutalist-card')).toHaveCount(9);
  await page.locator('#qc-btn-custom').click();
});

test.afterEach(() => {
  errors.assertClean(expect, { console: false, local404: true });
});

test('smaller grids preserve card order, labels, images, and page boundaries after reload', async ({ page }) => {
  const cards = page.locator('.brutalist-card');
  await cards.nth(0).locator('.text-container [contenteditable]').fill('First');
  await cards.nth(8).locator('.text-container [contenteditable]').fill('Ninth');
  await cards.nth(8).locator('.card-label-input').fill('Last');
  await cards.nth(8).locator('input[type=file]').setInputFiles(image);
  await expect(cards.nth(8).locator('img')).toHaveAttribute('src', /^data:/);
  await page.locator('#gridSelect').selectOption('2,2');
  await expect(page.locator('.page-wrapper')).toHaveCount(3);
  const lastCard = page.locator('.page-wrapper').nth(2).locator('.brutalist-card').first();
  await expect(lastCard.locator('.text-container [contenteditable]')).toHaveText('Ninth');
  await expect(lastCard.locator('.card-label-input')).toHaveText('Last');
  await expect(lastCard.locator('img')).toHaveAttribute('src', /^data:/);
  await expect.poll(() => page.evaluate(async () => {
    await pendingStateWrite;
    return (await dbGet('cardMakerState')).pages.length;
  })).toBe(3);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('.page-wrapper')).toHaveCount(3);
  await expect(page.locator('.page-wrapper').nth(2).locator('.text-container [contenteditable]').first()).toHaveText('Ninth');
  await expect(page.locator('.page-wrapper').nth(2).locator('img').first()).toHaveAttribute('src', /^data:/);
  await page.locator('#gridSelect').selectOption('3,3');
  await expect(page.locator('.page-wrapper').nth(2).locator('.text-container [contenteditable]').first()).toHaveText('Ninth');
});

test('preset and bulk replacement require confirmation', async ({ page }) => {
  const firstText = page.locator('.brutalist-card .text-container [contenteditable]').first();
  await firstText.fill('Keep me');
  await page.locator('[data-presets-toggle]').click();
  await page.locator('[data-preset-id="cm_a1_feelings"]').click();
  const confirm = page.locator('.kk-sets-confirm-overlay');
  await expect(confirm).toBeVisible();
  await confirm.locator('[data-role="confirm-cancel"]').click();
  await expect(firstText).toHaveText('Keep me');
  await page.getByRole('button', { name: 'Paste Text' }).click();
  const modal = page.locator('#cm-bulk-import-overlay');
  await modal.locator('textarea').fill('Replacement');
  await modal.locator('[data-import-opt="replaceAll"]').check();
  await modal.locator('[data-role="confirm"]').click();
  await expect(confirm).toBeVisible();
  await confirm.locator('[data-role="confirm-cancel"]').click();
  await expect(modal).toBeVisible();
  await expect(firstText).toHaveText('Keep me');
  await modal.locator('[data-role="confirm"]').click();
  await confirm.locator('[data-role="confirm-ok"]').click();
  await expect(modal).toBeHidden();
  await expect(firstText).toHaveText('Replacement');
});

test('removing a shared picture keeps it available in saved sets', async ({ page }) => {
  await page.locator('#file-0-0').setInputFiles(image);
  await expect(page.locator('#img-0-0')).toHaveAttribute('src', /^data:/);
  await page.locator('#sets-library-slot').getByRole('button', { name: 'Save', exact: true }).click();
  const save = page.getByRole('dialog', { name: 'Save New Card set' });
  await save.locator('input[type="text"]').fill('Shared picture');
  await save.getByRole('button', { name: 'Save Card set' }).click();
  await expect(save).toBeHidden();
  await page.locator('.page-wrapper').first().getByRole('button', { name: 'DUPLICATE' }).click();
  await page.locator('#del-0-0').click();
  await expect(page.locator('#img-1-0')).toHaveAttribute('src', /^data:/);
  await page.locator('#image-tray-list button').first().click({ force: true });
  const confirm = page.locator('.kk-sets-confirm-overlay');
  await expect(confirm).toBeVisible();
  await confirm.locator('[data-role="confirm-ok"]').click();
  await expect(page.locator('#img-1-0')).toBeHidden();
  await page.locator('#sets-library-slot').getByRole('button', { name: /My Library/ }).click();
  await page.locator('[data-set-id]').filter({ hasText: 'Shared picture' }).click();
  await expect(page.locator('#img-0-0')).toHaveAttribute('src', /^data:/);
});

test('reports image storage and workspace write failures', async ({ page }) => {
  await page.evaluate(() => { window.dbPutImage = async () => false; });
  await page.locator('#bulkImageInput').setInputFiles(image);
  await expect(page.locator('#toast-container')).toContainText('1 image could not be imported. 0 imported.');
  await expect(page.locator('#image-tray-count')).toHaveText('0');
  await page.evaluate(() => { window.initDB = async () => { throw new Error('test storage failure'); }; });
  await page.locator('.brutalist-card .text-container [contenteditable]').first().fill('Unsaved');
  await page.locator('#gridSelect').selectOption('2,2');
  await expect(page.locator('#toast-container')).toContainText('Could not save this workspace locally');
});

test('font, card style, line, and label controls apply and persist', async ({ page }) => {
  const firstCard = page.locator('.brutalist-card').first();
  const firstText = firstCard.locator('.text-container [contenteditable]');
  const firstTextBox = firstCard.locator('.text-container');

  // Font controls in left sidebar: family, case, bold/italic
  await page.locator('#fontFamilySelect').selectOption('patrick');
  await page.locator('#case-lowercase').click();
  await page.locator('#btnFontBold').click(); // toggle off -> 400
  await page.locator('#btnFontItalic').click(); // toggle on -> italic

  await expect(firstText).toHaveCSS('text-transform', 'lowercase');
  await expect(firstText).toHaveCSS('font-weight', '400');
  await expect(firstText).toHaveCSS('font-style', 'italic');
  await expect(firstText).toHaveCSS('font-family', /Patrick Hand/);

  // Switch right panel to Style & Lines tab
  await page.locator('#rtab-btn-style').click();
  await expect(page.locator('#rtab-style')).toBeVisible();

  // Curated Card Style Set preset
  await page.locator('#preset-brutalist').click();
  await expect(firstCard).toHaveClass(/card-style-brutalist/);
  await expect(firstCard).toHaveCSS('border-radius', '12px');

  await page.locator('#preset-ticket').click();
  await expect(firstCard).toHaveClass(/card-style-dashed/);
  await expect(firstCard).toHaveCSS('background-color', 'rgb(254, 252, 232)');

  // Line controls: crop marks, divider, writing lines, line spacing, text position
  await page.locator('#guide-crops').click();
  await expect(page.locator('.crop-mark')).toHaveCount(4); // (3-1)*(3-1)
  await expect(page.locator('.guide-line')).toHaveCount(0);

  await page.locator('#divider-dashed').click();
  await page.locator('#wlines-ruled').click();
  await page.getByRole('button', { name: 'Relaxed' }).click();
  await page.locator('#pos-top').click();
  await expect(firstTextBox).toHaveClass(/wlines-ruled/);
  await expect(firstCard).toHaveCSS('flex-direction', 'column-reverse');

  // Auto-number labels
  await page.getByRole('button', { name: '1,2,3 Auto' }).click();
  await expect(page.locator('.card-label-input').nth(0)).toHaveText('1');
  await expect(page.locator('.card-label-input').nth(8)).toHaveText('9');

  // Wait for IDB write and verify persistence after reload
  await expect.poll(() => page.evaluate(async () => {
    await pendingStateWrite;
    const saved = await dbGet('cardMakerState');
    return saved && saved.fontCase === 'lowercase' && saved.cardPreset === 'ticket' && saved.guideStyle === 'crops';
  })).toBe(true);

  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('.brutalist-card').first()).toHaveClass(/card-style-dashed/);
  await expect(page.locator('.brutalist-card .text-container [contenteditable]').first()).toHaveCSS('text-transform', 'lowercase');
  await expect(page.locator('.crop-mark')).toHaveCount(4);
  await expect(page.locator('.card-label-input').nth(0)).toHaveText('1');
});

test('quick mode supports orientation, example deck, library trigger, and hands off to custom', async ({ page }) => {
  await page.locator('#qc-btn-quick').click();
  await expect(page.locator('body')).toHaveAttribute('data-mode', 'quick');
  await expect(page.locator('#ws-quick-panel')).toBeVisible();

  // Portrait / Landscape toggle in Quick mode
  await page.locator('#qBtnLandscape').click();
  await expect(page.locator('.a4-page').first()).toHaveClass(/a4-landscape/);

  // Example set trigger loads cards into preview and Quick textarea
  await page.locator('#btnQuickExample').click();
  await expect(page.locator('#quickCardCount')).toHaveText(/9 Cards/);
  await expect(page.locator('.brutalist-card .text-container [contenteditable]').first()).toHaveText('Happy');

  // Grid size toggle in Quick mode
  await page.locator('#qgrid-2x2').click();
  await expect(page.locator('.page-wrapper')).toHaveCount(3);

  // Library set trigger opens sets drawer
  await page.locator('#btnQuickLibrary').click();
  await expect(page.locator('.kk-sets-drawer-overlay.open')).toBeVisible();
  await page.keyboard.press('Escape');

  // Switch Quick -> Custom preserves cards, orientation, and grid
  await page.locator('#qc-btn-custom').click();
  await expect(page.locator('body')).toHaveAttribute('data-mode', 'custom');
  await expect(page.locator('.a4-page').first()).toHaveClass(/a4-landscape/);
  await expect(page.locator('#gridSelect')).toHaveValue('2,2');
  await expect(page.locator('.brutalist-card .text-container [contenteditable]').first()).toHaveText('Happy');
});

test('print media hides quick and custom sidebars and keeps exact A4 page count', async ({ page }) => {
  await page.locator('#qc-btn-quick').click();
  await expect(page.locator('#ws-quick-panel')).toBeVisible();
  await page.locator('#btnQuickExample').click();
  await expect(page.locator('#quickCardCount')).toHaveText(/9 Cards/);

  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('#ws-quick-panel')).toBeHidden();
  await expect(page.locator('.sidebar')).toBeHidden();
  await expect(page.locator('#right-panel')).toBeHidden();
  await expect(page.locator('#ws-qc-pill')).toBeHidden();
  await expect(page.locator('#zoom-bar')).toBeHidden();
  await expect(page.locator('.preview-area')).toHaveCSS('padding', '0px');
  await expect(page.locator('.a4-page').first()).toBeVisible();
  await expect(page.locator('.page-wrapper')).toHaveCount(1);

  await page.emulateMedia({ media: 'screen' });
  await page.locator('#qc-btn-custom').click();
  await page.locator('#btnLandscape').click();
  await page.locator('#gridSelect').selectOption('2,2');
  await expect(page.locator('.page-wrapper')).toHaveCount(3);

  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.sidebar')).toBeHidden();
  await expect(page.locator('#right-panel')).toBeHidden();
  await expect(page.locator('.a4-page').first()).toHaveClass(/a4-landscape/);
  await expect(page.locator('.page-wrapper')).toHaveCount(3);
  await page.emulateMedia({ media: 'screen' });
});
