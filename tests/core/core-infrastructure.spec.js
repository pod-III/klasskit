const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { test, expect } = require('@playwright/test');
const { trackErrors } = require('../helpers/test-env');

function loadKlassKitSets() {
  const code = fs.readFileSync(path.resolve(__dirname, '../../components/sets-library.js'), 'utf8');
  const win = {};
  const ctx = vm.createContext({ window: win, globalThis: win });
  new vm.Script(code, { filename: 'components/sets-library.js' }).runInContext(ctx);
  return win.KlassKitSets;
}

async function setupAuthHarness(page, { routePath = '/__test__/auth-harness.html', storage = {}, authMock = {} } = {}) {
  const errors = trackErrors(page);
  const nonce = `${Date.now()}_${Math.random()}`;

  await page.addInitScript(({ routePath, nonce, storage, authMock }) => {
    if (location.pathname === routePath && sessionStorage.getItem('__kk_harness_nonce') !== nonce) {
      sessionStorage.setItem('__kk_harness_nonce', nonce);
      localStorage.clear();
      for (const [k, v] of Object.entries(storage)) {
        if (v !== null && v !== undefined) {
          localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
        }
      }
    }
    window.__authMock = {
      session: null,
      role: 'user',
      displayName: 'Test User',
      ...authMock,
    };
  }, { routePath, nonce, storage, authMock });

  await page.route(`http://localhost:4173${routePath}`, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'text/html',
      body: `<!doctype html>
<html>
<head>
  <script>
    window.supabase = {
      createClient: () => ({
        auth: {
          getSession: async () => ({ data: { session: (window.__authMock && window.__authMock.session) || null } }),
          signOut: async () => ({ error: null }),
        },
        from: (table) => ({
          select: () => ({
            eq: () => ({
              maybeSingle: async () => {
                if (table === 'profiles') {
                  const mock = window.__authMock || {};
                  return {
                    data: mock.role ? { role: mock.role, display_name: mock.displayName || 'Test User' } : null,
                    error: null,
                  };
                }
                return { data: null, error: null };
              },
            }),
          }),
        }),
      }),
    };
  </script>
  <script src="/supabase.js"></script>
</head>
<body>Auth Harness</body>
</html>`,
    })
  );

  for (const target of ['/login.html', '/hub.html', '/api/unauthorized.html']) {
    await page.route(`http://localhost:4173${target}*`, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'text/html',
        body: `<!doctype html><html><body>Redirected to ${target}</body></html>`,
      })
    );
  }

  await page.goto(routePath, { waitUntil: 'domcontentloaded' });
  return errors;
}

test.describe('KlassKitSets Unit Behavior (sets-library.js)', () => {
  test('normalizeSetRecord preserves distinct legacy name/sheetTitle and normalizes timestamps & usageCount', () => {
    const { normalizeSetRecord } = loadKlassKitSets();
    const iso = '2026-01-15T10:00:00Z';
    const rec = normalizeSetRecord({
      name: 'Animal Pack',
      title: 'Unit 1 Worksheet',
      created_at: iso,
      updatedAt: 1700000000000,
      usageCount: 4.9,
    });

    expect(rec.id).toBeTruthy();
    expect(rec.title).toBe('Animal Pack');
    expect(rec.name).toBe('Animal Pack');
    expect(rec.sheetTitle).toBe('Unit 1 Worksheet');
    expect(rec.createdAt).toBe(Date.parse(iso));
    expect(rec.updated).toBe(1700000000000);
    expect(rec.updatedAt).toBe(1700000000000);
    expect(rec.usageCount).toBe(4);
    expect(rec._kkSetsV1).toBe(true);
  });

  test('mergeSets resolves timestamp conflicts in favor of newer record and keeps max usageCount', () => {
    const { mergeSets } = loadKlassKitSets();
    const merged = mergeSets(
      [
        { id: 'a', title: 'Local Newer', updated: 2000, usageCount: 2 },
        { id: 'b', title: 'Local Older', updated: 2000, usageCount: 4 },
      ],
      [
        { id: 'a', title: 'Cloud Older', updated: 1000, usageCount: 5 },
        { id: 'b', title: 'Cloud Newer', updated: 3000, usageCount: 1 },
      ]
    );

    expect(merged.sets).toHaveLength(2);
    const byId = Object.fromEntries(merged.sets.map((s) => [s.id, s]));
    expect(byId.a.title).toBe('Local Newer');
    expect(byId.a.usageCount).toBe(2);
    expect(byId.b.title).toBe('Cloud Newer');
    expect(byId.b.usageCount).toBe(4);
    expect(merged.sets[0].id).toBe('b');
  });

  test('mergeSets enforces tombstones, allows newer resurrection, and prunes tombstones older than 30 days', () => {
    const { mergeSets } = loadKlassKitSets();
    const now = Date.now();
    const thirtyOneDaysAgo = now - 31 * 24 * 60 * 60 * 1000;
    const recentDelete = now - 1000;

    const merged = mergeSets(
      [
        { id: 'deleted', title: 'Should Drop', updated: recentDelete - 500 },
        { id: 'resurrected', title: 'Edited After Delete', updated: recentDelete + 500 },
      ],
      [
        { id: 'expired_tombstone_set', title: 'Kept After Prune', updated: thirtyOneDaysAgo - 1000 },
      ],
      {
        deleted: recentDelete,
        resurrected: recentDelete,
        stale: thirtyOneDaysAgo,
      }
    );

    const ids = merged.sets.map((s) => s.id);
    expect(ids).not.toContain('deleted');
    expect(ids).toContain('resurrected');
    expect(ids).toContain('expired_tombstone_set');
    expect(merged.deletedIds.stale).toBeUndefined();
    expect(merged.deletedIds.deleted).toBe(recentDelete);
  });

  test('mergeSets drops local seed-only records when real cloud sets exist but keeps user sets', () => {
    const { mergeSets } = loadKlassKitSets();

    const seedOnlyVsCloud = mergeSets(
      [{ id: 'seed_1', title: 'Starter', isSeed: true, updated: 5000 }],
      [{ id: 'user_1', title: 'Cloud Deck', updated: 4000 }]
    );
    expect(seedOnlyVsCloud.sets.map((s) => s.id)).toEqual(['user_1']);

    const mixedVsCloud = mergeSets(
      [
        { id: 'seed_1', title: 'Starter', isSeed: true, updated: 5000 },
        { id: 'user_local', title: 'My Local Deck', updated: 3000 },
      ],
      [{ id: 'user_1', title: 'Cloud Deck', updated: 4000 }]
    );
    expect(mixedVsCloud.sets.map((s) => s.id)).toEqual(['seed_1', 'user_1', 'user_local']);
  });

  test('drawer multi-delete removes selected sets, records tombstones, and detaches deleted active set', async ({ page }) => {
    await page.route('**/__test__/sets-multi-delete.html', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'text/html',
        body: '<!doctype html><html><head><link rel="stylesheet" href="/css/tailwind.generated.css"></head><body><div id="bar"></div><script src="/components/sets-library.js"></script></body></html>',
      });
    });

    await page.goto('/__test__/sets-multi-delete.html', { waitUntil: 'domcontentloaded' });

    const setupResult = await page.evaluate(async () => {
      localStorage.clear();
      let workspace = { items: ['alpha'] };
      const controller = window.KlassKitSets.create({
        appId: 'multi-del-test',
        mountBar: '#bar',
        getWorkspace: () => workspace,
        applyWorkspace: (data) => { workspace = data; },
      });
      window.__kkTest = controller;
      await controller.initLocal();
      await controller.saveSetWithTitle('Set One', { saveAsCopy: true });
      await controller.saveSetWithTitle('Set Two', { saveAsCopy: true });
      await controller.saveSetWithTitle('Set Three', { saveAsCopy: true });
      controller.openLibrary();
      return {
        count: controller.getSets().length,
        activeTitle: controller.getActiveTitle(),
      };
    });

    expect(setupResult.count).toBe(3);
    expect(setupResult.activeTitle).toBe('Set Three');

    const drawer = page.locator('.kk-sets-drawer-overlay.open');
    await expect(drawer).toBeVisible();

    await drawer.locator('[data-role="toggle-select"]').click();
    await expect(drawer.locator('[data-role="bulk-bar"]')).toBeVisible();

    await drawer.locator('[data-set-id]', { hasText: 'Set One' }).click();
    await drawer.locator('[data-set-id]', { hasText: 'Set Three' }).click();
    await expect(drawer.locator('[data-role="selected-count"]')).toHaveText('2 selected');

    await drawer.locator('[data-role="bulk-delete"]').click();
    const confirmModal = page.locator('.kk-sets-confirm-overlay.open');
    await expect(confirmModal).toBeVisible();
    await confirmModal.locator('[data-role="confirm-ok"]').click();

    await expect(drawer.locator('[data-set-id]')).toHaveCount(1);
    await expect(drawer.locator('[data-set-id]').first()).toContainText('Set Two');
    await expect(drawer.locator('[data-role="bulk-bar"]')).toBeHidden();

    const afterState = await page.evaluate(() => window.__kkTest.getState());
    expect(afterState.sets).toHaveLength(1);
    expect(afterState.sets[0].title).toBe('Set Two');
    expect(afterState.currentId).toBeNull();
    expect(afterState.hasUnsavedChanges).toBe(true);
    expect(Object.keys(afterState.deletedIds)).toHaveLength(2);
  });
});

test.describe('Supabase Auth Guards & Storage Isolation (supabase.js)', () => {
  test('requireAuth bypasses auth in sandbox mode and sets sandbox storage owner', async ({ page }) => {
    const errors = await setupAuthHarness(page, {
      storage: { kk_mode: 'sandbox' },
    });

    const user = await page.evaluate(() => requireAuth());
    expect(user).toEqual({ id: 'sandbox_user', is_sandbox: true });
    expect(await page.evaluate(() => localStorage.getItem('kk_storage_owner'))).toBe('sandbox');
    expect(page.url()).toContain('/__test__/auth-harness.html');
    errors.assertClean(expect);
  });

  test('requireAuth auto-sandboxes public routes and redirects private routes to login.html', async ({ page }) => {
    const publicErrors = await setupAuthHarness(page, {
      routePath: '/apps/games/__test_auth__.html',
    });

    const publicUser = await page.evaluate(() => requireAuth());
    expect(publicUser).toEqual({ id: 'sandbox_user', is_sandbox: true });
    expect(await page.evaluate(() => localStorage.getItem('kk_mode'))).toBe('sandbox');
    expect(page.url()).toContain('/apps/games/__test_auth__.html');
    publicErrors.assertClean(expect);

    const privateErrors = await setupAuthHarness(page, {
      routePath: '/apps/my-space/__test_auth__.html',
    });

    await page.evaluate(() => { void requireAuth(); });
    await page.waitForURL(/\/login\.html/);
    expect(decodeURIComponent(page.url())).toContain('returnTo=/apps/my-space/__test_auth__.html');
    expect(await page.evaluate(() => localStorage.getItem('after_login'))).toContain('/apps/my-space/__test_auth__.html');
    privateErrors.assertClean(expect);
  });

  test('requireAdmin blocks sandbox and non-admin users and allows admin role', async ({ page }) => {
    const sandboxErrors = await setupAuthHarness(page, {
      storage: { kk_mode: 'sandbox' },
    });
    await page.evaluate(() => { void requireAdmin(); });
    await page.waitForURL('**/hub.html');
    sandboxErrors.assertClean(expect);

    const userErrors = await setupAuthHarness(page, {
      authMock: {
        session: { user: { id: 'u1', email: 'teacher@example.test' } },
        role: 'user',
      },
    });
    await page.evaluate(() => { void requireAdmin(); });
    await page.waitForURL('**/api/unauthorized.html');
    userErrors.assertClean(expect);

    const adminErrors = await setupAuthHarness(page, {
      authMock: {
        session: { user: { id: 'a1', email: 'admin@example.test' } },
        role: 'admin',
        displayName: 'Admin Teacher',
      },
    });
    const res = await page.evaluate(() => requireAdmin());
    expect(res.user.id).toBe('a1');
    expect(res.profile).toEqual({ role: 'admin', display_name: 'Admin Teacher' });
    adminErrors.assertClean(expect);
  });

  test('requirePro rejects standard users and allows pro and admin roles', async ({ page }) => {
    const userErrors = await setupAuthHarness(page, {
      authMock: {
        session: { user: { id: 'u1', email: 'teacher@example.test' } },
        role: 'user',
      },
    });
    await page.evaluate(() => { void requirePro(); });
    await page.waitForURL('**/api/unauthorized.html');
    userErrors.assertClean(expect);

    for (const role of ['pro', 'admin']) {
      const allowedErrors = await setupAuthHarness(page, {
        authMock: {
          session: { user: { id: `u_${role}`, email: `${role}@example.test` } },
          role,
        },
      });
      const res = await page.evaluate(() => requirePro());
      expect(res.profile.role).toBe(role);
      allowedErrors.assertClean(expect);
    }
  });

  test('prepareCloudSession vaults sandbox data while preserving device prefs and teardownCloudSession restores sandbox', async ({ page }) => {
    const errors = await setupAuthHarness(page, {
      storage: {
        kk_mode: 'sandbox',
        kk_storage_owner: 'sandbox',
        englishGameQuestions: '[{"sentence":"I _ home.","answer":"went"}]',
        theme_hub: 'dark',
        klasskit_colorTheme: '"forest"',
        kk_mute: '1',
      },
    });

    await page.evaluate(() => prepareCloudSession({ id: 'cloud-user-123' }));

    const cloudState = await page.evaluate(() => ({
      mode: localStorage.getItem('kk_mode'),
      owner: localStorage.getItem('kk_storage_owner'),
      userId: localStorage.getItem('kk_current_user_id'),
      appData: localStorage.getItem('englishGameQuestions'),
      themeHub: localStorage.getItem('theme_hub'),
      colorTheme: localStorage.getItem('klasskit_colorTheme'),
      mute: localStorage.getItem('kk_mute'),
    }));
    expect(cloudState).toEqual({
      mode: 'cloud',
      owner: 'cloud:cloud-user-123',
      userId: 'cloud-user-123',
      appData: null,
      themeHub: 'dark',
      colorTheme: '"forest"',
      mute: '1',
    });

    // Simulate cloud session writing its own app data before signing out
    await page.evaluate(async () => {
      localStorage.setItem('englishGameQuestions', '[{"sentence":"Cloud _ data.","answer":"only"}]');
      await teardownCloudSession({ skipAuthSignOut: true });
    });

    const restoredState = await page.evaluate(() => ({
      owner: localStorage.getItem('kk_storage_owner'),
      userId: localStorage.getItem('kk_current_user_id'),
      appData: localStorage.getItem('englishGameQuestions'),
      themeHub: localStorage.getItem('theme_hub'),
      colorTheme: localStorage.getItem('klasskit_colorTheme'),
      mute: localStorage.getItem('kk_mute'),
    }));
    expect(restoredState).toEqual({
      owner: 'sandbox',
      userId: null,
      appData: '[{"sentence":"I _ home.","answer":"went"}]',
      themeHub: 'dark',
      colorTheme: '"forest"',
      mute: '1',
    });

    errors.assertClean(expect);
  });
});
