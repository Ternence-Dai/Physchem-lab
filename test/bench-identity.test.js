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

test('shell is wired, cached at v13 and keeps the simulation label', () => {
  assert.ok(html.includes('physchem-bench-identity-v1.css?v=20261215-bench-identity-v1'));
  assert.ok(html.includes('physchem-bench-identity-v1.js?v=20261215-bench-identity-v1'));
  assert.ok(worker.includes("const CACHE = 'physchem-v13'"));
  assert.ok(source.includes('模型模拟 · 非实测数据'));
  assert.ok(html.includes('模型模拟 · 非实测数据'), 'existing disclaimer labels stay');
});

test('bench CSS never restyles the overview-only sections', () => {
  assert.ok(!/#multichannel|#blackbody3d/.test(css));
  assert.ok(css.includes('pc-rack-collapsed') && css.includes('pc-notebook-open'));
  assert.ok(/@media\(max-width:760px\)[\s\S]*translateY\(105%\)/.test(css),
    'narrow screens turn the rack into a bottom drawer');
});
