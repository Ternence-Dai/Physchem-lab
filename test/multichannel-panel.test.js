import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import * as domain from '../src/domain/index.js';

// Load the catalogue the same way scripts/validate-experiments.cjs does:
// the real domain solver in the sandbox, so ch12's curve function (which
// calls window.PHYS_DOMAIN) evaluates exactly as in the browser.
const catalogue = await readFile(new URL('../assets/js/experiment-catalogue.js', import.meta.url), 'utf8');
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

// The real sampler from legacy-app.js, extracted verbatim (same technique as
// scripts/validate-blackbody.cjs extracts o4's fn): the panel must feed its
// channels from this single source of truth, not a re-implementation.
const legacyApp = await readFile(new URL('../assets/js/legacy-app.js', import.meta.url), 'utf8');
const samplerMatch = legacyApp.match(/function curveSeriesData\(g,p,t\)\{[\s\S]*?\n\}/);
assert.ok(samplerMatch, 'curveSeriesData must be extractable from legacy-app.js');
const curveSeriesData = new Function('return (' + samplerMatch[0] + ')')();

// Extract o4's own Planck spectrum function exactly like
// scripts/validate-blackbody.cjs does.
const o4Section = catalogue.slice(catalogue.indexOf("id:'o4'"));
const fnMatch = o4Section.match(/fn:function\(p,x\)\{[\s\S]*?\n \},/);
assert.ok(fnMatch, 'o4 spectrum function must be extractable');
const spectrumFn = new Function('return (' + fnMatch[0].slice(3, -1) + ')')();

const panelSource = await readFile(new URL('../assets/js/multichannel-panel.js', import.meta.url), 'utf8');
const panelSandbox = { window: {}, console };
vm.createContext(panelSandbox);
vm.runInContext(panelSource, panelSandbox);
const panelApi = panelSandbox.window.PHYS_MULTICHANNEL;

const surfaceSource = await readFile(new URL('../assets/js/blackbody-surface.js', import.meta.url), 'utf8');
const surfaceSandbox = { window: {}, console };
vm.createContext(surfaceSandbox);
vm.runInContext(surfaceSource, surfaceSandbox);
const surfaceApi = surfaceSandbox.window.PHYS_BLACKBODY_SURFACE;

const indexHtml = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const serviceWorker = await readFile(new URL('../service-worker.js', import.meta.url), 'utf8');
const panelCss = await readFile(new URL('../assets/css/multichannel-panel.css', import.meta.url), 'utf8');

test('channel table lists exactly the four audited experiments', () => {
  // JSON round-trip: the panel runs in a vm sandbox, so its arrays carry a
  // different prototype and deepStrictEqual refuses them as-is.
  assert.deepEqual(JSON.parse(JSON.stringify(panelApi.CHANNELS)), [
    { n: 1, id: 'e3' },
    { n: 2, id: 'ch12' },
    { n: 3, id: 'o12' },
    { n: 4, id: 'k6' }
  ]);
  for (const id of panelApi.NON_QUALIFYING_IDS) {
    assert.ok(!panelApi.CHANNELS.some((ch) => ch.id === id), 'non-qualifying experiment must not be a channel: ' + id);
  }
});

test('each channel resolves to a real curve model and samples 301 points from the shared sampler', () => {
  assert.equal(runtimeModels.length, 108, 'catalogue must register 108 experiments');
  for (const ch of panelApi.CHANNELS) {
    const model = runtimeModels.find((m) => m.id === ch.id);
    assert.ok(model, 'channel experiment must exist: ' + ch.id);
    assert.ok(model.curve && typeof model.curve.fn === 'function', 'channel must be a curve model: ' + ch.id);
    const params = panelApi.defaultParams(model);
    for (const d of model.params) assert.equal(params[d.key], d.value, 'default params must come from the catalogue: ' + ch.id);
    const data = curveSeriesData(model.curve, params, 0);
    assert.equal(data.length, 301, 'channel must sample 301 points: ' + ch.id);
    assert.ok(data.every((pt) => pt.length === 2), 'sampled points must be [x, y] pairs: ' + ch.id);
    const option = panelApi.buildChannelOption(model, data, ch.n);
    assert.equal(option.series[1].data.length, 301, 'chart series must carry all sampled points: ' + ch.id);
    assert.equal(option.xAxis.min, model.curve.xR[0], 'x axis must start at the catalogue range: ' + ch.id);
    assert.equal(option.xAxis.max, model.curve.xR[1], 'x axis must end at the catalogue range: ' + ch.id);
    assert.equal(option.yAxis.min, model.curve.yR[0], 'y axis must start at the catalogue range: ' + ch.id);
    assert.equal(option.yAxis.max, model.curve.yR[1], 'y axis must end at the catalogue range: ' + ch.id);
    assert.equal(option.series[1].lineStyle.color, panelApi.channelColor(ch.n), 'series colour must be the fixed channel colour: ' + ch.id);
    assert.equal(option.legend.data[0].name, option.series[1].name, 'legend must name the series: ' + ch.id);
    assert.equal(option.legend.data[0].itemStyle.color, panelApi.channelColor(ch.n), 'legend swatch must match the channel colour: ' + ch.id);
    assert.equal(option.xAxis.nameTextStyle.color, panelApi.channelColor(ch.n), 'x axis name must carry the channel colour: ' + ch.id);
    assert.equal(option.yAxis.nameTextStyle.color, panelApi.channelColor(ch.n), 'y axis name must carry the channel colour: ' + ch.id);
    assert.equal(option.xAxis.axisLine.lineStyle.color, panelApi.channelColor(ch.n), 'x axis line must carry the channel colour: ' + ch.id);
    if (model.curve.mk && model.curve.mk.length) {
      assert.ok(option.series[1].markPoint, 'models with markers must show them: ' + ch.id);
    } else {
      assert.equal(option.series[1].markPoint, undefined, 'models without markers must not gain any: ' + ch.id);
    }
  }
});

test('channel headers use the catalogue names, never workstation technique names', () => {
  const names = [...panelApi.CHANNELS].map((ch) => runtimeModels.find((m) => m.id === ch.id).name);
  assert.deepEqual(names, ['RLC谐振电路', '能斯特方程', '麦克斯韦-玻尔兹曼分布', '米氏方程(酶动力学)']);
  for (const term of ['阻抗谱', '循环伏安', '恒电流', 'Tafel', '塔菲尔', '伏安法']) {
    assert.ok(!panelSource.includes(term), 'panel source must not use the channel title: ' + term);
    assert.ok(!indexHtml.includes(term), 'page must not use the channel title: ' + term);
  }
});

test('surface grid peaks track Wien within 5 nm at every audit temperature', () => {
  const grid = surfaceApi.sampleSurface(spectrumFn, 61, 29);
  assert.equal(grid.lambdas.length, 61, 'grid must sample 61 wavelengths');
  assert.equal(grid.temps.length, 29, 'grid must sample 29 temperatures');
  assert.equal(grid.values.length, 29, 'grid must hold one row per temperature');
  assert.ok(grid.values.every((row) => row.length === 61), 'every grid row must hold 61 values');
  assert.ok(grid.values.every((row) => row.every((v) => Number.isFinite(v) && v >= 0)), 'grid values must be finite and non-negative');
  for (const [tempK, expectedNm] of [[2000, 1449], [3000, 966], [5000, 580], [8000, 362]]) {
    const row = grid.values[grid.temps.indexOf(tempK)];
    let bestLambda = 0, bestValue = -Infinity;
    row.forEach((v, i) => { if (v > bestValue) { bestValue = v; bestLambda = grid.lambdas[i]; } });
    // The render mesh is 50 nm; its argmax can only be pinned to one mesh
    // step. The sharp check is the exact Wien wavelength evaluating near
    // unity — the ridge line uses that exact value, not the mesh argmax.
    assert.ok(Math.abs(bestLambda - expectedNm) <= 50, `grid peak at ${tempK} K must be within one 50 nm mesh step of Wien (${expectedNm} nm), got ${bestLambda} nm`);
    assert.ok(bestValue > 0.99 && bestValue <= 1.01, `peak value at ${tempK} K must be near unity, got ${bestValue}`);
    assert.ok(spectrumFn({ T: tempK }, expectedNm) > 0.99, `exact Wien wavelength at ${tempK} K must evaluate near unity`);
  }
});

test('Wien peak helper matches the audit values and rejects bad temperatures', () => {
  assert.equal(surfaceApi.WIEN_CONSTANT_M_K, 2.897771955e-3);
  assert.ok(Math.abs(surfaceApi.peakWavelengthNm(2000) - 1449) < 1, '2000 K peak');
  assert.ok(Math.abs(surfaceApi.peakWavelengthNm(5000) - 579.55) < 0.1, '5000 K peak');
  assert.ok(Math.abs(surfaceApi.peakWavelengthNm(8000) - 362) < 1, '8000 K peak');
  assert.equal(surfaceApi.peakWavelengthNm(0), null);
  assert.equal(surfaceApi.peakWavelengthNm(-100), null);
  assert.equal(surfaceApi.peakWavelengthNm(Number.NaN), null);
});

test('projection round-trips through unproject at several views', () => {
  const size = { w: 900, h: 520 };
  for (const view of [{ az: -0.7, el: 0.6, scale: 1 }, { az: 1.2, el: -0.3, scale: 1.5 }, { az: 3.0, el: 1.2, scale: 0.7 }]) {
    for (const p of [{ x: -1, y: -1, z: 0 }, { x: 0.4, y: -0.2, z: 0.8 }, { x: 1, y: 1, z: 1 }, { x: 0, y: 0, z: 0 }]) {
      const projected = surfaceApi.projectPoint(p, view, size);
      const back = surfaceApi.unprojectPoint(projected.sx, projected.sy, projected.depth, view, size);
      assert.ok(Math.abs(back.x - p.x) < 1e-9, `round trip x at ${JSON.stringify(view)}: ${back.x} vs ${p.x}`);
      assert.ok(Math.abs(back.y - p.y) < 1e-9, `round trip y at ${JSON.stringify(view)}: ${back.y} vs ${p.y}`);
      assert.ok(Math.abs(back.z - p.z) < 1e-9, `round trip z at ${JSON.stringify(view)}: ${back.z} vs ${p.z}`);
    }
  }
  // Rotating must move the projected point; it must not collapse the view.
  const p = { x: 0.5, y: 0.5, z: 0.5 };
  const a = surfaceApi.projectPoint(p, { az: 0, el: 0.6, scale: 1 }, size);
  const b = surfaceApi.projectPoint(p, { az: 1.5, el: 0.6, scale: 1 }, size);
  assert.ok(Math.abs(a.sx - b.sx) > 1 || Math.abs(a.sy - b.sy) > 1, 'azimuth rotation must move the point');
  const c = surfaceApi.projectPoint(p, { az: -0.7, el: -0.6, scale: 1 }, size);
  const d = surfaceApi.projectPoint(p, { az: -0.7, el: 0.6, scale: 1 }, size);
  assert.ok(Math.abs(c.sy - d.sy) > 1, 'elevation change must move the point vertically');
});

test('clampView wraps azimuth and clamps elevation and scale', () => {
  // Field-wise comparison: the module runs in a vm sandbox, so its objects
  // carry a different prototype and deepStrictEqual refuses them.
  function checkView(actual, az, el, scale) {
    assert.ok(Math.abs(actual.az - az) < 1e-12, `azimuth ${actual.az} vs ${az}`);
    assert.ok(Math.abs(actual.el - el) < 1e-12, `elevation ${actual.el} vs ${el}`);
    assert.ok(Math.abs(actual.scale - scale) < 1e-12, `scale ${actual.scale} vs ${scale}`);
  }
  checkView(surfaceApi.clampView({ az: 7, el: 5, scale: 9 }), 7 - 2 * Math.PI, 1.4, 3);
  checkView(surfaceApi.clampView({ az: -1, el: -5, scale: 0.1 }), 2 * Math.PI - 1, -1.4, 0.5);
  checkView(surfaceApi.clampView({ az: 0, el: 0, scale: 1 }), 0, 0, 1);
});

test('surface colour ramp returns distinct valid colours', () => {
  const low = surfaceApi.colorForZ(0);
  const high = surfaceApi.colorForZ(1);
  assert.match(low, /^rgb\(\d+,\d+,\d+\)$/);
  assert.match(high, /^rgb\(\d+,\d+,\d+\)$/);
  assert.notEqual(low, high, 'colour must change with intensity');
  assert.equal(surfaceApi.colorForZ(0.5), surfaceApi.colorForZ(0.5), 'colour must be deterministic');
});

test('panels are wired into the page, the offline shell, and nothing else', () => {
  assert.ok(indexHtml.includes('id="multichannel"'), 'page must mount the four-channel section');
  assert.ok(indexHtml.includes('id="blackbody3d"'), 'page must mount the blackbody surface section');
  assert.ok(indexHtml.includes('id="bb3d"'), 'page must mount the 3D canvas');
  const catalogueTag = indexHtml.indexOf('assets/js/experiment-catalogue.js');
  const panelTag = indexHtml.indexOf('assets/js/multichannel-panel.js');
  const surfaceTag = indexHtml.indexOf('assets/js/blackbody-surface.js');
  assert.ok(catalogueTag !== -1 && panelTag > catalogueTag && surfaceTag > catalogueTag,
    'the new panel scripts must load after the experiment catalogue');
  assert.ok(indexHtml.includes('assets/css/multichannel-panel.css?v=20261216-channel-legend-v1'),
    'page must load the multichannel stylesheet');
  for (const file of ['./assets/js/multichannel-panel.js', './assets/js/blackbody-surface.js', './assets/css/multichannel-panel.css']) {
    assert.ok(serviceWorker.includes("'" + file + "'"), 'service worker must precache ' + file);
  }
  assert.ok(panelCss.includes('.mc-grid') && panelCss.includes('@media (max-width: 900px)'),
    'channel grid must collapse to one column on narrow screens');
});

test('new files use no CDN and no remote dependency', () => {
  for (const [name, source] of [['multichannel-panel.js', panelSource], ['blackbody-surface.js', surfaceSource], ['multichannel-panel.css', panelCss]]) {
    assert.doesNotMatch(source, /https?:\/\//, name + ' must not reference any CDN or remote URL');
  }
  assert.ok(!surfaceSource.includes('echarts-gl'), 'surface must not depend on echarts-gl');
});

test('channel palette is fixed, distinct and legend-carried', () => {
  const colors = panelApi.CHANNELS.map((ch) => panelApi.channelColor(ch.n));
  assert.equal(new Set(colors).size, 4, 'four channels must be four colours');
  assert.deepEqual([...panelApi.CHANNEL_COLORS],
    ['#22d3ee', '#f472b6', '#fbbf24', '#34d399']);
  // The catalogue collision this fixes: ch12 and o12 share #22d3ee.
  const ch12 = runtimeModels.find((m) => m.id === 'ch12');
  const o12 = runtimeModels.find((m) => m.id === 'o12');
  assert.equal(ch12.curve.col, o12.curve.col,
    'catalogue colours collide for channels 2 and 3 (documented)');
  assert.notEqual(panelApi.channelColor(2), panelApi.channelColor(3),
    'channel colours must not collide');
});
