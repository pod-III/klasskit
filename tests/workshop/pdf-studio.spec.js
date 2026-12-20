const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('PDF Studio (pdf-studio)', () => {
  test('Quick mode defaults, 1366x768 fit, 10-theme picker, Quick -> Custom handoff, and all 7 Custom workspaces', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1366, height: 768 });

    await page.goto('/apps/workshop/pdf-studio/index.html', { waitUntil: 'domcontentloaded' });

    // Defaults to Quick mode with zero horizontal overflow
    await expect(page.locator('#quick-panel')).toBeVisible();
    await expect(page.locator('#custom-panel')).toBeHidden();
    await expect(page.locator('#ps-qc-pill')).toBeVisible();
    await expect(page.locator('#btn-mode-quick')).toHaveClass(/is-active/);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflow).toBeFalsy();

    // Header right/left controls do not overlap the centered Quick/Custom pill at 1366x768
    const headerOverlap = await page.evaluate(() => {
      const pill = document.getElementById('ps-qc-pill').getBoundingClientRect();
      const left = document.querySelector('.ps-header-left').getBoundingClientRect();
      const right = document.querySelector('.ps-header-right').getBoundingClientRect();
      return { leftOverlaps: left.right > pill.left + 1, rightOverlaps: right.left < pill.right - 1 };
    });
    expect(headerOverlap.leftOverlaps).toBeFalsy();
    expect(headerOverlap.rightOverlaps).toBeFalsy();

    // Light / Dark toggle
    await page.click('#themeToggle');
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.click('#themeToggle');
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    // 10-theme picker
    const themeTrigger = page.locator('[data-kk-theme-picker] button').first();
    await expect(themeTrigger).toBeVisible();
    await themeTrigger.click();
    const cobaltOpt = page.locator('[data-theme-id="cobalt-lime"], button:has-text("Cobalt")').first();
    if (await cobaltOpt.count()) {
      await cobaltOpt.click();
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'cobalt-lime');
    }

    // Quick task/action selector populates dynamically (<= 2 core controls)
    await page.selectOption('#quickTaskSelect', 'optimize');
    await expect(page.locator('#quickActionSelect option')).toHaveCount(5);
    await page.selectOption('#quickActionSelect', 'extractText');

    // Quick -> Custom mode switch & localStorage persistence
    await page.click('#btn-mode-custom');
    await expect(page.locator('#custom-panel')).toBeVisible();
    await expect(page.locator('#quick-panel')).toBeHidden();
    const modeSaved = await page.evaluate(() => localStorage.getItem('kk_pdf-studio_mode'));
    expect(modeSaved).toBe('custom');

    // Reload remembers Custom mode
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('#custom-panel')).toBeVisible();
    await expect(page.locator('#quick-panel')).toBeHidden();

    // Verify all 7 Custom workspaces & sub-tabs
    await expect(page.locator('#pane-organize')).toBeVisible();

    await page.click('#tab-annotate');
    await expect(page.locator('#pane-annotate')).toBeVisible();
    await expect(page.locator('#stampPresetGrid button')).toHaveCount(12);

    // Signature Studio modal (Draw / Type / Upload tabs)
    await page.click('#btnOpenSigModal');
    await expect(page.locator('#sigModal')).toBeVisible();
    await page.click('[data-sigtab="type"]');
    await page.fill('#sigTypeText', 'Teacher Name');
    await page.click('[data-sigtab="upload"]');
    await expect(page.locator('#sigRemoveWhiteBg')).toBeChecked();
    await page.click('#sigModal [data-close="sigModal"]');
    await expect(page.locator('#sigModal')).toBeHidden();

    await page.click('#tab-layout');
    await expect(page.locator('#pane-layout')).toBeVisible();
    await expect(page.locator('#layoutPreviewCanvas')).toBeVisible();

    await page.click('#tab-convert');
    await expect(page.locator('#pane-convert')).toBeVisible();
    for (const ct of ['pdf2img', 'md2pdf', 'extract', 'diff', 'img2pdf']) {
      await page.click(`[data-convtab="${ct}"]`);
      await expect(page.locator(`#conv-${ct}`)).toBeVisible();
    }

    await page.click('#tab-optimize');
    await expect(page.locator('#pane-optimize')).toBeVisible();

    await page.click('#tab-elt');
    await expect(page.locator('#pane-elt')).toBeVisible();
    await page.click('#btnEltPreview');
    await expect(page.locator('#eltPreviewContainer .ws-sheet').first()).toBeVisible();
    await page.selectOption('#eltType', 'wordsearch');
    await expect(page.locator('#eltPreviewContainer .ws-search-grid').first()).toBeVisible();

    await page.click('#tab-export');
    await expect(page.locator('#pane-export')).toBeVisible();
    await page.click('.preset-btn[data-preset="student"]');
    await expect(page.locator('#expFilename')).toHaveValue('student-handout-bw.pdf');

    // Switch back to Quick mode and confirm persistence
    await page.click('#btn-mode-quick');
    await expect(page.locator('#quick-panel')).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('kk_pdf-studio_mode'))).toBe('quick');

    errors.assertClean(expect);
  });

  test('hash deep links open Custom mode directly on the target workspace', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1366, height: 768 });

    await page.goto('/apps/workshop/pdf-studio/index.html#elt', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#custom-panel')).toBeVisible();
    await expect(page.locator('#pane-elt')).toBeVisible();

    await page.goto('/apps/workshop/pdf-studio/index.html#layout', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#pane-layout')).toBeVisible();

    errors.assertClean(expect);
  });
});
