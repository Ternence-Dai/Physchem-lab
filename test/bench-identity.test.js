import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

// Bench identity shell (2026-12-15): rail / rack / dock / notebook
// over the existing bench. The shell only reads the view state that
// syncHomeSections owns; it must not move the overview scope.
const source = await readFile(new URL('../assets/js/physchem-bench-identity-v1.js', import.meta.url), 'utf8');
const css = await readFile(new URL('../assets/css/physchem-bench-identity-v1.css', import.meta.url), 'utf8');
const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const worker = await readFile(new URL('../service-worker.js', import.meta.url), 'utf8');

function loadApi() {
  const sandbox = { console, module: { exports: {} } };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(source, sandbox, { timeout: 2000 });
  return sandbox.module.exports;
}

test('viewState mirrors the syncHomeSections display contract', () => {
  const api = loadApi();
  assert.equal(api.viewState('none'), 'overview');
  assert.equal(api.viewState(''), 'experiment');
  assert.equal(api.viewState(undefined), 'experiment');
});

test('rail exposes rack, bench, dock and notebook in order', () => {
  const api = loadApi();
  assert.equal(api.RAIL_ACTIONS.map(a => a.id).join(','), 'rack,bench,dock,notebook');
  assert.equal(api.RAIL_ACTIONS.map(a => a.code).join(','), 'RACK,BENCH,DOCK,NOTEBOOK');
  assert.equal(api.nextToggleState(true), false);
  assert.equal(api.nextToggleState(false), true);
});

test('shell is wired to the current mobile rack assets and keeps the simulation label', () => {
  assert.ok(html.includes('physchem-bench-identity-v1.css?v=20261223-mobile-rack-height-v1'));
  assert.ok(html.includes('physchem-bench-identity-v1.js?v=20261216-bench-deep-v2'));
  assert.ok(worker.includes("const CACHE = 'physchem-v22'"));
  assert.ok(worker.includes('./assets/css/physchem-bench-identity-v1.css?v=20261223-mobile-rack-height-v1'));
  assert.ok(source.includes('模型模拟 · 非实测数据'));
  assert.ok(html.includes('模型模拟 · 非实测数据'), 'existing disclaimer labels stay');
  assert.ok(css.includes('height:min(78dvh,680px)!important;'),
    'mobile rack must allocate enough height to reveal catalogue items');
});

test('bench CSS never restyles the overview-only sections', () => {
  assert.ok(!/#multichannel|#blackbody3d/.test(css));
  assert.ok(css.includes('pc-rack-collapsed') && css.includes('pc-notebook-open'));
  assert.ok(/@media\(max-width:760px\)[\s\S]*translateY\(105%\)/.test(css),
    'narrow screens turn the rack into a bottom drawer');
});

test('stepState walks pick -> adjust -> observe -> record', () => {
  const api = loadApi();
  assert.equal(api.stepState('overview', false, false), 1);
  assert.equal(api.stepState('overview', true, true), 1);
  assert.equal(api.stepState('experiment', false, false), 2);
  assert.equal(api.stepState('experiment', true, false), 3);
  assert.equal(api.stepState('experiment', true, true), 4);
  assert.equal(api.STEP_DEFS.map(s => s.label).join(','),
    '选实验,调变量,观察曲线与读数,记录与存档');
});

test('action column proxies existing header controls, owns no state', () => {
  const api = loadApi();
  assert.equal(api.ACTION_DEFS.map(a => a.id).join(','),
    'pause,reset,record,save,archive');
  assert.equal(api.ACTION_DEFS.map(a => a.proxy).join(','),
    'bp,br2,,bs,bd');
  assert.ok(source.includes('target.click()'),
    'actions must click the existing controls');
  assert.ok(source.includes("button.disabled = view !== 'experiment'"),
    'overview must disable dock/notebook instead of dead clicks');
  assert.ok(css.includes('.pc-actions') && css.includes('.pc-steps') &&
    css.includes('.pc-apparatus'), 'deepening layers must be styled');
});

test('notebook textarea is dark on the bench despite the ID-level white rule', () => {
  // experiment-notebook-v9 paints #experimentNote #fff with an ID
  // selector; the bench sheet must answer at ID specificity or the
  // notebook input stays a white box on the dark bench (Dai screenshot
  // 2026-12-16).
  assert.match(css, /\.pc-bench #experimentNote\{\s*background:#10141a/);
  assert.match(css, /\.pc-bench #experimentNote::placeholder/);
});


test('bench rack width and main workspace share the same reference rail edge', () => {
  assert.match(css, /--pc-rack-w:296px/);
  assert.match(css, /#main-content/);
});
