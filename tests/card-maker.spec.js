const { test, expect } = require('@playwright/test');

const image = {
  name: 'picture.png',
  mimeType: 'image/png',
  buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l1sAAAAASUVORK5CYII=', 'base64'),
};

test.beforeEach(async ({ page }) => {
  test.setTimeout(60000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => localStorage.setItem('kk_mode', 'sandbox'));
  await page.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, (route) =>
    route.fulfill({ status: 200, contentType: 'text/css', body: '' })
  );
  await page.goto('/apps/printables/card-maker/index.html', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.brutalist-card')).toHaveCount(9);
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
  await page.getByRole('button', { name: 'Bulk Text' }).click();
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
