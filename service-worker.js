'use strict';

// Physchem Lab PWA: cache public application assets only. Experiment runs,
// measurements, notebook content and future instrument/API payloads are network-only.
const CACHE = 'physchem-v25';
const PRECACHE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/maskable.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-512.png',
  './assets/css/legacy-app.css',
  './assets/css/parameter-unit-review.css?v=20261209-unit-review-v1',
  './assets/css/product-system.css',
  './assets/css/workspace-v5.css',
  './assets/css/experiment-notebook-v9.css',
  './assets/css/physchem-lab-workspace.css',
  './assets/css/physchem-control-room-v2.css',
  './assets/css/instrument-workbench-v3.css?v=20261222-bench-dock-v1',
  './assets/css/reference-platform-v4.css',
  './assets/css/nist-webbook-reference-v1.css',
  './assets/css/archive-comparison-v1.css',
  './assets/css/readability-accessibility-v10.css',
  './assets/css/physchem-authoritative-control-room.css',
  './assets/css/uncertainty-budget-v1.css?v=20261229-correlation-ui-v2',
  './assets/js/vendor/echarts.min.js',
  './assets/js/blackbody-challenge.js',
  './assets/js/photoelectric-challenge.js',
  './assets/js/multichannel-panel.js?v=20261222-bench-dock-stack-v1',
  './assets/js/multichannel-panel.js',
  './assets/js/blackbody-surface.js',
  './assets/css/multichannel-panel.css?v=20261216-channel-legend-v1',
  './assets/css/multichannel-panel.css',
  './assets/js/legacy-app.js?v=20261222-bench-dock-stack-v1',
  './assets/js/legacy-app.js',
  './assets/js/primary-demos.js',
  './assets/css/primary-zone.css',
  './primary-zone.html',
  './assets/js/experiment-catalogue.js',
  './assets/js/workspace-v5.js',
  './assets/js/workspace-v5-context.js',
  './src/domain/index.js',
  './src/domain/experiment-archive-comparison.js',
  './src/domain/uncertainty.js',
  './src/domain/parameter-unit-review.js',
  './assets/js/nist-webbook-reference-v1.js',
  './assets/js/pwa-install-prompt.js',
  './assets/css/physchem-bench-identity-v1.css?v=20261223-mobile-rack-height-v1',
  './assets/css/physchem-bench-identity-v1.css',
  './assets/js/physchem-bench-identity-v1.js?v=20261216-bench-deep-v2',
  './assets/js/physchem-bench-identity-v1.js',
  './assets/js/uncertainty-budget-v1.js?v=20261229-correlation-ui-v2',
  './assets/js/uncertainty-budget-format-v1.js',
  './src/domain/uncertainty.js'
];

const STATIC_ASSET_PATH = /\.(?:css|js|mjs|svg|png|webp|ico|woff2?|webmanifest)$/i;

function isCacheableStaticRequest(request) {
  if (request.method !== 'GET') return false;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return false;
  if (url.pathname === '/api' || url.pathname.startsWith('/api/')) return false;
  if (request.headers && request.headers.has('authorization')) return false;
  return STATIC_ASSET_PATH.test(url.pathname);
}

function isPublicCacheableResponse(response) {
  if (!response || !response.ok) return false;
  const cacheControl = response.headers.get('Cache-Control') || '';
  if (/(?:private|no-store|no-cache)/i.test(cacheControl)) return false;
  const contentType = response.headers.get('Content-Type') || '';
  return /(?:text\/(?:css|javascript)|application\/(?:javascript|manifest\+json)|image\/|font\/)/i.test(contentType);
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() => caches.match('./index.html', { ignoreSearch: true }))
    );
    return;
  }
  if (!isCacheableStaticRequest(request)) return;

  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (isPublicCacheableResponse(response)) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});
