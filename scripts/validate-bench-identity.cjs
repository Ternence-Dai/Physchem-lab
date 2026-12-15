'use strict';
// Bench identity shell guard (2026-12-15): the full-screen experiment
// bench (instrument rail + rack drawer + dock + notebook slide-over)
// must stay wired, cached under the bumped generation, and must never
// take over the overview scope or the experiment catalogue.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const read = path => fs.readFileSync(path, 'utf8');

const html = read('index.html');
const css = read('assets/css/physchem-bench-identity-v1.css');
const js = read('assets/js/physchem-bench-identity-v1.js');
const worker = read('service-worker.js');
const verify = read('scripts/verify.cjs');

assert.ok(html.includes('physchem-bench-identity-v1.css?v=20261215-bench-identity-v1'),
  'bench identity stylesheet must load versioned');
assert.match(html, /physchem-bench-identity-v1\.css[^"']*["'][^>]*>\s*<\/head>/s,
  'bench identity layer must be the final stylesheet');
assert.ok(html.includes('physchem-bench-identity-v1.js?v=20261215-bench-identity-v1'),
  'bench identity script must load versioned');
assert.ok(worker.includes("const CACHE = 'physchem-v13'"),
  'service worker cache must be bumped to physchem-v13');
assert.ok(worker.includes('./assets/css/physchem-bench-identity-v1.css?v=20261215-bench-identity-v1') &&
  worker.includes('./assets/js/physchem-bench-identity-v1.js?v=20261215-bench-identity-v1'),
  'offline shell must precache the bench identity assets');
assert.ok(verify.includes("'validate-bench-identity.cjs'"),
  'bench identity validator must be wired into verify');

for (const token of ['pc-rail', 'pc-rack-collapsed', 'pc-dock-closed', 'pc-notebook-open',
  'data-pc-view', '模型模拟 · 非实测数据', '未记录']) {
  assert.ok(js.includes(token) || css.includes(token), 'bench shell token missing: ' + token);
}
for (const label of ['实验架', '实验台', '仪器坞', '笔记本']) {
  assert.ok(js.includes(label), 'rail label missing: ' + label);
}
// Scope guard: the shell reads view state, it never shows or hides the
// overview-only sections itself.
assert.ok(!/#multichannel|#blackbody3d/.test(css),
  'bench CSS must not restyle the overview-only sections');
assert.ok(!/multichannel|blackbody3d/.test(js.replace(/four-channel panel[\s\S]*?o4\)/, '')),
  'bench JS must not manipulate the overview-only sections');
assert.ok(css.includes('prefers-reduced-motion:reduce'),
  'bench shell must respect reduced motion');
assert.ok(css.includes('visibility:hidden') && css.includes('pc-notebook-open'),
  'notebook slide-over must be hidden (not just off-screen) when closed');

console.log('PhysChem bench identity shell checks passed.');
