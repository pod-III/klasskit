const { test } = require('@playwright/test');
const { setupTestEnv } = require('./helpers/test-env');

test.use({ viewport: { width: 1366, height: 768 } });

test('fps probe town', async ({ context }) => {
  test.setTimeout(90000);
  await setupTestEnv(context, { sandbox: true, clearStorage: true });
  const page = await context.newPage();
  await page.goto('/apps/wip/3d-mini-town-navigator/index.html', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);
  const stats = await page.evaluate(async () => {
    const frames = [];
    let last = performance.now();
    await new Promise(resolve => {
      const start = last;
      function tick(now) {
        frames.push(now - last);
        last = now;
        if (now - start < 4000) requestAnimationFrame(tick);
        else resolve();
      }
      requestAnimationFrame(tick);
    });
    const avg = frames.reduce((a, b) => a + b, 0) / frames.length;
    return { count: frames.length, avgMs: avg.toFixed(2), fps: (1000 / avg).toFixed(1) };
  });
  console.log('TOWN FPS', JSON.stringify(stats));
});
