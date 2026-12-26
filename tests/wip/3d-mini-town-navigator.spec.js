const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.use({ viewport: { width: 1366, height: 768 } });

test.describe('3D Mini-Town Navigator (Sunnybrook Town 3D)', () => {
  test('loads in Quick mode, switches to Custom directory, routes Buzzy, and persists mode', async ({ context }) => {
    test.setTimeout(90000);
    await setupTestEnv(context, { sandbox: true, clearStorage: false });
    const page = await context.newPage();
    const errors = trackErrors(page);

    await page.goto('/apps/worlds/3d-mini-town-navigator/index.html', { waitUntil: 'networkidle' });

    await expect(page).toHaveTitle(/3D Town/i);
    await expect(page.locator('#scene-wrap canvas')).toBeVisible();
    await expect(page.locator('body')).toHaveClass(/mode-quick/);
    await expect(page.locator('#sidebar')).toHaveClass(/collapsed/);
    await expect(page.locator('#btn-open-sb')).toBeVisible();
    await expect(page.locator('#minimap')).toBeVisible();
    await expect(page.locator('#btn-touch')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('#touch-controls')).toBeHidden();
    await expect(page.locator('#btn-motion')).toBeVisible();
    await expect(page.locator('#btn-motion')).toHaveAttribute('aria-pressed', 'true');

    // Toggle touch controls ON -> visible and keyboard hint hidden.
    await page.click('#btn-touch');
    await expect(page.locator('#btn-touch')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#touch-controls')).toBeVisible();
    await expect(page.locator('#hint-badge')).toBeHidden();

    // Switch to Custom mode -> directory sidebar opens, live ambience is ON by default.
    await page.click('#mode-switch [data-ui-mode="custom"]');
    await expect(page.locator('body')).toHaveClass(/mode-custom/);
    await expect(page.locator('#sidebar')).not.toHaveClass(/collapsed/);
    await expect(page.locator('#conn-badge')).toHaveText('30 / 30 Connected');
    await expect(page.locator('#dir-list .dir-item')).toHaveCount(30);
    await expect(page.locator('#btn-motion')).toHaveAttribute('aria-pressed', 'true');

    // Pausing Motion freezes the town completely (bit-for-bit identical canvas).
    await page.click('#btn-motion');
    await expect(page.locator('#btn-motion')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('#toast')).not.toHaveClass(/show/, { timeout: 5000 });
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const canvas = page.locator('#scene-wrap canvas');
    const shotA = await canvas.screenshot({ animations: 'disabled' });
    await page.waitForTimeout(900);
    const shotB = await canvas.screenshot({ animations: 'disabled' });
    expect(Buffer.compare(shotA, shotB)).toBe(0);
    // Resume live ambience!
    await page.click('#btn-motion');
    await expect(page.locator('#btn-motion')).toHaveAttribute('aria-pressed', 'true');

    // Analog joystick driving interaction: drag thumb up -> Buzzy accelerates above 0 MPH.
    const joy = page.locator('#joy-base');
    await expect(joy).toBeVisible();
    const box = await joy.boundingBox();
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    await joy.dispatchEvent('pointerdown', { pointerId: 1, button: 0, clientX: cx, clientY: cy });
    await joy.dispatchEvent('pointermove', { pointerId: 1, button: 0, clientX: cx + 12, clientY: cy - 38 });
    await page.waitForTimeout(450);
    await joy.dispatchEvent('pointerup', { pointerId: 1, button: 0, clientX: cx + 12, clientY: cy - 38 });
    const mph = await page.locator('#buzzy-speed').textContent();
    expect(parseInt(mph || '0', 10)).toBeGreaterThan(0);

    // Tap Hop button without errors.
    await page.locator('[data-touch-action="hop"]').dispatchEvent('pointerdown', { pointerId: 2, button: 0 });
    await page.locator('[data-touch-action="hop"]').dispatchEvent('pointerup', { pointerId: 2, button: 0 });

    // Search synonym support (theater -> Theatre (Theater)).
    await page.fill('#dir-search', 'theater');
    await expect(page.locator('#dir-list .dir-item')).toHaveCount(1);
    await page.click('#dir-list .dir-item');
    await expect(page.locator('#info-card')).toHaveClass(/show/);
    await expect(page.locator('#info-name')).toContainText('Theatre (Theater)');

    // Route Buzzy -> directions pill appears and camera switches to Follow.
    await page.click('#btn-drive-here');
    await expect(page.locator('#directions-pill')).toHaveClass(/show/);
    await expect(page.locator('.cam-btn[data-cam="follow"]')).toHaveClass(/active-sky/);

    // Time-of-day and labels toggles work.
    await page.click('.tod-btn[data-tod="sunset"]');
    await expect(page.locator('.tod-btn[data-tod="sunset"]')).toHaveClass(/active/);
    await page.click('#btn-labels');
    await expect(page.locator('#btn-labels')).toHaveClass(/active-mint/);

    // Mode and touch preferences survive reload.
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.locator('body')).toHaveClass(/mode-custom/);
    await expect(page.locator('#btn-touch')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#touch-controls')).toBeVisible();

    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });

  test('fits iPad landscape (1024x768) without overlapping touch pads, info card, or minimap', async ({ context }) => {
    test.setTimeout(90000);
    await setupTestEnv(context, { sandbox: true, clearStorage: true });
    const page = await context.newPage();
    await page.setViewportSize({ width: 1024, height: 768 });
    const errors = trackErrors(page);

    await page.goto('/apps/worlds/3d-mini-town-navigator/index.html', { waitUntil: 'networkidle' });
    await page.click('#btn-touch');
    await expect(page.locator('#touch-controls')).toBeVisible();

    // Open a place info card and verify zero overlap with touch clusters & minimap.
    await page.click('#btn-open-sb');
    await page.fill('#dir-search', 'cafe');
    await page.click('#dir-list .dir-item');
    await page.click('#btn-hide-sb');
    await expect(page.locator('#info-card')).toHaveClass(/show/);
    await page.waitForTimeout(300);

    const boxes = await page.evaluate(() => {
      const rect = (sel) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { l: r.left, r: r.right, t: r.top, b: r.bottom };
      };
      return {
        left: rect('.touch-left'),
        info: rect('#info-card'),
        mm: rect('#mm-card'),
      };
    });
    const overlaps = (a, b) => a && b && a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
    expect(overlaps(boxes.left, boxes.info)).toBe(false);
    expect(overlaps(boxes.left, boxes.mm)).toBe(false);
    expect(overlaps(boxes.info, boxes.mm)).toBe(false);

    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });
});
