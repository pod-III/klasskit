const { test, expect } = require('@playwright/test');
const { TINY_PNG_DATA_URL, setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Roll & Read (roll-and-read)', () => {
  test('theme toggle, Bulk Import, Media URL image, KlassKitSets, Student View sync, and print mode', async ({ context }) => {
    await setupTestEnv(context);
    const hostPage = await context.newPage();
    const studentPage = await context.newPage();
    await hostPage.emulateMedia({ reducedMotion: 'reduce' });
    await studentPage.emulateMedia({ reducedMotion: 'reduce' });
    const hostErrors = trackErrors(hostPage);
    const studentErrors = trackErrors(studentPage);

    await hostPage.setViewportSize({ width: 1280, height: 800 });
    await hostPage.goto('/apps/printables/roll-and-read/index.html', { waitUntil: 'domcontentloaded' });
    await hostPage.click('#btn-qc-custom'); // default is Quick; Custom reveals the sidebar
    await studentPage.goto('/apps/printables/roll-and-read/index.html?player=1', { waitUntil: 'domcontentloaded' });

    await hostPage.click('#theme-btn');
    await expect(hostPage.locator('html')).toHaveClass(/dark/);
    await hostPage.click('#theme-btn');
    await expect(hostPage.locator('html')).not.toHaveClass(/dark/);

    await hostPage.click('#bulk-import-btn');
    await expect(hostPage.locator('.kk-bulk-overlay.open, [id*="bulk-import"].open')).toBeVisible();
    await hostPage.locator('.kk-bulk-overlay.open textarea, [id*="bulk-import"].open textarea').fill('Sun\nMoon\nStar\nCloud\nRain\nWind');
    await hostPage.locator('.kk-bulk-overlay.open [data-role="confirm"], [id*="bulk-import"].open [data-role="confirm"]').click();

    await hostPage.click('#generate-btn');
    await hostPage.click('#view-switch [data-view="game"]');

    await hostPage.click('#toggle-rr-images-btn');
    await expect(hostPage.locator('#rr-images-panel')).toBeVisible();
    const firstUrlBtn = hostPage.locator('#rr-images-list button:has-text("Link"), #rr-images-list [data-rr-img-url]').first();
    if (await firstUrlBtn.count()) {
      await firstUrlBtn.click();
      await expect(hostPage.locator('#kk-media-url-modal')).toBeVisible();
      await hostPage.fill('#kk-url-modal-input', TINY_PNG_DATA_URL);
      await hostPage.click('#kk-url-modal-confirm');
    }

    await hostPage.locator('#sets-library-slot [data-kk-bar="save"], #sets-library-slot [data-kk-inline-action="save"]').first().click();
    await hostPage.fill('[id*="save-modal"] [data-role="name-input"]', 'Weather Grid');
    await hostPage.click('[id*="save-modal"] [data-role="save-confirm"]');

    await expect(studentPage.locator('body')).toContainText(/Sun|Moon/i, { timeout: 10000 });
    await hostPage.click('#print-btn');

    hostErrors.assertClean(expect);
    studentErrors.assertClean(expect);
  });
});
