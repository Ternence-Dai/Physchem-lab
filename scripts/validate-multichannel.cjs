'use strict';
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
// The ch12 curve function calls the shared domain solver through
// window.PHYS_DOMAIN, as it does in the browser. Provide the real solver
// module in the sandbox (same pattern as scripts/validate-experiments.cjs).
const domain = require('../src/domain/index.js');

const CHANNEL_IDS = ['e3', 'ch12', 'o12', 'k6'];
const NON_QUALIFYING_IDS = ['pt1', 'pt2', 'pt3', 'pt4', 'pt5', 'pt6', 'pt7', 'pt8', 'p4', 'p6', 'p8'];
// Electrochemistry-workstation technique names. The repository holds no such
// content, so no channel title may carry them. The check scopes to the
// channel table and the page sections — explanatory comments elsewhere may
// name what is deliberately not used.
const FORBIDDEN_TITLES = ['阻抗谱', '循环伏安', '恒电流', 'Tafel', '塔菲尔', '伏安法'];

const panel = fs.readFileSync('assets/js/multichannel-panel.js', 'utf8');
const surface = fs.readFileSync('assets/js/blackbody-surface.js', 'utf8');
const css = fs.readFileSync('assets/css/multichannel-panel.css', 'utf8');
const pageHtml = fs.readFileSync('index.html', 'utf8');
const worker = fs.readFileSync('service-worker.js', 'utf8');

// 1. The channel table lists exactly the four audited experiments, in order.
const tableMatch = panel.match(/var CHANNELS = \[([\s\S]*?)\];/);
assert.ok(tableMatch, 'multichannel panel must declare a CHANNELS table');
const tableIds = [...tableMatch[1].matchAll(/id:\s*'([^']+)'/g)].map((m) => m[1]);
assert.deepEqual(tableIds, CHANNEL_IDS, 'channel table must list exactly e3, ch12, o12, k6');
for (const term of FORBIDDEN_TITLES) {
  assert.ok(!tableMatch[1].includes(term), 'channel table must not use the title: ' + term);
  assert.ok(!pageHtml.includes(term), 'page must not use the channel title: ' + term);
}

// 2. Every channel resolves to a real curve model in the catalogue, and
// none is one of the 11 audited non-qualifying experiments.
const catalogue = fs.readFileSync('assets/js/experiment-catalogue.js', 'utf8');
const runtimeModels = [];
const runtimeContext = {
  window: { EXP: runtimeModels, PHYS_DOMAIN: domain, PHYS_DRAW: { clamp() {}, roundedRect() {}, pill() {}, label() {}, spring() {}, perimeterPoint() {} } },
  EXP: runtimeModels,
  P: (key, label, min, max, step, value, unit) => ({ key, label, min, max, step, value, unit: unit || '' }),
  F: (value, digits = 2) => Number(value).toFixed(digits),
  mkCurve: (model) => ({ id: model.id, name: model.name, cat: model.cat, params: model.p, curve: typeof model.draw === 'function' ? null : model }),
  mkMotion: (model) => ({ id: model.id, name: model.name, cat: model.cat }),
  mkPart: (model) => ({ id: model.id, name: model.name, cat: model.cat }),
  Math, Number, isFinite
};
vm.runInNewContext(catalogue, runtimeContext, { timeout: 2000 });
assert.equal(runtimeModels.length, 108, 'catalogue must still register 108 experiments');
for (const id of CHANNEL_IDS) {
  assert.ok(!NON_QUALIFYING_IDS.includes(id), 'channel must not be a non-qualifying experiment: ' + id);
  const model = runtimeModels.find((m) => m.id === id);
  assert.ok(model, 'channel experiment must exist in the catalogue: ' + id);
  assert.ok(model.curve && typeof model.curve.fn === 'function', 'channel must be a curve model with a sampling function: ' + id);
  assert.ok(Array.isArray(model.curve.xR) && model.curve.xR.length === 2, 'channel must declare an x range: ' + id);
  assert.ok(Array.isArray(model.curve.yR) && model.curve.yR.length === 2, 'channel must declare a y range: ' + id);
  const params = Object.fromEntries((model.params || []).map((item) => [item.key, item.value]));
  const mid = (model.curve.xR[0] + model.curve.xR[1]) / 2;
  assert.equal(typeof model.curve.fn(params, mid, 0), 'number', 'channel must sample a numeric value at its range midpoint: ' + id);
}

// 3. The 3D surface grid peaks must track Wien's law (same extraction as
// scripts/validate-blackbody.cjs, same pinned peaks as the audit).
const o4Section = catalogue.slice(catalogue.indexOf("id:'o4'"));
const fnMatch = o4Section.match(/fn:function\(p,x\)\{[\s\S]*?\n \},/);
assert.ok(fnMatch, 'o4 spectrum function must be extractable');
const spectrumFn = new Function('return (' + fnMatch[0].slice(3, -1) + ')')();
const WIEN = 2.897771955e-3;
for (const [tempK, expectedNm] of [[2000, 1449], [3000, 966], [5000, 580], [8000, 362]]) {
  let bestLambda = 0, bestValue = -Infinity;
  for (let lambda = 1; lambda <= 3000; lambda += 5) {
    const value = spectrumFn({ T: tempK }, lambda);
    if (value > bestValue) { bestValue = value; bestLambda = lambda; }
  }
  assert.ok(Math.abs(bestLambda - expectedNm) <= 5,
    `surface grid peak at ${tempK} K must be within 5 nm of Wien (${expectedNm} nm), got ${bestLambda} nm`);
  assert.ok(Math.abs(bestLambda - WIEN / tempK * 1e9) <= 5,
    `surface grid peak at ${tempK} K must match the Wien constant, got ${bestLambda} nm`);
}
assert.ok(surface.includes('2.897771955e-3'), 'surface module must use the same Wien constant as o4');

// 4. No CDN and no new network dependency in the new files.
for (const [name, source] of [['multichannel-panel.js', panel], ['blackbody-surface.js', surface], ['multichannel-panel.css', css]]) {
  assert.doesNotMatch(source, /https?:\/\//, name + ' must not reference any CDN or remote URL');
}
assert.ok(!surface.includes('echarts-gl') && !panel.includes('echarts-gl'),
  'the 3D surface must not depend on the unverified echarts-gl extension');

// 5. Page wiring: two sections, script tags after the catalogue, CSS link.
assert.ok(pageHtml.includes('id="multichannel"'), 'page must mount the four-channel section');
assert.ok(pageHtml.includes('id="blackbody3d"'), 'page must mount the blackbody surface section');
assert.ok(pageHtml.includes('id="bb3d"'), 'page must mount the 3D canvas');
assert.ok(pageHtml.includes('id="bb3dReset"'), 'page must mount the view-reset button');
const catalogueTag = pageHtml.indexOf('assets/js/experiment-catalogue.js');
const panelTag = pageHtml.indexOf('assets/js/multichannel-panel.js');
const surfaceTag = pageHtml.indexOf('assets/js/blackbody-surface.js');
assert.ok(catalogueTag !== -1 && panelTag > catalogueTag && surfaceTag > catalogueTag,
  'the new panel scripts must load after the experiment catalogue');
assert.ok(pageHtml.includes('assets/css/multichannel-panel.css?v=20261216-channel-legend-v1'),
  'page must load the multichannel stylesheet');

// 6. Offline shell: the three new files must be precached (same cache
// generation — the cache name stays physchem-v11, pinned elsewhere).
for (const file of ['./assets/js/multichannel-panel.js', './assets/js/blackbody-surface.js', './assets/css/multichannel-panel.css']) {
  assert.ok(worker.includes("'" + file + "'"), 'service worker must precache ' + file);
}

// 7. Child-demo mode is untouched by the new panels.
const primaryZone = fs.readFileSync('primary-zone.html', 'utf8');
const primaryDemos = fs.readFileSync('assets/js/primary-demos.js', 'utf8');
for (const token of ['multichannel', 'blackbody-surface', 'mc-ch', 'bb3d']) {
  assert.ok(!primaryZone.includes(token), 'child-demo page must not reference the new panels: ' + token);
  assert.ok(!primaryDemos.includes(token), 'child-demo data must not reference the new panels: ' + token);
}

// 8. Overview scoping (2026-12-11 fix): the two sections belong only to the
// lab overview. The app used to have no overview view at all — both sections
// sat in the shared <main> scroll column and selectExp never hid them, so
// every experiment view showed them. Now the overview exists, experiment
// views hide both sections, and only o4 (whose data the surface is) keeps
// the surface on its own view.
const legacyApp = fs.readFileSync('assets/js/legacy-app.js', 'utf8');
assert.ok(pageHtml.includes('id="homeButton"'), 'sidebar must offer a 实验室总览 entry point');
assert.ok(pageHtml.includes('id="experimentPanels"'), 'experiment control section must be addressable for scoping');
assert.ok(pageHtml.includes('id="labNotebook"'), 'notebook section must be addressable for scoping');
assert.ok(legacyApp.includes('function showOverview()'), 'legacy-app must define the overview view');
assert.ok(legacyApp.includes('function syncHomeSections()'), 'legacy-app must define the home-section scope switch');
const syncFn = legacyApp.slice(legacyApp.indexOf('function syncHomeSections()'));
assert.ok(syncFn.includes("mc.style.display=overviewMode?'':'none'"),
  'four-channel panel must be visible only in overview mode');
assert.ok(syncFn.includes("bb.style.display=(overviewMode||(cur&&cur.id==='o4'))?'':'none'"),
  'blackbody surface must be visible in overview mode and on o4, nowhere else');
assert.ok(syncFn.includes("sim.style.display=overviewMode?'none':''"),
  'overview must hide the experiment simulation section');
const selectExpFn = legacyApp.slice(legacyApp.indexOf('function selectExp(id)'));
assert.ok(selectExpFn.includes('overviewMode=false'), 'selecting an experiment must leave overview mode');
assert.ok(selectExpFn.includes('syncHomeSections()'), 'selecting an experiment must apply the scope');
assert.ok(legacyApp.includes('if(initialId)selectExp(initialId);else showOverview();'),
  'plain load must open the overview; only a #exp= deep link opens an experiment');
assert.ok(!/return 'p1';/.test(legacyApp.slice(legacyApp.indexOf('function initialExperimentId()'), legacyApp.indexOf('function initialExperimentId()') + 400)),
  'no deep link must no longer default to p1');
assert.ok(!primaryZone.includes('homeButton'), 'child-demo page must not gain the overview entry point');

console.log('Multi-channel panel and blackbody surface checks passed.');
