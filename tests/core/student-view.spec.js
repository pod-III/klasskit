const { test, expect } = require('@playwright/test');
const { setupTestEnv } = require('../helpers/test-env');

const HOST_URL = '/apps/games/hangman/index.html';

async function loadHost(page, url = HOST_URL) {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.KlassKitStudentView, null, { timeout: 15000 });
}

test.describe('Student View (components/student-view.js)', () => {
  test('reuses the Student View window across tabs without reloading', async ({ context }) => {
    test.setTimeout(60000);
    await setupTestEnv(context);

    const hostA = await context.newPage();
    await loadHost(hostA);
    await hostA.evaluate(() => window.KlassKitStudentView.ping(400));

    const popupPromise = context.waitForEvent('page');
    await hostA.evaluate(() => window.KlassKitStudentView.open({ appTitle: 'Host A', autoBroadcast: true }));
    const popup = await popupPromise;
    await popup.waitForLoadState('domcontentloaded');
    await expect(popup.locator('#sv-frame')).toHaveAttribute('src', /sv=1/, { timeout: 15000 });
    await popup.evaluate(() => { window.__svMarker = 1; });

    const hostB = await context.newPage();
    await loadHost(hostB, HOST_URL + '#b');
    const alive = await hostB.evaluate(() => window.KlassKitStudentView.ping(1000));
    expect(alive).toBe(true);

    const pageCountBefore = context.pages().length;
    await hostB.evaluate(() => window.KlassKitStudentView.open({ url: location.href, appTitle: 'Host B' }));

    await expect(popup.locator('#sv-app-label')).toHaveText('Host B', { timeout: 10000 });
    await hostB.waitForTimeout(400);
    expect(context.pages().length).toBe(pageCountBefore);
    expect(await popup.evaluate(() => window.__svMarker)).toBe(1);
  });

  test('queues direct payloads until a slow Student View is ready', async ({ context }) => {
    test.setTimeout(60000);
    await setupTestEnv(context);
    await context.route('**/student-view.html*', async (route) => {
      await new Promise((res) => setTimeout(res, 1500));
      await route.continue();
    });

    const host = await context.newPage();
    await loadHost(host);
    await host.evaluate(() => window.KlassKitStudentView.ping(400));

    const popupPromise = context.waitForEvent('page');
    await host.evaluate(() => window.KlassKitStudentView.broadcast({
      data: { mode: 'card', title: 'Hello Class', body: 'Queued' }
    }));
    const popup = await popupPromise;
    await popup.waitForLoadState('domcontentloaded');
    await expect(popup.locator('#sv-direct-card')).toContainText('Hello Class', { timeout: 10000 });
  });

  test('detects YouTube payloads without title', async ({ context }) => {
    test.setTimeout(60000);
    await setupTestEnv(context);

    const host = await context.newPage();
    await loadHost(host);
    await host.evaluate(() => window.KlassKitStudentView.ping(400));

    const popupPromise = context.waitForEvent('page');
    await host.evaluate(() => window.KlassKitStudentView.open({ autoBroadcast: false }));
    const popup = await popupPromise;
    await popup.waitForLoadState('domcontentloaded');
    await host.waitForFunction(() => window.KlassKitStudentView.isConnected(), null, { timeout: 10000 });

    await host.evaluate(() => window.KlassKitStudentView.broadcast({
      mode: 'youtube',
      videoId: 'dQw4w9WgXcQ'
    }));
    await expect(popup.locator('#sv-youtube')).toHaveClass(/is-visible/, { timeout: 10000 });
  });

  test('sanitizes html payloads', async ({ context }) => {
    test.setTimeout(60000);
    await setupTestEnv(context);

    const host = await context.newPage();
    await loadHost(host);
    await host.evaluate(() => window.KlassKitStudentView.ping(400));

    const popupPromise = context.waitForEvent('page');
    await host.evaluate(() => window.KlassKitStudentView.open({ autoBroadcast: false }));
    const popup = await popupPromise;
    await popup.waitForLoadState('domcontentloaded');
    await host.waitForFunction(() => window.KlassKitStudentView.isConnected(), null, { timeout: 10000 });

    await host.evaluate(() => window.KlassKitStudentView.broadcast({
      html: '<b>ok</b><img src="x" onerror="window.__xss=1"><script>window.__xss=2</script>'
    }));
    await expect(popup.locator('#sv-direct-card b')).toHaveText('ok', { timeout: 10000 });
    await expect(popup.locator('#sv-direct-card script')).toHaveCount(0);
    await expect(popup.locator('#sv-direct-card [onerror]')).toHaveCount(0);
    expect(await popup.evaluate(() => window.__xss)).toBeUndefined();
  });

  test('mutes and locks the embedded player window', async ({ context }) => {
    test.setTimeout(60000);
    await setupTestEnv(context);

    const host = await context.newPage();
    await loadHost(host);
    await host.evaluate(() => window.KlassKitStudentView.ping(400));

    const popupPromise = context.waitForEvent('page');
    await host.evaluate(() => window.KlassKitStudentView.open({ appTitle: 'Host A', autoBroadcast: true }));
    const popup = await popupPromise;
    await popup.waitForLoadState('domcontentloaded');
    await expect(popup.locator('#sv-frame')).toHaveAttribute('src', /sv=1/, { timeout: 15000 });

    let frame = null;
    for (let i = 0; i < 40; i++) {
      frame = popup.frames().find((f) => f.url().includes('sv=1')) || null;
      if (frame) break;
      await popup.waitForTimeout(250);
    }
    expect(frame).not.toBeNull();
    await frame.waitForFunction(() => !!window.KlassKitStudentView, null, { timeout: 15000 });

    const result = await frame.evaluate(async () => {
      const sv = window.KlassKitStudentView;
      const muted = sv.isMuted();
      const audioMuted = new Audio().muted;
      let sampleRateOk = true;
      try {
        const ctx = new AudioContext({ sampleRate: 22050 });
        sampleRateOk = ctx.sampleRate === 22050;
        if (typeof ctx.close === 'function') ctx.close().catch(() => {});
      } catch (_) {}
      const broadcastBlocked = (await sv.broadcast({ title: 'x' })) === false;

      const ifr = document.createElement('iframe');
      ifr.src = 'https://www.youtube.com/embed/abc?autoplay=1';
      document.body.appendChild(ifr);
      await new Promise((r) => setTimeout(r, 150));
      const ytMuted = ifr.src.includes('mute=1');

      let ttsMuted = true;
      if (window.speechSynthesis && typeof window.SpeechSynthesisUtterance === 'function') {
        const u = new SpeechSynthesisUtterance('hi');
        u.volume = 1;
        window.speechSynthesis.speak(u);
        ttsMuted = u.volume === 0;
      }

      return { muted, audioMuted, sampleRateOk, broadcastBlocked, ytMuted, ttsMuted };
    });

    expect(result).toEqual({
      muted: true,
      audioMuted: true,
      sampleRateOk: true,
      broadcastBlocked: true,
      ytMuted: true,
      ttsMuted: true
    });
  });
});
