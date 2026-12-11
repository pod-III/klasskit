import { test } from '@playwright/test';
const { setupTestEnv } = require('./helpers/test-env');

for (const app of ['instant-list', 'classroom-studio']) {
  test(`shots ${app}`, async ({ page }) => {
    await setupTestEnv(page, { stubExternal: app !== 'classroom-studio' });
    await page.goto(`/apps/tools/${app}/index.html`);
    await page.waitForTimeout(2200);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.waitForTimeout(600);
    await page.screenshot({ path: `/tmp/opencode/${app}-light.png`, fullPage: false });

    await page.evaluate(() => window.KlassKitTheme.setDark(true));
    await page.waitForTimeout(700);
    await page.screenshot({ path: `/tmp/opencode/${app}-dark.png`, fullPage: false });

    await page.evaluate(() => window.KlassKitTheme.setColorTheme('sunset-coral'));
    await page.waitForTimeout(700);
    await page.screenshot({ path: `/tmp/opencode/${app}-sunset.png`, fullPage: false });

    await page.evaluate(() => window.KlassKitTheme.setDark(false));
    await page.evaluate(() => window.KlassKitTheme.setColorTheme('nusantara'));
    await page.waitForTimeout(500);
  });
}
