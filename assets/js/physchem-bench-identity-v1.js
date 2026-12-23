/* PhysChem Lab — bench identity shell (2026-12-15).
 *
 * Full-screen experiment bench: a thin instrument rail on top
 * (RACK / BENCH / DOCK / NOTEBOOK), the experiment catalogue as a
 * collapsible rack drawer, the live simulation as the bench hero, the
 * variable/formula/tutor panels as a right (wide) or bottom (narrow)
 * instrument dock, and the lab notebook as a slide-over layer.
 *
 * Shell only: this module never touches experiment definitions, model
 * code, archives or the overview scope. It only reads the inline
 * display state that syncHomeSections already sets (overview-only
 * sections stay overview-only, the surface also on o4) to label the
 * current view, and toggles body classes for the drawers.
 *
 * 2026-12-16 bench deepening (3D virtual bench reference, structure
 * only): a step-guide strip with arrows above the bench, a right-side
 * action button column on the bench face (pause / reset / record /
 * save / archive — every button proxies the existing header control,
 * so there is still exactly one experiment state), a left apparatus
 * readout strip fed by real DOM values (simulation status, variable
 * count, archive count; missing values read 未记录）, and rail buttons
 * that are honestly disabled in the overview instead of silently
 * doing nothing. PhET (GPL-3.0), myPhysicsLab (Apache-2.0), Concord
 * Lab (MIT) and Falstad CircuitJS (GPL-2.0) informed the layout idea
 * only; no code or content is taken from them (see
 * docs/OPEN_SOURCE_BENCHMARKS.md, 2026-12-16 verification).
 */
(function (global) {
  'use strict';

  var RAIL_ID = 'pcBenchRail';

  // Pure: which view is on the bench, derived from the inline display
  // state owned by syncHomeSections. Overview hides the experiment
  // panels; an experiment view shows them.
  function viewState(panelsDisplay) {
    return panelsDisplay === 'none' ? 'overview' : 'experiment';
  }

  // Pure: next pressed state for a rail toggle.
  function nextToggleState(pressed) {
    return !pressed;
  }

  // Pure: which step of the bench workflow is current. Overview is
  // step 1 (pick an experiment); an experiment view starts at step 2
  // (adjust variables), moves to step 3 (observe curve/readouts) once
  // a variable has actually been touched, and to step 4 (record /
  // archive) once a note is written or a save is requested.
  function stepState(view, interacted, recorded) {
    if (view !== 'experiment') return 1;
    if (recorded) return 4;
    if (interacted) return 3;
    return 2;
  }

  var STEP_DEFS = [
    { n: 1, label: '选实验', hint: '实验架目录' },
    { n: 2, label: '调变量', hint: '仪器坞控制台' },
    { n: 3, label: '观察曲线与读数', hint: '台面主屏' },
    { n: 4, label: '记录与存档', hint: '笔记本 / 档案' }
  ];

  // Right-side action column on the bench face. Each action proxies an
  // existing header control by id (notebook proxies the rail toggle),
  // so no second experiment state is introduced.
  var ACTION_DEFS = [
    { id: 'pause', label: '暂停', code: 'PAUSE', proxy: 'bp' },
    { id: 'reset', label: '重置', code: 'RESET', proxy: 'br2' },
    { id: 'record', label: '记录观察', code: 'NOTE', proxy: null },
    { id: 'save', label: '存档', code: 'SAVE', proxy: 'bs' },
    { id: 'archive', label: '档案', code: 'FILES', proxy: 'bd' }
  ];

  var RAIL_ACTIONS = [
    { id: 'rack', label: '实验架', code: 'RACK' },
    { id: 'bench', label: '实验台', code: 'BENCH' },
    { id: 'dock', label: '仪器坞', code: 'DOCK' },
    { id: 'notebook', label: '笔记本', code: 'NOTEBOOK' }
  ];

  function buildRail(doc) {
    var rail = doc.createElement('header');
    rail.id = RAIL_ID;
    rail.className = 'pc-rail';
    rail.setAttribute('aria-label', '实验台仪器轨');

    var brand = doc.createElement('div');
    brand.className = 'pc-rail__brand';
    brand.innerHTML = '<span class="pc-rail__mark" aria-hidden="true">⚛</span>' +
      '<span class="pc-rail__name">PhysChem Lab</span>' +
      '<span class="pc-rail__code">BENCH</span>';
    rail.appendChild(brand);

    var nav = doc.createElement('nav');
    nav.className = 'pc-rail__nav';
    nav.setAttribute('aria-label', '实验台分区');
    RAIL_ACTIONS.forEach(function (action) {
      var button = doc.createElement('button');
      button.type = 'button';
      button.className = 'pc-rail__btn';
      button.id = 'pcRail-' + action.id;
      button.setAttribute('data-pc-action', action.id);
      if (action.id !== 'bench') button.setAttribute('aria-pressed', 'false');
      button.innerHTML = '<span class="pc-rail__btn-label">' + action.label + '</span>' +
        '<span class="pc-rail__btn-code">' + action.code + '</span>';
      nav.appendChild(button);
    });
    rail.appendChild(nav);

    var readout = doc.createElement('div');
    readout.className = 'pc-rail__readout';
    readout.innerHTML = '<span class="pc-rail__view" id="pcRailView">总览</span>' +
      '<span class="pc-rail__title" id="pcRailTitle">未记录</span>' +
      '<span class="pc-rail__tag">模型模拟 · 非实测数据</span>';
    rail.appendChild(readout);
    return rail;
  }

  function buildStepGuide(doc) {
    var guide = doc.createElement('nav');
    guide.id = 'pcStepGuide';
    guide.className = 'pc-steps';
    guide.setAttribute('aria-label', '实验台步骤引导');
    STEP_DEFS.forEach(function (step, index) {
      if (index > 0) {
        var arrow = doc.createElement('span');
        arrow.className = 'pc-steps__arrow';
        arrow.setAttribute('aria-hidden', 'true');
        arrow.textContent = '→';
        guide.appendChild(arrow);
      }
      var item = doc.createElement('span');
      item.className = 'pc-steps__item';
      item.setAttribute('data-pc-step', String(step.n));
      item.innerHTML = '<b>' + step.n + '</b><span>' + step.label +
        '</span><small>' + step.hint + '</small>';
      guide.appendChild(item);
    });
    var tag = doc.createElement('span');
    tag.className = 'pc-steps__tag';
    tag.textContent = '模型模拟 · 非实测数据';
    guide.appendChild(tag);
    return guide;
  }

  function buildActionColumn(doc) {
    var column = doc.createElement('div');
    column.id = 'pcActionColumn';
    column.className = 'pc-actions';
    column.setAttribute('aria-label', '台面动作');
    ACTION_DEFS.forEach(function (action) {
      var button = doc.createElement('button');
      button.type = 'button';
      button.className = 'pc-actions__btn';
      button.id = 'pcAction-' + action.id;
      button.setAttribute('data-pc-action-btn', action.id);
      button.innerHTML = '<span>' + action.label + '</span><small>' +
        action.code + '</small>';
      column.appendChild(button);
    });
    return column;
  }

  function buildApparatusStrip(doc) {
    var strip = doc.createElement('div');
    strip.id = 'pcApparatus';
    strip.className = 'pc-apparatus';
    strip.setAttribute('aria-label', '台面仪器读数');
    strip.innerHTML =
      '<span class="pc-apparatus__item"><small>主屏</small><b id="pcAppStatus">未记录</b></span>' +
      '<span class="pc-apparatus__item"><small>可调变量</small><b id="pcAppParams">未记录</b></span>' +
      '<span class="pc-apparatus__item"><small>实验档案</small><b id="pcAppArchive">未记录</b></span>';
    return strip;
  }

  function init(doc) {
    if (!doc || !doc.body || doc.getElementById(RAIL_ID)) return null;
    var body = doc.body;
    var sidebar = doc.getElementById('experimentSidebar');
    var main = doc.getElementById('main-content');
    var panels = doc.getElementById('experimentPanels');
    if (!sidebar || !main || !panels) return null;

    var rail = buildRail(doc);
    var skipLink = body.querySelector('a.skip-link[href="#main-content"]');
    if (skipLink && skipLink.parentNode === body) {
      body.insertBefore(rail, skipLink.nextSibling);
    } else {
      body.insertBefore(rail, body.firstChild);
    }
    body.classList.add('pc-bench');

    var bench = doc.getElementById('sw');
    var guide = buildStepGuide(doc);
    if (bench && bench.parentNode) bench.parentNode.insertBefore(guide, bench);
    if (bench) {
      bench.appendChild(buildActionColumn(doc));
      bench.appendChild(buildApparatusStrip(doc));
    }
    var interacted = false;
    var recorded = false;
    var lastTitle = '';

    var narrow = typeof global.matchMedia === 'function' &&
      global.matchMedia('(max-width: 760px)').matches;
    if (narrow) body.classList.add('pc-rack-collapsed');

    function pressed(id, value) {
      var button = doc.getElementById('pcRail-' + id);
      if (button) button.setAttribute('aria-pressed', value ? 'true' : 'false');
    }
    function syncPressed() {
      pressed('rack', !body.classList.contains('pc-rack-collapsed'));
      pressed('dock', !body.classList.contains('pc-dock-closed'));
      pressed('notebook', body.classList.contains('pc-notebook-open'));
    }
    function syncView() {
      var view = viewState(panels.style.display);
      body.setAttribute('data-pc-view', view);
      var viewEl = doc.getElementById('pcRailView');
      if (viewEl) viewEl.textContent = view === 'overview' ? '实验室总览' : '单实验';
      var titleEl = doc.getElementById('pcRailTitle');
      var title = doc.getElementById('et');
      if (titleEl) {
        var text = title && title.textContent ? title.textContent.trim() : '';
        titleEl.textContent = text || '未记录';
      }
      if (view === 'overview') body.classList.remove('pc-notebook-open');
      // Honest rail state: dock and notebook only exist in an
      // experiment view, so disable them in the overview instead of
      // letting clicks silently do nothing.
      ['dock', 'notebook'].forEach(function (id) {
        var button = doc.getElementById('pcRail-' + id);
        if (!button) return;
        button.disabled = view !== 'experiment';
        button.title = view !== 'experiment'
          ? '先从实验架选一个实验，再使用' + (id === 'dock' ? '仪器坞' : '笔记本')
          : '';
      });
      var titleNow = title && title.textContent ? title.textContent.trim() : '';
      if (titleNow !== lastTitle) {
        lastTitle = titleNow;
        interacted = false;
        recorded = false;
      }
      var step = stepState(view, interacted, recorded);
      var items = guide.querySelectorAll('[data-pc-step]');
      items.forEach(function (item) {
        var n = Number(item.getAttribute('data-pc-step'));
        item.classList.toggle('is-current', n === step);
        item.classList.toggle('is-done', n < step);
        if (n === step) item.setAttribute('aria-current', 'step');
        else item.removeAttribute('aria-current');
      });
      var statusEl = doc.getElementById('simulationStatus');
      var appStatus = doc.getElementById('pcAppStatus');
      if (appStatus) {
        appStatus.textContent = statusEl && statusEl.textContent.trim()
          ? statusEl.textContent.trim() : '未记录';
      }
      var paramBox = doc.getElementById('pb');
      var appParams = doc.getElementById('pcAppParams');
      if (appParams) {
        appParams.textContent = view === 'experiment' && paramBox
          ? String(paramBox.querySelectorAll('input[type="range"]').length) + ' 个'
          : '未记录';
      }
      var archiveEl = doc.getElementById('si');
      var appArchive = doc.getElementById('pcAppArchive');
      if (appArchive) {
        var match = archiveEl && archiveEl.textContent.match(/存档[：:]\s*(\d+)/);
        appArchive.textContent = match ? match[1] + ' 条' : '未记录';
      }
      var pauseBtn = doc.getElementById('pcAction-pause');
      var headerPause = doc.getElementById('bp');
      if (pauseBtn && headerPause) {
        var label = pauseBtn.querySelector('span');
        if (label) label.textContent = headerPause.textContent.includes('继续') ? '继续' : '暂停';
      }
      syncPressed();
    }

    rail.addEventListener('click', function (event) {
      var button = event.target.closest ? event.target.closest('[data-pc-action]') : null;
      if (!button) return;
      var action = button.getAttribute('data-pc-action');
      if (action === 'rack') {
        var collapsed = nextToggleState(!body.classList.contains('pc-rack-collapsed')) === false;
        body.classList.toggle('pc-rack-collapsed', collapsed);
        sidebar.classList.toggle('open', !collapsed);
        // The legacy mobile control and the bench rail are two entry points
        // for the same rack. Reflect rail toggles in the mobile control too.
        var mobileMenu = doc.getElementById('mobileMenu');
        if (mobileMenu) mobileMenu.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
        var backdrop = doc.getElementById('sidebarBackdrop');
        var isNarrowNow = typeof global.matchMedia === 'function' &&
          global.matchMedia('(max-width: 760px)').matches;
        if (backdrop && isNarrowNow) backdrop.classList.toggle('show', !collapsed);
      } else if (action === 'bench') {
        main.scrollTop = 0;
        var benchEl = doc.getElementById('sw');
        if (body.getAttribute('data-pc-view') === 'experiment' &&
            benchEl && benchEl.scrollIntoView) {
          benchEl.scrollIntoView({ block: 'start' });
        }
      } else if (action === 'dock') {
        body.classList.toggle('pc-dock-closed');
      } else if (action === 'notebook') {
        if (body.getAttribute('data-pc-view') === 'experiment') {
          body.classList.toggle('pc-notebook-open');
          if (body.classList.contains('pc-notebook-open')) {
            var note = doc.getElementById('experimentNote');
            if (note && note.focus) note.focus();
          }
        }
      }
      syncPressed();
    });

    if (bench) {
      bench.addEventListener('click', function (event) {
        var button = event.target.closest
          ? event.target.closest('[data-pc-action-btn]') : null;
        if (!button) return;
        var def = null;
        ACTION_DEFS.forEach(function (action) {
          if (action.id === button.getAttribute('data-pc-action-btn')) def = action;
        });
        if (!def) return;
        if (def.id === 'record') {
          var railNotebook = doc.getElementById('pcRail-notebook');
          if (railNotebook && !railNotebook.disabled) railNotebook.click();
          return;
        }
        if (def.id === 'save') recorded = true;
        var target = def.proxy && doc.getElementById(def.proxy);
        if (target) target.click();
        syncView();
      });
    }
    var paramBoxEl = doc.getElementById('pb');
    if (paramBoxEl) {
      paramBoxEl.addEventListener('input', function () {
        if (!interacted) { interacted = true; syncView(); }
      });
    }
    var noteEl = doc.getElementById('experimentNote');
    if (noteEl) {
      noteEl.addEventListener('input', function () {
        if (noteEl.value.trim() && !recorded) { recorded = true; syncView(); }
      });
    }

    doc.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') {
        body.classList.remove('pc-notebook-open');
        syncPressed();
      }
    });

    if (typeof global.MutationObserver === 'function') {
      var observer = new global.MutationObserver(syncView);
      observer.observe(panels, { attributes: true, attributeFilter: ['style'] });
      var title = doc.getElementById('et');
      if (title) observer.observe(title, { childList: true, characterData: true, subtree: true });
      ['simulationStatus', 'si', 'pb', 'bp'].forEach(function (id) {
        var node = doc.getElementById(id);
        if (node) observer.observe(node, { childList: true, characterData: true, subtree: true });
      });
    }
    syncView();
    return rail;
  }

  var api = {
    RAIL_ACTIONS: RAIL_ACTIONS,
    STEP_DEFS: STEP_DEFS,
    ACTION_DEFS: ACTION_DEFS,
    viewState: viewState,
    stepState: stepState,
    nextToggleState: nextToggleState,
    buildRail: buildRail,
    buildStepGuide: buildStepGuide,
    buildActionColumn: buildActionColumn,
    buildApparatusStrip: buildApparatusStrip,
    init: init
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.PHYS_BENCH_IDENTITY = api;

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () { init(document); });
    } else {
      init(document);
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);
