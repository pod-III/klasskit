const { test } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('./helpers/test-env');

test.use({ viewport: { width: 1366, height: 768 } });

test('fridge + furniture clicks', async ({ context }) => {
  test.setTimeout(90000);
  await setupTestEnv(context, { sandbox: true, clearStorage: true });
  const page = await context.newPage();
  const errors = trackErrors(page);
  await page.goto('/apps/wip/3d-preposition-house/index.html', { waitUntil: 'networkidle' });
  await page.waitForTimeout(3000);

  await page.click('#btn-fridge-toggle');
  await page.waitForTimeout(1200);
  await page.screenshot({ path: '/tmp/opencode/house-07-fridge-open.png' });

  await page.click('[data-ui-mode="custom"]');
  await page.click('[data-room="bedroom"]');
  await page.waitForTimeout(2000);
  // Wardrobe sits on the right side of the bedroom camera view
  await page.mouse.click(880, 420);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: '/tmp/opencode/house-08-wardrobe.png' });

  console.log('ERRORS', JSON.stringify(errors));
});
