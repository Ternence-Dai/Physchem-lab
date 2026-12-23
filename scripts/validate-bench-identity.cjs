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

assert.ok(html.includes('physchem-bench-identity-v1.css?v=20261223-mobile-rack-height-v1'),
  'bench identity stylesheet must load versioned');
assert.match(html, /physchem-bench-identity-v1\.css[^"']*["'][^>]*>\s*<\/head>/s,
  'bench identity layer must be the final stylesheet');
assert.ok(html.includes('physchem-bench-identity-v1.js?v=20261216-bench-deep-v2'),
  'bench identity script must load versioned');
assert.ok(worker.includes("const CACHE = 'physchem-v22'"),
  'service worker cache must be bumped to physchem-v15');
assert.ok(worker.includes('./assets/css/physchem-bench-identity-v1.css?v=20261223-mobile-rack-height-v1') &&
  worker.includes('./assets/js/physchem-bench-identity-v1.js?v=20261216-bench-deep-v2'),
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
assert.ok(css.includes('height:min(78dvh,680px)!important;'),
  'mobile experiment rack must leave enough vertical space for complete catalogue rows');
assert.ok(css.includes('pc-rack-collapsed #experimentSidebar'),
  'mobile experiment rack must have an explicit collapsed state');
assert.ok(css.includes('visibility:hidden') && css.includes('pc-notebook-open'),
  'notebook slide-over must be hidden (not just off-screen) when closed');

// 2026-12-16 bench deepening: step guide, right action column and
// apparatus strip must stay wired, and the action column must proxy
// the existing header controls instead of owning experiment state.
for (const token of ['pc-steps', 'pc-actions', 'pc-apparatus', 'stepState',
  'ACTION_DEFS', 'STEP_DEFS', '记录观察', '选实验', '调变量', '观察曲线与读数',
  '记录与存档']) {
  assert.ok(js.includes(token) || css.includes(token), 'bench deepening token missing: ' + token);
}
for (const proxy of ["proxy: 'bp'", "proxy: 'br2'", "proxy: 'bs'", "proxy: 'bd'"]) {
  assert.ok(js.includes(proxy), 'action column must proxy existing control: ' + proxy);
}
assert.ok(js.includes('button.disabled = view !== \'experiment\''),
  'rail dock/notebook must be honestly disabled in the overview');
assert.ok(css.includes('.pc-actions{') && css.includes('position:absolute'),
  'action column must sit on the bench face');
assert.ok(worker.includes('./assets/js/legacy-app.js?v=20261222-bench-dock-stack-v1') &&
  worker.includes('./assets/js/multichannel-panel.js?v=20261222-bench-dock-stack-v1'),
  'offline shell must precache the versioned deepening assets');

console.log('PhysChem bench identity shell checks passed.');
