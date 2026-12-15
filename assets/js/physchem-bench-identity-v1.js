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
 * display state that syncHomeSections already sets (four-channel panel
 * and blackbody surface stay overview-only, surface also on o4) to
 * label the current view, and toggles body classes for the drawers.
 * PhET (GPL), myPhysicsLab (Apache-2.0) and Concord Lab informed the
 * layout idea only; no code or content is taken from them.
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

  function init(doc) {
    if (!doc || !doc.body || doc.getElementById(RAIL_ID)) return null;
    var body = doc.body;
    var sidebar = doc.getElementById('experimentSidebar');
    var main = doc.getElementById('main-content');
    var panels = doc.getElementById('experimentPanels');
    if (!sidebar || !main || !panels) return null;

    var rail = buildRail(doc);
    body.insertBefore(rail, body.firstChild);
    body.classList.add('pc-bench');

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
      } else if (action === 'bench') {
        main.scrollTop = 0;
        var bench = doc.getElementById('sw');
        if (bench && bench.scrollIntoView) bench.scrollIntoView({ block: 'start' });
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
    }
    syncView();
    return rail;
  }

  var api = {
    RAIL_ACTIONS: RAIL_ACTIONS,
    viewState: viewState,
    nextToggleState: nextToggleState,
    buildRail: buildRail,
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
