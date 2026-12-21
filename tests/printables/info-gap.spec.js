const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test('Info Gap Maker supports Quick/Custom mode, empty title defaults, live font scaling, anti-cheat blanks, and 1366x768 fit', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  const errors = trackErrors(page);
  await setupTestEnv(page, { clearStorage: true });

  await page.goto('/apps/printables/info-gap/index.html', { waitUntil: 'domcontentloaded' });

  // Defaults to Quick mode with essentials visible
  await expect(page.locator('#ws-quick-panel')).toBeVisible();
  await expect(page.locator('#ws-quick-library-btn')).toBeVisible();
  await expect(page.locator('#ws-quick-example-btn')).toBeVisible();
  await expect(page.locator('[data-quick-orient="portrait"]')).toBeVisible();
  await expect(page.locator('[data-quick-orient="landscape"]')).toBeVisible();
  await expect(page.locator('[data-quick-size="large"]')).toBeVisible();

  // Zero horizontal overflow at 1366x768
  const fit = await page.evaluate(() => ({
    scrollW: document.documentElement.scrollWidth,
    innerW: window.innerWidth,
  }));
  expect(fit.scrollW).toBeLessThanOrEqual(fit.innerW + 2);

  // Switch Quick orientation and text size, verify reflected in print & live preview
  await page.locator('[data-quick-orient="landscape"]').click();
  await expect(page.locator('html')).toHaveAttribute('data-orient', 'landscape');
  await page.locator('[data-quick-size="large"]').click();
  await expect(page.locator('#quick-size-val')).toHaveText('20pt');
  await expect(page.locator('#dock-size-val')).toHaveText('20pt');

  // Switch to Student A preview and verify font size applies live & no hidden answer text exists in blanks
  await page.locator('.view-tab[data-view="studentA"]').click();
  const previewCheck = await page.evaluate(() => {
    const ws = document.querySelector('.screen-ws-text');
    const blank = document.querySelector('.screen-ws-text .blank');
    return {
      wsSize: ws ? getComputedStyle(ws).fontSize : '',
      blankText: blank ? blank.textContent.trim() : '',
    };
  });
  expect(parseFloat(previewCheck.wsSize)).toBeGreaterThan(24); // 20pt ~= 26.67px
  expect(previewCheck.blankText).toBe(''); // anti-cheat: no hidden word inside DOM blank

  // Switch to Custom mode: title and instructions default to empty ("")
  await page.locator('#btn-qc-custom').click();
  await expect(page.locator('#activity-title')).toHaveValue('');
  await expect(page.locator('#activity-instructions')).toHaveValue('');

  // Print with empty title/instructions hides those nodes cleanly (no empty gap/placeholder)
  await page.locator('#print-a-btn').click();
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.page-studenta .print-title-text')).toBeHidden();
  await expect(page.locator('.page-studenta .print-instr-text')).toBeHidden();
  await page.emulateMedia({ media: 'screen' });

  // Fill title/instructions, then click New Set -> resets both cleanly
  await page.locator('#activity-title').fill('Old Title');
  await page.locator('#activity-instructions').fill('Old Instructions');
  await page.locator('#new-set-btn').click();
  await page.locator('.kk-sets-confirm-overlay.open [data-role="confirm-ok"]').click();
  await expect(page.locator('#activity-title')).toHaveValue('');
  await expect(page.locator('#activity-instructions')).toHaveValue('');

  // Bulk import without title/instructions leaves them empty instead of keeping stale text
  await page.locator('#activity-title').fill('Stale Title');
  await page.locator('#activity-instructions').fill('Stale Instructions');
  await page.locator('#open-import-btn').click();
  await page.locator('#ig-import-overlay textarea').fill('Maya reads a [A:green] book on [B:Monday].');
  await page.locator('#ig-import-overlay button[data-role="confirm"]').click();
  await expect(page.locator('#activity-title')).toHaveValue('');
  await expect(page.locator('#activity-instructions')).toHaveValue('');

  // Verify dark mode toggle works
  await page.locator('#theme-btn').click();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.locator('#theme-btn').click();
  await expect(page.locator('html')).not.toHaveClass(/dark/);

  // Verify Quick mode Build & Split CTA fits cleanly inside 1366x768 viewport
  await page.locator('#btn-qc-quick').click();
  const ctaBox = await page.locator('#ws-quick-build-btn').boundingBox();
  expect(ctaBox).not.toBeNull();
  expect(ctaBox.y + ctaBox.height).toBeLessThanOrEqual(768);

  // Verify Quick -> Custom handoff preserves typed passage text
  await page.locator('#ws-quick-input').fill('Sam visits the sunny park with two friends.');
  await page.locator('#ws-quick-build-btn').click();
  await page.locator('#btn-qc-custom').click();
  await expect(page.locator('#source-text')).toHaveValue('Sam visits the sunny park with two friends.');

  errors.assertClean(expect);
});
