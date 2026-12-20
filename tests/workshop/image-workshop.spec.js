const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Image Workshop (image-workshop)', () => {
  test('Quick mode defaults, 1366x768 fit, 10-theme picker, Quick actions, and Quick -> Custom handoff', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1366, height: 768 });

    await page.goto('/apps/workshop/image-workshop/index.html', { waitUntil: 'domcontentloaded' });

    // Defaults to Quick mode with auto-seeded 4 classroom samples and zero horizontal overflow
    await expect(page.locator('#quick-panel')).toBeVisible();
    await expect(page.locator('#custom-panel')).toBeHidden();
    await expect(page.locator('#iw-qc-pill')).toBeVisible();
    await expect(page.locator('#queueCountBadge')).toHaveText('4 Images');

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflow).toBeFalsy();

    // Ensure header right controls do not overlap the centered Quick/Custom pill at 1366x768
    const headerOverlap = await page.evaluate(() => {
      const pill = document.getElementById('iw-qc-pill').getBoundingClientRect();
      const left = document.querySelector('.iw-header-left').getBoundingClientRect();
      const right = document.querySelector('.iw-header-right').getBoundingClientRect();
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

    // Quick optimize action (Icon 256) updates active dimensions & hands off cleanly to Custom
    await page.selectOption('#quickTaskSelect', 'optimize');
    await page.selectOption('#quickActionSelect', 'icon256');
    await page.click('#quickRunBtn');
    await expect(page.locator('#quickStatDim')).toHaveText('256×256');
    await expect(page.locator('#quickResultBadge')).toContainText('Icon 256');

    // Before/After toggle in Quick mode
    await page.click('#quickBeforeBtn');
    await expect(page.locator('#quickBeforeBtn')).toHaveClass(/iw-btn-active/);
    await page.click('#quickBeforeBtn');

    // Quick -> Custom handoff preserves resized active image & mode pref
    await page.click('#btn-mode-custom');
    await expect(page.locator('#custom-panel')).toBeVisible();
    await expect(page.locator('#quick-panel')).toBeHidden();
    const modeSaved = await page.evaluate(() => localStorage.getItem('kk_image-workshop_mode'));
    expect(modeSaved).toBe('custom');
    await expect(page.locator('#rszW')).toHaveValue('256');
    await expect(page.locator('#rszH')).toHaveValue('256');

    // Switch through all 7 Custom workspaces & sub-tabs
    // 1. Studio + crop handles
    await page.click('#btnToggleCrop');
    await expect(page.locator('#cropOverlay')).toHaveClass(/active/);
    await expect(page.locator('#cropBox .crop-handle')).toHaveCount(4);
    await page.click('#btnToggleCrop');

    // 2. Draw: add stamp & flatten
    await page.click('#tab-draw');
    await expect(page.locator('#pane-draw')).toBeVisible();
    await page.locator('#drawStampGrid button').first().click();
    await expect(page.locator('#drLayerCount')).toHaveText('1');
    await page.click('#btnFlattenDraw');
    await expect(page.locator('#drLayerCount')).toHaveText('0');

    // 3. Cutout + palette
    await page.click('#tab-cutout');
    await expect(page.locator('#pane-cutout')).toBeVisible();
    await page.click('#btnPreviewCutout');
    await page.click('#btnExtractPal');
    await expect(page.locator('#palSwatches button').first()).toBeVisible();

    // 4. Batch (14 filter presets) + PDF -> Images sub-tab
    await page.click('#tab-batch');
    await expect(page.locator('#pane-batch')).toBeVisible();
    await expect(page.locator('#batFilter option')).toHaveCount(14);
    await page.click('[data-batsub="pdf"]');
    await expect(page.locator('#batSub-pdf')).toBeVisible();

    // 5. Collage, Flashcard & Slicer
    await page.click('#tab-collage');
    await expect(page.locator('#pane-collage')).toBeVisible();
    for (const ct of ['flashcard', 'slicer', 'collage']) {
      await page.click(`[data-coltab="${ct}"]`);
      await expect(page.locator(`#colCtrl-${ct}`)).toBeVisible();
    }

    // 6. GIF Animator: encode GIF89a download & verify header + non-empty bytes
    await page.click('#tab-gif');
    await expect(page.locator('#pane-gif')).toBeVisible();
    await page.selectOption('#gifSize', '240');
    const [gifDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.click('#btnGifBuild'),
    ]);
    const gifPath = await gifDownload.path();
    const fs = require('fs');
    const gifBuf = fs.readFileSync(gifPath);
    expect(gifBuf.subarray(0, 6).toString('ascii')).toBe('GIF89a');
    expect(gifBuf.byteLength).toBeGreaterThan(200);

    // 7. Meme, Mockup & Inspector (verify Base64 clears when switching active image)
    await page.click('#tab-mockup');
    await expect(page.locator('#pane-mockup')).toBeVisible();
    await page.click('[data-mkptab="device"]');
    await expect(page.locator('#mkpCtrl-device')).toBeVisible();
    await page.click('[data-mkptab="info"]');
    await expect(page.locator('#mkpCtrl-info')).toBeVisible();
    await page.click('#btnGenBase64');
    await expect(page.locator('#b64Out')).toHaveValue(/^data:image\/png;base64,/);

    await page.locator('#trayList .iw-tray-item').nth(1).click();
    await expect(page.locator('#b64Out')).toHaveValue('');

    errors.assertClean(expect);
  });

  test('legacy pages/*.html redirects open directly in Custom mode on matching workspaces', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1366, height: 768 });

    await page.goto('/apps/workshop/image-workshop/pages/editor.html', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#pane-studio')).toBeVisible();

    await page.goto('/apps/workshop/image-workshop/pages/remove-bg.html', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#pane-cutout')).toBeVisible();

    await page.goto('/apps/workshop/image-workshop/pages/splitter.html', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#pane-collage')).toBeVisible();
    await expect(page.locator('#colCtrl-slicer')).toBeVisible();

    await page.goto('/apps/workshop/image-workshop/pages/converter.html', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#pane-batch')).toBeVisible();
    await expect(page.locator('#batSub-pdf')).toBeVisible();

    errors.assertClean(expect);
  });

  test('connects directly to MediaManager and persists empty cleared queue across reload', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/workshop/image-workshop/index.html', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#queueCountBadge')).toHaveText('4 Images');

    // Save from tray and from Custom Studio
    await page.click('#saveQueueLibraryBtn');
    await page.click('#btn-mode-custom');
    await page.click('#saveEditorLibraryBtn');

    // Open Media Library and verify saved image card appears
    await page.click('#mediaLibraryBtn');
    const modal = page.locator('#media-manager-modal');
    await expect(modal).toBeVisible();
    await expect(modal.locator('.media-card').first()).toBeVisible();
    await modal.locator('[data-action="closeMediaManager"]').first().click();
    await expect(modal).toBeHidden();

    // Clear tray via confirm modal
    await page.click('#clearQueueBtn');
    const confirmBtn = page.locator('button:has-text("Clear All")');
    await expect(confirmBtn).toBeVisible();
    await confirmBtn.click();
    await expect(page.locator('#queueCountBadge')).toHaveText('0 Images');

    // Reload stays empty (does not re-seed sample images)
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('#queueCountBadge')).toHaveText('0 Images');

    // Import one image back from Picture Library
    await page.click('#libraryImportBtn');
    await expect(modal).toBeVisible();
    const firstCard = modal.locator('.media-card').first();
    await expect(firstCard).toBeVisible();
    await firstCard.click();
    const confirmPickBtn = modal.locator('#media-manager-pick-confirm-btn');
    await expect(confirmPickBtn).toBeEnabled();
    await confirmPickBtn.click();
    await expect(modal).toBeHidden();
    await expect(page.locator('#queueCountBadge')).toHaveText('1 Image');

    errors.assertClean(expect);
  });
});
