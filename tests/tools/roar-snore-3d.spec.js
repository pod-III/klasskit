// @ts-check
import { test, expect } from '@playwright/test';
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Voice Meter 3D (6 Guardian Beasts)', () => {
  test('switches all 6 3D guardian beasts, reacts to demo noise, orbits, persists settings, and links to 2D', async ({ page }) => {
    test.setTimeout(150000);
    const errors = trackErrors(page);
    await page.setViewportSize({ width: 1366, height: 768 });
    await setupTestEnv(page);

    await page.goto('/apps/tools/roar-snore-3d/index.html', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Boolean(window.RoarSnore3D));

    await expect(page).toHaveTitle(/Voice Meter 3D/);
    await expect(page.locator('header h1')).toHaveText('Voice Meter 3D');
    await expect(page.locator('#webglFallback')).toHaveClass(/is-hidden/);

    const canvas = page.locator('#threeMount canvas');
    await expect(canvas).toBeVisible();
    const box = await canvas.boundingBox();
    expect(box && box.width > 300 && box.height > 200).toBeTruthy();

    // No desktop vertical overflow
    const overflow = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
    expect(overflow).toBeLessThanOrEqual(2);

    // Cycle through all 5 new beasts (sleeping & roaring snapshots)
    const beasts = [
      { key: 'lion',   name: 'Leo the Lion' },
      { key: 'tiger',  name: 'Kira the Tiger' },
      { key: 'owl',    name: 'Luna the Moon Owl' },
      { key: 'fox',    name: 'Pip the Star Fox' },
      { key: 'kraken', name: 'Ollie the Kraken' }
    ];

    for (const beast of beasts) {
      await page.click(`#beastSwitcher [data-beast="${beast.key}"]`);
      await expect(page.locator('#stageFrame')).toHaveClass(new RegExp(`stage-bg-${beast.key}`));
      await expect(page.locator(`#beastSwitcher [data-beast="${beast.key}"]`)).toHaveClass(/active/);
      await page.waitForTimeout(260);
      await page.screenshot({ path: `test-results/voice-meter-3d-${beast.key}-sleep.png` });

      await page.evaluate(() => window.RoarSnore3D.triggerWakeUp());
      await expect(page.locator('#awakeMessage')).toHaveText(`You woke ${beast.name}!`);
      await page.waitForTimeout(320);
      await page.screenshot({ path: `test-results/voice-meter-3d-${beast.key}-roar.png` });

      await page.click('#btnPutBackToSleep');
      await expect(page.locator('#overlayAwake')).toHaveClass(/is-hidden/);
    }

    // Keyboard shortcut 1 switches back to Ember
    await page.keyboard.press('1');
    await expect(page.locator('#stageFrame')).toHaveClass(/stage-bg-dragon/);

    // Drag orbit & Reset View
    const startYaw = await page.evaluate(() => window.RoarSnore3D.getYaw());
    await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.5 + 140, box.y + box.height * 0.5, { steps: 6 });
    await page.mouse.up();
    await page.waitForFunction((y0) => Math.abs(window.RoarSnore3D.getYaw() - y0) > 0.25, startYaw, { timeout: 4000 });
    await page.click('#btnResetView');
    await page.waitForFunction(() => Math.abs(window.RoarSnore3D.getYaw()) < 0.08, null, { timeout: 4000 });

    // Demo mode wake-up transition
    await page.click('#btnTestMode');
    await page.evaluate(() => window.RoarSnore3D.setDemoVolume(95));
    await page.waitForFunction(() => window.RoarSnore3D.state.quietState === 'awake', null, { timeout: 5000 });
    await expect(page.locator('#statusBanner')).toContainText('ROAR! EMBER IS AWAKE');
    await page.evaluate(() => window.RoarSnore3D.setDemoVolume(0));
    await page.click('#btnPutBackToSleep');

    // Bell & Fullscreen check
    await page.keyboard.press('b');
    await expect(page.locator('#bellVfxOverlay')).not.toHaveClass(/is-hidden/);
    await page.keyboard.press('f');
    await expect(page.locator('body')).toHaveClass(/fullscreen-stage/);
    await page.keyboard.press('Escape');
    await expect(page.locator('body')).not.toHaveClass(/fullscreen-stage/);

    // Verify selected beast + Tools drawer prefs persist across reload
    await page.keyboard.press('6');
    await expect(page.locator('#stageFrame')).toHaveClass(/stage-bg-kraken/);
    await page.click('#btnOpenDrawer');
    await page.fill('#inputStarSec', '45');
    await page.click('#btnApplyStarSec');
    await page.click('[data-preset="whisper"]');
    await page.click('#btnCloseDrawer');

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Boolean(window.RoarSnore3D));
    const persisted = await page.evaluate(() => ({
      character: window.RoarSnore3D.state.character,
      starIntervalSec: window.RoarSnore3D.state.starIntervalSec,
      quietThreshold: window.RoarSnore3D.state.quietThreshold
    }));
    expect(persisted).toEqual({
      character: 'kraken',
      starIntervalSec: 45,
      quietThreshold: 40
    });

    // Cross-link 3D -> 2D -> 3D
    await page.click('nav[aria-label="Switch Voice Meter version"] a[href*="roar-snore/index.html"]');
    await page.waitForURL('**/apps/tools/roar-snore/index.html');
    await expect(page.locator('header h1')).toHaveText('Voice Meter 2D');
    await page.click('nav[aria-label="Switch Voice Meter version"] a[href*="roar-snore-3d/index.html"]');
    await page.waitForURL('**/apps/tools/roar-snore-3d/index.html');
    await expect(page.locator('header h1')).toHaveText('Voice Meter 3D');

    errors.assertClean(expect);
  });
});
