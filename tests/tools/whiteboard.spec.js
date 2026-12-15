const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Whiteboard (whiteboard)', () => {
  test('theme toggle, tool selection, grid toggle, and canvas visibility', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/tools/whiteboard/index.html', { waitUntil: 'domcontentloaded' });

    await expect(page.locator('#konva-container canvas')).toBeVisible();
    await page.click('#theme-toggle');
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.click('#theme-toggle');
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    await page.click('#tool-rect');
    await page.click('#tool-pen');
    await page.click('#grid-toggle');

    errors.assertClean(expect);
  });

  test('supports simultaneous multitouch strokes', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/tools/whiteboard/index.html', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#konva-container canvas').first()).toBeVisible();

    const strokeCount = await page.evaluate(() => {
      if (window.Konva && Konva.Node && !Konva.Node.prototype.getTransform) {
        Konva.Node.prototype.getTransform = () => ({ point: (p) => p });
      }
      const target = document.querySelector('#konva-container .konvajs-content') || document.querySelector('#konva-container canvas');
      const rect = target.getBoundingClientRect();
      const dispatchPointer = (type, pointerId, x, y, isPrimary) => {
        const evt = new PointerEvent(type, {
          bubbles: true,
          cancelable: true,
          pointerId,
          pointerType: 'touch',
          isPrimary,
          clientX: rect.left + x,
          clientY: rect.top + y,
          buttons: type === 'pointerup' ? 0 : 1,
        });
        (type === 'pointerup' ? window : target).dispatchEvent(evt);
      };

      dispatchPointer('pointerdown', 1, 200, 200, true);
      dispatchPointer('pointerdown', 2, 500, 200, false);
      dispatchPointer('pointermove', 1, 250, 260, true);
      dispatchPointer('pointermove', 2, 550, 260, false);
      dispatchPointer('pointerup', 1, 250, 260, true);
      dispatchPointer('pointerup', 2, 550, 260, false);

      return {
        count: boardPaths.length,
        firstPoints: boardPaths[0]?.points?.length || 0,
        secondPoints: boardPaths[1]?.points?.length || 0,
      };
    });

    expect(strokeCount.count).toBe(2);
    expect(strokeCount.firstPoints).toBeGreaterThanOrEqual(2);
    expect(strokeCount.secondPoints).toBeGreaterThanOrEqual(2);
    errors.assertClean(expect);
  });
});
