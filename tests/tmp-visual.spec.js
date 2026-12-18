const { test } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('./helpers/test-env');

test.use({ viewport: { width: 1366, height: 768 } });

test('visual capture', async ({ context }) => {
  test.setTimeout(90000);
  await setupTestEnv(context, { sandbox: true, clearStorage: true, reducedMotion: false });
  const page = await context.newPage();
  const errors = trackErrors(page);
  await page.goto('/apps/wip/3d-preposition-house/index.html', { waitUntil: 'networkidle' });
  await page.waitForTimeout(3500);
  await page.screenshot({ path: '/tmp/opencode/house-01-all.png' });

  await page.click('[data-ui-mode="custom"]');
  await page.click('[data-room="living"]');
  await page.waitForTimeout(1800);
  await page.screenshot({ path: '/tmp/opencode/house-02-living.png' });

  await page.click('[data-room="bedroom"]');
  await page.waitForTimeout(1800);
  await page.screenshot({ path: '/tmp/opencode/house-03-bedroom.png' });

  await page.click('[data-room="bathroom"]');
  await page.waitForTimeout(1800);
  await page.screenshot({ path: '/tmp/opencode/house-05-bathroom.png' });

  await page.click('[data-room="kitchen"]');
  await page.waitForTimeout(1800);
  await page.screenshot({ path: '/tmp/opencode/house-06-kitchen.png' });

  await page.click('[data-room="all"]');
  await page.waitForTimeout(1600);
  await page.click('#cam-walk');
  await page.waitForTimeout(1800);
  await page.screenshot({ path: '/tmp/opencode/house-04-walk.png' });

  console.log('ERRORS', JSON.stringify(errors));
});
