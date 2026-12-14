const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');
const { trackErrors } = require('../helpers/test-env');

async function setupMediaHarness(page, { role = 'user', storageUsage = 0, storageLimit = 2621440 } = {}) {
  const errors = trackErrors(page);
  const routePath = '/__test__/media-harness.html';

  await page.route(`http://localhost:4173${routePath}`, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'text/html',
      body: `<!doctype html>
<html>
<head>
  <script>
    window.__mediaMock = {
      role: ${JSON.stringify(role)},
      storageUsage: ${storageUsage},
      storageLimit: ${storageLimit},
      userMedia: [],
      uploads: [],
      signCalls: []
    };

    window.supabase = {
      createClient: () => ({
        auth: {
          getSession: async () => ({
            data: {
              session: {
                user: { id: '00000000-0000-4000-8000-000000000001', email: 'teacher@example.com' }
              }
            }
          }),
          onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } })
        },
        from: (table) => {
          const filters = {};
          const builder = {
            select: () => builder,
            eq: (col, val) => { filters[col] = val; return builder; },
            in: (col, vals) => { filters[col + '_in'] = vals; return builder; },
            overlaps: (col, vals) => { filters[col + '_overlaps'] = vals; return builder; },
            maybeSingle: async () => {
              if (table === 'storage_quotas') {
                return { data: { storage_usage: window.__mediaMock.storageUsage, storage_limit: window.__mediaMock.storageLimit }, error: null };
              }
              if (table === 'profiles') {
                return { data: { id: '00000000-0000-4000-8000-000000000001', role: window.__mediaMock.role }, error: null };
              }
              if (table === 'user_media') {
                const hit = window.__mediaMock.userMedia.find(r =>
                  (!filters.user_id || r.user_id === filters.user_id) &&
                  (!filters.content_hash || r.content_hash === filters.content_hash)
                );
                return { data: hit || null, error: null };
              }
              return { data: null, error: null };
            },
            limit: async () => {
              if (table === 'tool_sets') {
                const first = window.__mediaMock.userMedia[0];
                return {
                  data: first ? [{ tool_id: 'card-match', title: 'Animals', data: { img: 'kkmedia://' + first.id } }] : [],
                  error: null
                };
              }
              return { data: [], error: null };
            },
            then: (resolve) => {
              if (table === 'user_media' && Array.isArray(filters.id_in)) {
                const rows = window.__mediaMock.userMedia.filter(r => filters.id_in.includes(r.id));
                return resolve({ data: rows, error: null });
              }
              if (table === 'user_media' && Array.isArray(filters.legacy_paths_overlaps)) {
                const rows = window.__mediaMock.userMedia.filter(r =>
                  Array.isArray(r.legacy_paths) && r.legacy_paths.some(lp => filters.legacy_paths_overlaps.includes(lp))
                );
                return resolve({ data: rows, error: null });
              }
              return resolve({ data: [], error: null });
            },
            insert: async (row) => {
              if (table === 'user_media') {
                window.__mediaMock.userMedia.push(row);
              }
              return { error: null };
            },
            delete: () => ({
              eq: () => ({
                eq: async () => ({ error: null }),
                in: async () => ({ error: null })
              })
            })
          };
          return builder;
        },
        rpc: async (fn) => {
          if (fn === 'user_list_my_media') {
            return {
              data: window.__mediaMock.userMedia.map(m => ({
                media_id: m.id,
                content_hash: m.content_hash,
                original_name: m.original_name,
                full_path: m.storage_path,
                file_name: m.original_name,
                size_bytes: m.size_bytes,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
              })),
              error: null
            };
          }
          return { data: null, error: null };
        },
        storage: {
          from: () => ({
            upload: async (filePath, blob) => {
              window.__mediaMock.uploads.push({ filePath, size: blob.size });
              window.__mediaMock.storageUsage += blob.size;
              return { error: null };
            },
            createSignedUrl: async (filePath) => {
              window.__mediaMock.signCalls.push(filePath);
              return { data: { signedUrl: 'https://example.supabase.co/storage/v1/object/sign/klasskit-media/' + filePath + '?token=mock' }, error: null };
            },
            createSignedUrls: async (paths) => {
              window.__mediaMock.signCalls.push(...paths);
              return {
                data: paths.map(p => {
                  if (p.includes('/legacy_missing/')) {
                    return { path: p, error: 'Object not found', signedUrl: null };
                  }
                  return { path: p, signedUrl: 'https://example.supabase.co/storage/v1/object/sign/klasskit-media/' + p + '?token=mock' };
                }),
                error: null
              };
            },
            remove: async () => ({ error: null })
          })
        }
      })
    };
  </script>
  <link rel="stylesheet" href="/css/tailwind.generated.css" />
  <script src="/supabase.js"></script>
  <script src="/components/media-input.js"></script>
  <script src="/components/picture-bank.js"></script>
</head>
<body></body>
</html>`
    })
  );

  await page.goto(`http://localhost:4173${routePath}`);
  return errors;
}

test.describe('Media Storage Quotas, Dedup & Flat ID Library', () => {
  test('enforces 2.5 MB normal vs 25 MB pro limits and deduplicates identical uploads', async ({ page }) => {
    const errors = await setupMediaHarness(page, { role: 'user', storageUsage: 0, storageLimit: 2621440 });

    const result = await page.evaluate(async () => {
      const freeLimit = getTierStorageLimit('user');
      const proLimit = getTierStorageLimit('pro');

      const svgBytes = '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="red"/></svg>';
      const file1 = new File([svgBytes], 'red-a.svg', { type: 'image/svg+xml' });
      const file2 = new File([svgBytes], 'red-b.svg', { type: 'image/svg+xml' });

      const first = await uploadMediaWithMeta(file1, 'card_match', 'set_1');
      const second = await uploadMediaWithMeta(file2, 'puzzle_maker', 'set_2');

      const resolved = await resolveMediaUrl(first.ref);

      return {
        freeLimit,
        proLimit,
        first,
        second,
        resolved,
        uploadCount: window.__mediaMock.uploads.length,
        uploadedPath: window.__mediaMock.uploads[0]?.filePath
      };
    });

    expect(result.freeLimit).toBe(2621440);
    expect(result.proLimit).toBe(26214400);
    expect(result.first.deduplicated).toBe(false);
    expect(result.second.deduplicated).toBe(true);
    expect(result.second.id).toBe(result.first.id);
    expect(result.uploadCount).toBe(1);
    // Flat per-user folder: {user_id}/{media_id}.svg (only 2 path segments)
    expect(result.uploadedPath.split('/').length).toBe(2);
    expect(result.resolved).toContain(result.first.path);
    errors.assertClean(expect);
  });

  test('blocks new uploads over 2.5 MB quota but still allows duplicate reuse', async ({ page }) => {
    const errors = await setupMediaHarness(page, { role: 'user', storageUsage: 2621400, storageLimit: 2621440 });

    const res = await page.evaluate(async () => {
      const existingId = '11111111-1111-4111-8111-111111111111';
      const svgExisting = '<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4"><circle cx="2" cy="2" r="2"/></svg>';
      const existingFile = new File([svgExisting], 'circle.svg', { type: 'image/svg+xml' });
      const hash = await _hashBlob(existingFile);

      window.__mediaMock.userMedia.push({
        id: existingId,
        user_id: '00000000-0000-4000-8000-000000000001',
        content_hash: hash,
        storage_path: '00000000-0000-4000-8000-000000000001/' + existingId + '.svg',
        original_name: 'circle.svg',
        size_bytes: existingFile.size
      });

      const dupResult = await uploadMediaWithMeta(existingFile, 'fc-play');

      const newFile = new File(['<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100"/></svg>'], 'big.svg', { type: 'image/svg+xml' });
      let quotaError = null;
      try {
        await uploadMediaWithMeta(newFile, 'fc-play');
      } catch (e) {
        quotaError = e.message;
      }

      return { dupResult, quotaError };
    });

    expect(res.dupResult.deduplicated).toBe(true);
    expect(res.dupResult.id).toBe('11111111-1111-4111-8111-111111111111');
    expect(res.quotaError).toContain('picture storage is full');
    errors.assertClean(expect);
  });

  test('lazy-loads MediaManager picker on app pages and returns kkmedia://<id>', async ({ page }) => {
    const errors = await setupMediaHarness(page, { role: 'user', storageUsage: 512, storageLimit: 2621440 });

    await page.evaluate(async () => {
      const id = '22222222-2222-4222-8222-222222222222';
      window.__mediaMock.userMedia.push({
        id,
        user_id: '00000000-0000-4000-8000-000000000001',
        content_hash: 'deadbeef',
        storage_path: '00000000-0000-4000-8000-000000000001/' + id + '.webp',
        original_name: 'cat.webp',
        size_bytes: 2048
      });
      window.__pickedPromise = window.KlassKitMediaInput.pickFromLibrary({ title: 'Pick Test' });
    });

    await expect(page.locator('#media-manager-modal')).toBeVisible();
    await expect(page.locator('#media-manager-usage')).toContainText('/ 2.5 MB Used');
    await expect(page.locator('.media-card')).toContainText('cat.webp');
    await expect(page.locator('.media-card')).toContainText('1 set');

    await page.locator('.media-card').first().click();
    const picked = await page.evaluate(() => window.__pickedPromise);
    expect(picked).toBe('kkmedia://22222222-2222-4222-8222-222222222222');
    errors.assertClean(expect);
  });

  test('resolves migrated legacy nested paths via user_media.legacy_paths alias', async ({ page }) => {
    const errors = await setupMediaHarness(page, { role: 'user', storageUsage: 2048, storageLimit: 2621440 });

    const resolved = await page.evaluate(async () => {
      const id = '33333333-3333-4333-8333-333333333333';
      const legacyPath = '00000000-0000-4000-8000-000000000001/legacy_missing/set_1/cat.webp';
      const flatPath = '00000000-0000-4000-8000-000000000001/' + id + '.webp';

      window.__mediaMock.userMedia.push({
        id,
        user_id: '00000000-0000-4000-8000-000000000001',
        content_hash: 'cafebabe',
        storage_path: flatPath,
        legacy_paths: [legacyPath],
        original_name: 'cat.webp',
        size_bytes: 2048
      });

      const oldUrl = 'https://example.supabase.co/storage/v1/object/sign/klasskit-media/' + legacyPath;
      return await resolveMediaUrl(oldUrl);
    });

    expect(resolved).toContain('00000000-0000-4000-8000-000000000001/33333333-3333-4333-8333-333333333333.webp');
    errors.assertClean(expect);
  });

  test('supports multi-select MediaManager.pick({ multiple: true }) and KlassKitPictureBank', async ({ page }) => {
    const errors = await setupMediaHarness(page, { role: 'user', storageUsage: 1024, storageLimit: 2621440 });

    await page.evaluate(() => {
      const id1 = '44444444-4444-4444-8444-444444444441';
      const id2 = '44444444-4444-4444-8444-444444444442';
      window.__mediaMock.userMedia.push(
        {
          id: id1,
          user_id: '00000000-0000-4000-8000-000000000001',
          content_hash: 'hash_one',
          storage_path: '00000000-0000-4000-8000-000000000001/' + id1 + '.webp',
          original_name: 'apple.webp',
          size_bytes: 512
        },
        {
          id: id2,
          user_id: '00000000-0000-4000-8000-000000000001',
          content_hash: 'hash_two',
          storage_path: '00000000-0000-4000-8000-000000000001/' + id2 + '.webp',
          original_name: 'banana.webp',
          size_bytes: 512
        }
      );

      const host = document.createElement('div');
      host.id = 'pb-host';
      document.body.appendChild(host);
      window.__pbState = { pool: [], assigned: [], autoFilled: 0 };
      window.__pb = window.KlassKitPictureBank.mount(host, {
        toolId: 'card_maker',
        getPool: () => window.__pbState.pool,
        setPool: (next) => { window.__pbState.pool = next; },
        onAssign: (src) => window.__pbState.assigned.push(src),
        onAutoFill: (pool) => { window.__pbState.autoFilled = pool.length; }
      });
    });

    // Click Library button on Picture Bank (called from an app)
    await page.locator('[data-pb-library]').click();
    await expect(page.locator('#media-manager-modal')).toBeVisible();
    await expect(page.locator('#media-manager-pick-confirm-btn')).toBeVisible();
    const isRightOfUpload = await page.evaluate(() => {
      const pickBtn = document.getElementById('media-manager-pick-confirm-btn');
      return pickBtn?.previousElementSibling?.id === 'media-manager-upload-btn';
    });
    expect(isRightOfUpload).toBe(true);
    await expect(page.locator('.media-card')).toHaveCount(2);

    // Select both cards in multi-pick mode
    await page.locator('.media-card').nth(0).click();
    await page.locator('.media-card').nth(1).click();
    await expect(page.locator('#media-manager-pick-confirm-btn')).toContainText('Add Selected (2)');
    await page.locator('#media-manager-pick-confirm-btn').click();

    await expect(page.locator('#media-manager-modal')).toBeHidden();
    await expect(page.locator('[data-pb-count]')).toHaveText('2');
    await expect(page.locator('[data-pb-list] img')).toHaveCount(2);

    // Click first tile -> assigns kkmedia:// ref; click Auto-Fill -> passes pool length
    await page.locator('[data-pb-list] > div').first().click();
    await page.locator('[data-pb-autofill]').click();

    // Opening MediaManager directly (not called from an app) hides "Add Selected"
    await page.evaluate(() => window.MediaManager.open());
    await expect(page.locator('#media-manager-modal')).toBeVisible();
    await expect(page.locator('#media-manager-pick-confirm-btn')).toBeHidden();
    await page.evaluate(() => window.MediaManager.close());

    const pbState = await page.evaluate(() => window.__pbState);
    expect(pbState.pool.map(p => p.src).sort()).toEqual([
      'kkmedia://44444444-4444-4444-8444-444444444441',
      'kkmedia://44444444-4444-4444-8444-444444444442'
    ]);
    expect(pbState.assigned).toEqual([pbState.pool[0].src]);
    expect(pbState.autoFilled).toBe(2);
    errors.assertClean(expect);
  });
});
