import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

// Scope pin for the 2026-12-11 fix: the four-channel panel and the blackbody
// 3D surface belong ONLY to the lab overview — never inside a single
// experiment view. (Before the fix both sections were static siblings of the
// simulation inside the one shared <main> scroll column, selectExp never
// touched them, and no overview view existed at all, so every experiment
// view showed them.) The one exception: the surface is o4's own data, so it
// also renders on o4's own experiment view.
const legacyApp = await readFile(new URL('../assets/js/legacy-app.js', import.meta.url), 'utf8');
const indexHtml = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const panelSource = await readFile(new URL('../assets/js/multichannel-panel.js', import.meta.url), 'utf8');
const instrumentWorkbenchCss = await readFile(new URL('../assets/css/instrument-workbench-v3.css', import.meta.url), 'utf8');
const serviceWorker = await readFile(new URL('../service-worker.js', import.meta.url), 'utf8');

function extractFunction(source, name) {
  const match = source.match(new RegExp('function ' + name + '\\(\\)\\{[\\s\\S]*?\\n\\}'));
  assert.ok(match, name + ' must be extractable from legacy-app.js');
  return match[0];
}

const syncFn = extractFunction(legacyApp, 'syncHomeSections');
const initialIdFn = extractFunction(legacyApp, 'initialExperimentId');

// Run the real syncHomeSections against a fake document and read back the
// display state for each view mode. The function only touches E(),
// overviewMode, cur, setTimeout and window — all stubbed here.
function runSync(overviewMode, curId) {
  const script = `
    var elements = {
      multichannel: { style: { display: '' } },
      blackbody3d: { style: { display: '' } },
      sw: { style: { display: '' } },
      experimentPanels: { style: { display: '' } },
      labNotebook: { style: { display: '' } }
    };
    var document = { getElementById: function (id) { return elements[id] || null; } };
    var window = {};
    function E(i) { return document.getElementById(i); }
    function setTimeout(fn, ms) {}
    var overviewMode = ${overviewMode};
    var cur = ${curId === null ? 'null' : `{ id: '${curId}' }`};
    ${syncFn}
    syncHomeSections();
    JSON.stringify({
      multichannel: elements.multichannel.style.display,
      blackbody3d: elements.blackbody3d.style.display,
      sw: elements.sw.style.display,
      experimentPanels: elements.experimentPanels.style.display,
      labNotebook: elements.labNotebook.style.display
    });
  `;
  return JSON.parse(vm.runInNewContext(script, { console }, { timeout: 2000 }));
}

test('overview shows both home sections and hides the experiment sections', () => {
  assert.deepEqual(runSync(true, null), {
    multichannel: '',
    blackbody3d: '',
    sw: 'none',
    experimentPanels: 'none',
    labNotebook: 'none'
  });
});

test('a single experiment view hides both home sections and shows its own sections', () => {
  for (const id of ['p1', 'e3', 'ch12', 'o12', 'k6', 'm1']) {
    assert.deepEqual(runSync(false, id), {
      multichannel: 'none',
      blackbody3d: 'none',
      sw: '',
      experimentPanels: '',
      labNotebook: ''
    }, 'experiment view must hide both home sections: ' + id);
  }
});

test('o4 shows the blackbody surface (its own data) but not the four-channel panel', () => {
  assert.deepEqual(runSync(false, 'o4'), {
    multichannel: 'none',
    blackbody3d: '',
    sw: '',
    experimentPanels: '',
    labNotebook: ''
  });
});

test('view switching is wired through selectExp, showOverview and archive restore', () => {
  assert.ok(legacyApp.includes('function showOverview()'), 'showOverview must exist');
  const showOverview = legacyApp.slice(legacyApp.indexOf('function showOverview()'));
  assert.ok(showOverview.includes('overviewMode=true'), 'showOverview must enter overview mode');
  assert.ok(showOverview.includes('cur=null'), 'overview must clear the current experiment');
  assert.ok(showOverview.includes("E('et').textContent='实验室总览'"), 'overview must retitle the header');
  assert.ok(showOverview.includes('syncHomeSections()'), 'showOverview must apply the scope');
  const selectExp = legacyApp.slice(legacyApp.indexOf('function selectExp(id)'));
  assert.ok(selectExp.includes('overviewMode=false'), 'selectExp must leave overview mode');
  assert.ok(selectExp.includes('syncHomeSections()'), 'selectExp must apply the scope');
  const restoreStart = legacyApp.indexOf('function restoreSavedExperiment(index)');
  const restoreEnd = legacyApp.indexOf('\nfunction ', restoreStart + 1);
  assert.ok(restoreStart >= 0, 'saved experiment restore handler must exist');
  const restoreSavedExperiment = legacyApp.slice(restoreStart, restoreEnd);
  assert.ok(restoreSavedExperiment.includes('overviewMode=false') &&
            restoreSavedExperiment.includes('syncHomeSections()'),
    'restoring a saved experiment must leave overview mode and refresh section visibility');
  assert.ok(legacyApp.includes('if(initialId)selectExp(initialId);else showOverview();'),
    'boot must open the overview unless a #exp= deep link names an experiment');
  assert.ok(legacyApp.includes("homeButton)homeButton.onclick=function(){showOverview();};") ||
    legacyApp.includes("homeButton.onclick=function(){showOverview();};"),
    'the sidebar home button must open the overview');
});

test('initialExperimentId returns null without a deep link and keeps #exp= links working', () => {
  const script = `
    var location = { hash: '' };
    var EXP = [{ id: 'p1' }, { id: 'o4' }];
    ${initialIdFn}
    JSON.stringify([
      initialExperimentId(),
      (location.hash = '#exp=o4', initialExperimentId()),
      (location.hash = '#exp=nope', initialExperimentId()),
      (location.hash = '#exp=p1', initialExperimentId())
    ]);
  `;
  assert.deepEqual(
    JSON.parse(vm.runInNewContext(script, {}, { timeout: 2000 })),
    [null, 'o4', null, 'p1']
  );
});

test('the page mounts the home entry point and keeps both sections and their labels', () => {
  assert.ok(indexHtml.includes('id="homeButton"'), 'sidebar must offer a 实验室总览 entry point');
  assert.ok(indexHtml.includes('id="multichannel"'), 'page must still mount the four-channel section');
  assert.ok(indexHtml.includes('id="blackbody3d"'), 'page must still mount the blackbody surface section');
  assert.ok(indexHtml.includes('id="experimentPanels"'), 'experiment control section must be addressable for scoping');
  assert.ok(indexHtml.includes('id="labNotebook"'), 'notebook section must be addressable for scoping');
  assert.ok(indexHtml.includes('模型模拟 · 非实测数据'), 'simulation disclaimer labels must be kept');
});

test('overview CSS allows inline hiding of experiment panels and cache versions the fix', () => {
  const layoutRule = instrumentWorkbenchCss.split('\n')
    .find(line => line.includes('body[data-workspace="physchem"] .bt2{'));
  assert.ok(layoutRule, 'instrument workbench layout rule must exist');
  assert.ok(layoutRule.includes('display:grid;'));
  assert.equal(layoutRule.includes('display:grid!important'), false);
  assert.ok(indexHtml.includes('instrument-workbench-v3.css?v=20261222-bench-dock-v1'));
  assert.ok(indexHtml.includes('physchem-bench-identity-v1.css?v=20261223-mobile-rack-height-v1'));
  assert.ok(serviceWorker.includes("const CACHE = 'physchem-v22'"));
  assert.ok(serviceWorker.includes('./assets/css/instrument-workbench-v3.css?v=20261222-bench-dock-v1'));
  assert.ok(serviceWorker.includes('./assets/css/physchem-bench-identity-v1.css?v=20261223-mobile-rack-height-v1'));
});

test('the channel panel does not resize its charts while hidden', () => {
  const handler = panelSource.slice(panelSource.indexOf("window.addEventListener('resize'"));
  assert.ok(handler.includes("host.style.display === 'none'"),
    'the resize handler must skip hidden panels so charts are not zero-sized');
});
