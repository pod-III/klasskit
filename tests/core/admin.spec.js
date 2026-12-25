const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

const alice = '11111111-1111-4111-8111-111111111111';
const bob = '22222222-2222-4222-8222-222222222222';

let errors;

test.beforeEach(async ({ page }) => {
  errors = trackErrors(page);

  await page.route('**/supabase.js', (route) => route.fulfill({
    contentType: 'application/javascript',
    body: `
      window.adminMock = {
        calls: [],
        failSummary: false,
        legacySummary: false,
        failSearch: false,
        failDetail: false,
        gates: {},
        details: {},
        savedLogs: [
          { id: 1, event_ts: '2026-12-20T11:00:00Z', level: 'info', source: 'progress', action: 'Progress_Saved', user_id: '${alice}', display_name: 'Alice', tool_key: 'quiz', canonical_tool: 'quiz', label: 'Saved unit quiz', metadata: { ref_id: 'quiz' } }
        ],
        cloudSettings: null,
        block(key) {
          let resolve;
          const promise = new Promise((r) => { resolve = r; });
          this.gates[key] = { promise, resolve, started: false };
        },
        release(key) {
          const gate = this.gates[key];
          if (gate) {
            gate.resolve();
            delete this.gates[key];
          }
        }
      };
      const users = [
        { id: '${alice}', display_name: 'Alice', email: 'alice@example.test', role: 'user' },
        { id: '${bob}', display_name: 'Bob', email: 'bob@example.test', role: 'pro' }
      ];
      const announcements = [
        { id: 'ann-1', title: 'Live Notice', type: 'update', content: 'New printable tools!', is_active: true, created_at: '2026-11-01T10:00:00Z' },
        { id: 'ann-2', title: 'Draft Notice', type: 'info', content: 'Coming soon', is_active: false, created_at: '2026-11-02T10:00:00Z' }
      ];
      const db = {
        from: (table) => ({
          select: () => ({
            order: () => ({
              limit: async () => ({ data: table === 'announcements' ? announcements : [], error: null })
            })
          }),
          update: () => ({ eq: async () => ({ error: null }) }),
          insert: async () => ({ error: null }),
          delete: () => ({ eq: async () => ({ error: null }) })
        }),
        rpc: async (name, params) => {
        adminMock.calls.push({ name, params });
        const key = params.p_search || params.p_user_id || '';
        const gate = adminMock.gates[key];
        if (gate) {
          gate.started = true;
          await gate.promise;
        }
        if (name === 'admin_dashboard_summary' && adminMock.legacySummary && 'p_tz_offset_min' in params) {
          return { data: null, error: { code: 'PGRST202', message: 'Legacy RPC' } };
        }
        if ((name === 'admin_dashboard_summary' && adminMock.failSummary) ||
            (name === 'admin_search_profiles' && adminMock.failSearch) ||
            (name === 'admin_get_user_detail' && adminMock.failDetail)) {
          return { data: null, error: { message: 'Test failure' } };
        }
        if (name === 'admin_get_settings') {
          if (!adminMock.cloudSettings) return { data: { exists: false, settings: null }, error: null };
          return { data: { exists: true, settings: adminMock.cloudSettings }, error: null };
        }
        if (name === 'admin_upsert_settings') {
          adminMock.cloudSettings = {
            defaultChartDays: params.p_default_chart_days,
            autoRefreshSeconds: params.p_auto_refresh_seconds,
            excluded_ids: (params.p_excluded_ids || []).join(', '),
            appearanceMode: params.p_appearance_mode,
            colorTheme: params.p_color_theme,
            metadata: params.p_metadata || {},
            updated_at: '2026-12-20T12:10:00Z'
          };
          return { data: { ok: true, settings: adminMock.cloudSettings }, error: null };
        }
        if (name === 'admin_list_logs') return { data: {
          total: adminMock.savedLogs.length,
          table_bytes: 65536,
          summary: { total_all: adminMock.savedLogs.length, audit_count: adminMock.savedLogs.filter(l => l.level === 'audit').length, info_count: adminMock.savedLogs.filter(l => l.level === 'info').length, warn_count: 0, error_count: 0, debug_count: 0, last_synced_at: '2026-12-20T12:00:00Z' },
          items: adminMock.savedLogs
        }, error: null };
        if (name === 'admin_sync_logs') {
          adminMock.savedLogs.unshift({ id: 2, event_ts: '2026-12-20T12:05:00Z', level: 'audit', source: 'sync', action: 'Logs_Synced', user_id: null, display_name: null, tool_key: null, canonical_tool: null, label: 'Archived 1 activity + 0 session events', metadata: { inserted_activity: 1, inserted_sessions: 0 } });
          return { data: { inserted_activity: 1, inserted_sessions: 0, total_logs: adminMock.savedLogs.length, table_bytes: 65536, last_synced_at: '2026-12-20T12:05:00Z' }, error: null };
        }
        if (name === 'admin_write_log') {
          adminMock.savedLogs.unshift({ id: 3, event_ts: '2026-12-20T12:06:00Z', level: params.p_level, source: params.p_source, action: params.p_action, user_id: params.p_user_id, display_name: null, tool_key: params.p_tool_key, canonical_tool: params.p_tool_key, label: params.p_label, metadata: params.p_metadata || {} });
          return { data: { ok: true, deduped: false, id: 3 }, error: null };
        }
        if (name === 'admin_dashboard_summary') return { data: {
          community: { total_users: 3 }, engagement: {}, storage: {}, ecosystem: {},
          tool_stats: [], daily_series: [], top_teachers: [{ user_id: '${alice}', display_name: 'Alice', saves: 5 }],
          recent_activity: [], distinct_tool_keys: ['card-match-text-img', 'cardmatch', 'quiz']
        }, error: null };
        if (name === 'admin_search_profiles') return { data: {
          matches: users.filter(u => (u.display_name + u.email + u.id).toLowerCase().includes(params.p_search.toLowerCase()))
        }, error: null };
        if (name === 'admin_list_users') return { data: {
          items: users.map(u => ({ ...u, storage_usage: 1024 * 512, storage_limit: 2621440, tools_list: ['quiz'], records_count: 3, last_tool_used: 'quiz', last_active_ts: '2026-11-01T12:00:00Z' })),
          total: users.length,
          role_counts: { all: 2, user: 1, pro: 1, admin: 0, active7d: 1, logs_only: 0 },
          storage_summary: { total_used: 1024 * 1024, total_limit: 5242880, active_nodes: 2 }
        }, error: null };
        if (name === 'admin_get_record_detail' && params.p_table === 'notes') return { data: {
          owner_name: 'Alice',
          folder_name: 'Unit 1',
          record: { id: params.p_id, user_id: '${alice}', title: 'Lesson Warmup', content: 'Hello class world', folder_id: 'f1', deleted: false, updated_at: '2026-11-01T12:00:00Z' }
        }, error: null };
        if (name === 'admin_get_user_detail') return { data: adminMock.details[params.p_user_id] || {
          profile: users.find(u => u.id === params.p_user_id),
          counts: { notes: params.p_user_id === '${alice}' ? 4 : 2, total_saves: 6, sessions: 1 },
          canonical_counts: [{ canonical_tool: 'quiz', count: 6, saves: 6 }],
          recent_notes: [], recent_sessions: [], recent_logs: []
        }, error: null };
        return { data: { items: [], total: 0 }, error: null };
      } };
      async function requireAdmin() { return { user: { email: 'admin@example.test' }, profile: { display_name: 'Admin' } }; }
    `,
  }));

  await setupTestEnv(page, {
    sandbox: false,
    stubPrint: false,
    reducedMotion: false,
    storage: { kk_admin_settings: { excluded_ids: alice, defaultChartDays: 7 } },
    customRoute: (route, url) => {
      if (!url.includes('chart.js')) return false;
      return route.fulfill({
        contentType: 'application/javascript',
        body: `
          window.profileChartCalls = [];
          window.Chart = class {
            constructor(canvas, config) {
              if (canvas.id && canvas.id.startsWith('profile-')) {
                this.call = { id: canvas.id, config, destroyed: false };
                profileChartCalls.push(this.call);
              }
            }
            destroy() { if (this.call) this.call.destroyed = true; }
            resize() {}
          };
        `,
      }).then(() => true);
    },
  });

  await page.goto('/admin/index.html');
  await expect(page.locator('#statUsers')).toHaveText('3');
});

test.afterEach(() => {
  errors.assertClean(expect);
});

test('exports the loaded overview with its actual filter and range context', async ({ page }) => {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export JSON' }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^klasskit-dashboard-\d{4}-\d{2}-\d{2}\.json$/);
  const stream = await download.createReadStream();
  let contents = '';
  for await (const chunk of stream) contents += chunk;
  const payload = JSON.parse(contents);
  expect(payload).toMatchObject({
    format: 'klasskit_admin_dashboard',
    version: 1,
    context: { chart_days: 7, excluded_user_ids: [alice] },
    summary: { community: { total_users: 3 }, top_teachers: [{ user_id: alice, display_name: 'Alice', saves: 5 }] },
  });
  expect(Date.parse(payload.exported_at)).not.toBeNaN();
  expect(Date.parse(payload.context.loaded_at)).not.toBeNaN();
  expect(payload.context.timezone_offset_minutes).toBe(await page.evaluate(() => new Date().getTimezoneOffset()));

  await page.evaluate(() => { dashboardSummary = null; });
  await page.getByRole('button', { name: 'Export JSON' }).click();
  await expect(page.locator('#toast-container')).toContainText('Dashboard data is not available to export');
});

test('searches all profiles and displays their breakdown and linked data', async ({ page }) => {
  await page.locator('#nav-profile').click();
  await page.locator('#profile-search').fill('alice@example.test');
  await expect(page.locator('#profile-search-results')).toContainText('Alice');
  const searchCall = await page.evaluate(() => adminMock.calls.find(c => c.name === 'admin_search_profiles'));
  expect(searchCall.params.p_selected_ids).toEqual([]);
  await page.locator('#profile-search-results button').click();
  await expect(page.locator('#profile-detail')).toContainText('Alice — Profile Details');
  await expect(page.locator('#profile-detail')).toContainText('Notes');
  await expect(page.locator('#profile-detail')).toContainText('Hub Telemetry & Sessions');
  await expect(page.locator('#profile-detail')).toContainText('Adopted Tools & Activity Volume');
  await expect(page.locator('#profile-detail')).toContainText('4');
  await page.getByRole('button', { name: /View User's Data/ }).click();
  await expect(page.locator('#view-data-details')).toBeVisible();
  await expect(page.locator('#searchInput')).toHaveValue(alice);
});

test('exports the successful snapshot after a failed refresh and labels legacy timezone correctly', async ({ page }) => {
  await page.evaluate(async () => {
    adminMock.legacySummary = true;
    chartDaysWindow = 30;
    await loadDashboardSummary();
    adminMock.failSummary = true;
    chartDaysWindow = 14;
    await loadDashboardSummary();
  });
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export JSON' }).click(),
  ]);
  const stream = await download.createReadStream();
  let contents = '';
  for await (const chunk of stream) contents += chunk;
  expect(JSON.parse(contents).context).toMatchObject({
    chart_days: 30,
    timezone_offset_minutes: null,
    excluded_user_ids: [alice],
  });
  await page.locator('#topTeachersList').getByText('Alice').click();
  await expect(page.locator('#view-profile')).toBeVisible();
  await expect(page.locator('#profile-detail')).toContainText('Alice — Profile Details');
});

test('ignores stale searches and profile requests and reports errors', async ({ page }) => {
  await page.locator('#nav-profile').click();
  await page.evaluate((aliceId) => {
    adminMock.block('Alice');
    adminMock.block(aliceId);
  }, alice);

  await page.locator('#profile-search').fill('Alice');
  await expect.poll(() => page.evaluate(() => Boolean(adminMock.gates.Alice?.started))).toBe(true);
  await page.locator('#profile-search').fill('Bob');
  await expect(page.locator('#profile-search-results')).toContainText('Bob');
  await page.evaluate(() => { adminMock.release('Alice'); });
  await page.evaluate(() => new Promise((r) => setTimeout(r, 20)));
  await expect(page.locator('#profile-search-results')).not.toContainText('Alice');

  await page.evaluate(({ alice, bob }) => { viewUser(alice); viewUser(bob); }, { alice, bob });
  await expect(page.locator('#profile-detail')).toContainText('Bob — Profile Details');
  await expect.poll(() => page.evaluate((id) => Boolean(adminMock.gates[id]?.started), alice)).toBe(true);
  await page.evaluate((id) => { adminMock.release(id); }, alice);
  await page.evaluate(() => new Promise((r) => setTimeout(r, 20)));
  await expect(page.locator('#profile-detail')).not.toContainText('Alice — Profile Details');

  await page.evaluate(() => { adminMock.failDetail = true; });
  await page.evaluate((bobId) => viewUser(bobId), bob);
  await expect(page.locator('#profile-detail')).toContainText('Test failure');
  await page.evaluate(() => { adminMock.failSearch = true; });
  await page.locator('#profile-search').fill('missing');
  await expect(page.locator('#profile-search-results')).toContainText('Failed to search users');
});

test('ranks combined tool aliases and plots the actual 14-day breakdown', async ({ page }) => {
  await page.evaluate(({ alice, bob }) => {
    adminMock.details[alice] = {
      profile: { id: alice, display_name: 'Alice', created_at: '2024-01-01T00:00:00Z' },
      counts: { active_days: 4, total_activity: 23, total_saves: 17, tab_opens: 4, sessions: 2 },
      canonical_counts: [
        { canonical_tool: 'quiz', count: 6, saves: 5, tab_opens: 1, last_ts: '2026-11-01T12:00:00Z' },
        { canonical_tool: 'card-match-text-img', count: 8, saves: 6, tab_opens: 2, last_ts: '2026-11-02T12:00:00Z' },
        { canonical_tool: 'cardmatch', count: 7, saves: 6, tab_opens: 1, last_ts: '2026-11-03T12:00:00Z' },
      ],
      activity_breakdown: [
        { date: '2026-11-01', saves: 3, logs: 2, total: 5 },
        { date: '2026-11-02', saves: 0, logs: 1, total: 1 },
      ],
    };
    adminMock.details[bob] = { profile: { id: bob, display_name: 'Bob' }, counts: {}, canonical_counts: [] };
    viewUser(alice);
  }, { alice, bob });
  const detail = page.locator('#profile-detail');
  await expect(detail).toContainText('Top tool by recorded activity');
  await expect(detail).toContainText('15 recorded');
  await expect(detail).toContainText('21 recorded across tools');
  const firstTool = page.locator('#profile-tool-breakdown').getByRole('row').nth(1);
  await expect(firstTool).toContainText('15');
  await expect(firstTool).toContainText('12');
  await expect(firstTool).toContainText('card-match-text-img');
  await detail.getByText('Daily values').click();
  await expect(detail.getByRole('row', { name: /2026-11-01/ })).toContainText('5');
  const charts = await page.evaluate(() => profileChartCalls.map(c => ({ id: c.id, labels: c.config.data.labels, values: c.config.data.datasets.map(d => d.data) })));
  expect(charts).toHaveLength(2);
  expect(charts[0].values).toEqual([[15, 6]]);
  expect(charts[1].values).toEqual([[3, 0], [2, 1]]);
  await firstTool.getByRole('button', { name: 'card-match-text-img' }).click();
  await expect(page.locator('#toolFilter')).toHaveValue('card-match-text-img');
  await page.locator('#nav-profile').click();
  expect(await page.evaluate(() => profileChartCalls.length)).toBe(4);
  expect(await page.evaluate(() => profileChartCalls.slice(0, 2).every(c => c.destroyed))).toBe(true);
  await page.evaluate((bobId) => viewUser(bobId), bob);
  await expect(detail).toContainText('No tool activity recorded');
  await expect(detail).toContainText('Daily activity is not available from this server');
  expect(await page.evaluate(() => profileChartCalls.every(c => c.destroyed))).toBe(true);
});

test('shows legacy totals without inventing detailed or daily activity', async ({ page }) => {
  await page.evaluate((aliceId) => {
    adminMock.details[aliceId] = {
      profile: { id: aliceId, display_name: 'Alice' },
      counts: {},
      canonical_counts: [{ canonical_tool: 'quiz', count: 3 }],
    };
    viewUser(aliceId);
  }, alice);
  const detail = page.locator('#profile-detail');
  await expect(detail).toContainText('Daily activity is not available from this server');
  const cells = page.locator('#profile-tool-breakdown').getByRole('row').nth(1).getByRole('cell');
  await expect(cells.nth(1)).toHaveText('3');
  await expect(cells.nth(2)).toHaveText('—');
  await expect(cells.nth(3)).toHaveText('—');
});

test('supports active filter banner, theme switching, structured modal view, announcements preview, and CSV export', async ({ page }) => {
  // 1. Active Filter Banner + Clear All Filters when viewing user data
  await page.locator('#topTeachersList').getByText('Alice').click();
  await expect(page.locator('#view-profile')).toBeVisible();
  await page.getByRole('button', { name: /View User's Data/ }).click();
  await expect(page.locator('#activeFilterBanner')).toBeVisible();
  await expect(page.locator('#activeFilterBanner')).toContainText('User: Alice');
  await page.locator('#activeFilterBanner').getByRole('button', { name: 'Clear All Filters' }).click();
  await expect(page.locator('#activeFilterBanner')).toBeHidden();

  // 2. Users CSV export
  await page.locator('#nav-users').click();
  await expect(page.locator('#usersTableBody')).toContainText('Alice');
  const [csvDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('#view-users').getByRole('button', { name: 'Export CSV' }).click(),
  ]);
  expect(csvDownload.suggestedFilename()).toMatch(/^klasskit-users-\d{4}-\d{2}-\d{2}\.csv$/);

  // 3. Structured vs Raw modal view + Download
  await page.evaluate(() => openNoteModal('note-1', '11111111-1111-4111-8111-111111111111'));
  await expect(page.locator('#viewModalBg')).toBeVisible();
  await expect(page.locator('#viewModalStructuredPane')).toContainText('3 words');
  await page.locator('#viewModalModeRaw').click();
  await expect(page.locator('#viewModalRawPane')).toBeVisible();
  await expect(page.locator('#viewModalDownloadBtn')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#viewModalBg')).toBeHidden();

  // 4. Announcements Live Preview & Status Filter
  await page.locator('#nav-announcements').click();
  await expect(page.locator('#annList')).toContainText('Live Notice');
  await expect(page.locator('#annList')).toContainText('Draft Notice');
  await page.locator('#annTitle').fill('Preview Banner');
  await expect(page.locator('#annPreviewBox')).toContainText('Preview Banner');
  await page.locator('#annfilter-active').click();
  await expect(page.locator('#annList')).toContainText('Live Notice');
  await expect(page.locator('#annList')).not.toContainText('Draft Notice');

  // 5. Settings (no per-app theme picker), 90d range, and Live Diagnostics
  await page.locator('#nav-settings').click();
  await expect(page.locator('#adminThemePickerGrid')).toHaveCount(0);
  await expect(page.locator('[data-kk-theme-picker]')).toHaveCount(0);
  await page.evaluate(() => window.KlassKitTheme.setColorTheme('berry-pop'));
  expect(await page.evaluate(() => document.documentElement.getAttribute('data-theme'))).toBe('berry-pop');
  await page.locator('#setting-range-90').click();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('kk_admin_settings')).defaultChartDays)).toBe(90);
  await expect(page.locator('#systemDiagnosticsGrid')).toContainText('Database Sync');
});

test('supports persistent admin_logs view, sync, manual entry, and live stream toggle', async ({ page }) => {
  await page.locator('#nav-logs').click();
  await expect(page.locator('#logsTableSizeChip')).toHaveText('64.0 KB DB');
  await expect(page.locator('#logsTableBody')).toContainText('Saved unit quiz');

  // Sync new events into public.admin_logs
  await page.locator('#syncLogsBtn').click();
  await expect(page.locator('#toast-container')).toContainText('Synced 1 new event');
  await expect(page.locator('#logsTableBody')).toContainText('Archived 1 activity + 0 session events');

  // Add manual log entry
  await page.getByRole('button', { name: 'Add Log' }).click();
  await page.locator('#manualLogAction').fill('Checked_Bug');
  await page.locator('#manualLogLabel').fill('Verified quiz timer fix');
  await page.locator('#manualLogSubmitBtn').click();
  await expect(page.locator('#logsTableBody')).toContainText('Verified quiz timer fix');

  // Switch to Live Stream mode and verify saved-only controls hide
  await page.locator('#logsmode-live').click();
  await expect(page.locator('#logsSavedControls')).toBeHidden();
  await expect(page.locator('#logsTableSizeChip')).toBeHidden();
});

test('persists admin settings locally and syncs with cloud RPCs', async ({ page }) => {
  await page.locator('#nav-settings').click();
  await expect(page.locator('#settingsSyncBadge')).toHaveText('Local Cache');

  await page.locator('#setting-range-30').click();
  await page.locator('#setting-autorefresh-60').click();
  await page.locator('#syncSettingsBtn').click();

  await expect(page.locator('#toast-container')).toContainText('Settings synced to cloud');
  await expect(page.locator('#settingsSyncBadge')).toHaveText('Cloud Synced');

  const pushed = await page.evaluate(() => adminMock.cloudSettings);
  expect(pushed).toMatchObject({
    defaultChartDays: 30,
    autoRefreshSeconds: 60,
    excluded_ids: alice,
  });
});

test('supports command palette (Ctrl+K), collapsible sidebar rail, Worlds filter, and legacy backup', async ({ page }) => {
  // 1. Collapsible desktop sidebar rail
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.locator('#sidebarCollapseBtn').click();
  await expect(page.locator('#sidebar')).toHaveClass(/is-collapsed/);
  expect(await page.evaluate(() => localStorage.getItem('kk_admin_sidebar_collapsed'))).toBe('1');
  await page.locator('#sidebarCollapseBtn').click();
  await expect(page.locator('#sidebar')).not.toHaveClass(/is-collapsed/);

  // 2. Command Palette (Ctrl+K) jump to Data Tab + live user search
  await page.keyboard.press('Control+k');
  await expect(page.locator('#cmdPaletteBg')).toBeVisible();
  await page.locator('#cmdPaletteInput').fill('Notes');
  await expect(page.locator('#cmdPaletteResults')).toContainText('Data: Lesson Notes');
  await page.locator('#cmdPaletteInput').fill('alice');
  await expect(page.locator('#cmdPaletteResults')).toContainText('Alice');
  await page.locator('#cmdPaletteInput').fill('Lesson Notes');
  await page.keyboard.press('Enter');
  await expect(page.locator('#cmdPaletteBg')).toBeHidden();
  await expect(page.locator('#view-data-details')).toBeVisible();
  await expect(page.locator('#dataview-notes')).toBeVisible();

  // 3. App Inspector Worlds category filter pill
  await page.locator('#nav-app').click();
  await expect(page.locator('#appcat-Worlds')).toBeVisible();
  await page.locator('#appcat-Worlds').click();
  await expect(page.locator('#appcat-Worlds')).toHaveClass(/active/);

  // 4. Legacy backup link resolves and boots cleanly
  await page.goto('/admin/legacy/index.html');
  await expect(page.locator('#statUsers')).toHaveText('3');
});
