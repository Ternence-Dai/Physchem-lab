import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const worker = await readFile(new URL('../service-worker.js', import.meta.url), 'utf8');
const manifest = JSON.parse(await readFile(new URL('../manifest.webmanifest', import.meta.url), 'utf8'));

test('Physchem PWA invalidates legacy broad cache', () => {
  // Version-agnostic structural assertion (converted 2026-11-26,
  // same anti-recurrence fix as the other five repos): the intent
  // is that the cache carries a bumpable physchem-v<N> name and the
  // activate handler deletes every cache whose key differs — not
  // that the name is one specific version, which broke on every
  // legitimate cache bump.
  assert.match(worker, /const CACHE = 'physchem-v\d+'/);
  assert.match(worker, /keys\.filter\(\(key\) => key !== CACHE\)\.map\(\(key\) => caches\.delete\(key\)\)/);
});

test('API and authenticated requests bypass Cache Storage', () => {
  assert.match(worker, /url\.pathname === '\/api' \|\| url\.pathname\.startsWith\('\/api\/'\)/);
  assert.match(worker, /request\.headers\.has\('authorization'\)/);
  assert.match(worker, /if \(!isCacheableStaticRequest\(request\)\) return/);
});

test('only public static responses may be stored', () => {
  assert.match(worker, /STATIC_ASSET_PATH/);
  assert.match(worker, /isPublicCacheableResponse\(response\)/);
  assert.match(worker, /private\|no-store\|no-cache/);
});

test('navigation remains network-first with offline app-shell fallback', () => {
  assert.match(worker, /request\.mode === 'navigate'/);
  assert.match(worker, /fetch\(request\)\.catch\(\(\) => caches\.match\('\.\/index\.html'/);
});

test('every manifest icon is precached so the offline install check can fetch it', () => {
  // Regression guard (2026-12-09): the three PNG icons were listed in
  // manifest.webmanifest but missing from PRECACHE, and the fetch handler
  // serves static assets cache-first — offline, Chrome's install check
  // could not get an icon and refused install. Every icon the manifest
  // advertises must be in the precache list.
  const precacheBlock = worker.match(/const PRECACHE = \[([\s\S]*?)\];/);
  assert.ok(precacheBlock, 'service worker must define a PRECACHE list');
  const precached = new Set([...precacheBlock[1].matchAll(/'([^']+)'/g)].map((m) => m[1]));
  assert.ok(manifest.icons?.length > 0, 'manifest must declare at least one icon');
  for (const icon of manifest.icons) {
    assert.ok(
      precached.has(`./${icon.src}`),
      `manifest icon ${icon.src} must be precached`,
    );
  }
});

test('runtime static allowlist accepts PNG icons', () => {
  // Same failure mode as the precache gap: a fetch-handler allowlist
  // without '.png' would keep precached PNGs unreachable at runtime.
  assert.match(worker, /STATIC_ASSET_PATH = \/[^/]*png[^/]*\//);
});

test('precache covers every shell asset and the domain module graph', async () => {
  // Regression guard (2026-12-16 deep check): legacy-app dynamically
  // imports src/domain/index.js, which re-exports the archive-comparison
  // and uncertainty modules. None of the three was precached, so a
  // first offline install died with "科学计算核心加载失败" even though
  // every shell asset was cached. The fetch handler matches static
  // assets with ignoreSearch, so coverage is by path, not exact ?v= key.
  const precacheBlock = worker.match(/const PRECACHE = \[([\s\S]*?)\];/);
  const precachedPaths = new Set(
    [...precacheBlock[1].matchAll(/'([^']+)'/g)].map((m) => m[1].split('?')[0]),
  );
  for (const page of ['index.html', 'primary-zone.html']) {
    const html = await readFile(new URL(`../${page}`, import.meta.url), 'utf8');
    const refs = [...html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map((m) => m[1]);
    assert.ok(refs.length > 0, `${page} must reference shell assets`);
    for (const ref of refs) {
      const path = ref.split('?')[0].split('#')[0];
      assert.ok(precachedPaths.has(path), `${page} asset ${ref} must be precached by path`);
    }
  }
  for (const mod of [
    './src/domain/index.js',
    './src/domain/experiment-archive-comparison.js',
    './src/domain/uncertainty.js',
    './src/domain/parameter-unit-review.js',
  ]) {
    assert.ok(precachedPaths.has(mod), `domain module ${mod} must be precached for offline first install`);
  }
});
