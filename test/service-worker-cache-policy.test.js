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
