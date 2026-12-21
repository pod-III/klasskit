import { test, expect } from '@playwright/test';
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Happy House 2.0 Diorama', () => {
  test('fits 1366x768 with zero scrollbars and supports core interactions', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await setupTestEnv(page);
    const errors = trackErrors(page);

    await page.goto('/apps/tools/happy-house/index.html', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.hh-buddy');

    // Exact 1366x768 fit with no overflow
    const dims = await page.evaluate(() => ({
      scrollH: document.documentElement.scrollHeight,
      innerH: window.innerHeight,
      scrollW: document.documentElement.scrollWidth,
      innerW: window.innerWidth,
    }));
    expect(dims.scrollH).toBeLessThanOrEqual(dims.innerH + 1);
    expect(dims.scrollW).toBeLessThanOrEqual(dims.innerW + 1);

    // Cheer a buddy inside
    const insideBuddy = page.locator('#zoneLiving .hh-buddy').first();
    await insideBuddy.click();
    await expect(page.locator('#totalCheersBadge')).toContainText('1');

    // Open shout-out popover & award a stamp
    await insideBuddy.click({ button: 'right' });
    await expect(page.locator('#stampPopover')).toBeVisible();
    await page.locator('#stampPopover button[data-stamp="helpful"]').click();
    await expect(page.locator('#totalCheersBadge')).toContainText('2');

    // Move a buddy from Yard to Calm Corner via popover
    const yardBuddy = page.locator('#zoneYard .hh-buddy').first();
    const initialYard = await page.locator('#zoneYard .hh-buddy').count();
    await yardBuddy.click({ button: 'right' });
    await page.locator('#stampPopover button[data-pop-move="recharge"]').click();
    await expect(page.locator('#zoneRecharge .hh-buddy')).toHaveCount(1);
    await expect(page.locator('#zoneYard .hh-buddy')).toHaveCount(initialYard - 1);

    // Undo restores buddy back to Yard
    await page.click('#undoBtn');
    await expect(page.locator('#zoneRecharge .hh-buddy')).toHaveCount(0);
    await expect(page.locator('#zoneYard .hh-buddy')).toHaveCount(initialYard);

    // Call Next randomly welcomes one student inside
    await page.click('#callNextBtn');
    await expect(page.locator('#zoneYard .hh-buddy')).toHaveCount(initialYard - 1);

    // Interactive props: doorbell & mailbox
    await page.click('#frontDoorBtn');
    await expect(page.locator('#zoneLiving .hh-prop-bubble')).toBeVisible();
    await page.click('#mailboxBtn');
    await expect(page.locator('#zoneYard .hh-prop-bubble')).toBeVisible();

    // Weather mood + Rainy Quiet Cue
    await page.click('.weather-btn[data-weather="rainy"]');
    await expect(page.locator('#hhWorld')).toHaveClass(/is-rainy/);
    await expect(page.locator('#quietTimerBtn')).toBeVisible();
    await page.click('#quietTimerBtn');
    await expect(page.locator('#quietTimerLabel')).toContainText('10s');

    // Present Mode (F / Esc)
    await page.keyboard.press('f');
    await expect(page.locator('#hhWorld')).toHaveClass(/is-presenting/);
    await expect(page.locator('#presentExitBar')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#hhWorld')).not.toHaveClass(/is-presenting/);

    // All Home -> Party Mode
    await page.click('#celebrateAllBtn');
    await expect(page.locator('#hhWorld')).toHaveClass(/party-mode/);

    // Duplicate-safe roster save
    await page.click('#openRosterBtn');
    await page.fill('#rosterTextarea', 'Sam\nSam\nMaya');
    await page.click('#saveRosterBtn');
    await expect(page.locator('#houseCountBadge')).toContainText('/ 3');

    // Save As New Class + confirm Escape closes inner modal only
    await page.click('#openRosterBtn');
    await page.click('#saveAsNewClassBtn');
    await expect(page.locator('#universalInputModal')).toBeVisible();
    await page.fill('#inputModalField', 'Grade 3A');
    await page.click('#inputModalConfirm');
    await expect(page.locator('#savedClassesList')).toContainText('Grade 3A');
    await page.keyboard.press('Escape');
    await expect(page.locator('#rosterModal')).toBeHidden();

    // Invite one student in, then New Round confirmation resets cleanly
    await page.locator('#zoneYard .hh-buddy').first().click();
    await expect(page.locator('#zoneYard .hh-buddy')).toHaveCount(2);
    await page.click('#resetAllBtn');
    await expect(page.locator('#kk-confirm-modal')).toBeVisible();
    await page.click('#kk-confirm-yes');
    await expect(page.locator('#zoneYard .hh-buddy')).toHaveCount(3);

    errors.assertClean(expect, { console: false });
  });

  test('supports pointer drag-and-drop between Yard and Loft', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await setupTestEnv(page);
    await page.goto('/apps/tools/happy-house/index.html', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#zoneYard .hh-buddy');

    const beforeLoft = await page.locator('#zoneLoft .hh-buddy').count();
    const beforeTotal = await page.locator('.hh-buddy').count();
    const buddy = page.locator('#zoneYard .hh-buddy').first();
    const bBox = await buddy.boundingBox();
    const loftBox = await page.locator('#zoneLoft').boundingBox();

    await page.mouse.move(bBox.x + bBox.width / 2, bBox.y + bBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(loftBox.x + loftBox.width * 0.5, loftBox.y + loftBox.height * 0.6, { steps: 10 });
    await page.mouse.up();

    await expect(page.locator('#zoneLoft .hh-buddy')).toHaveCount(beforeLoft + 1);
    await expect(page.locator('.hh-buddy')).toHaveCount(beforeTotal);
  });
});
