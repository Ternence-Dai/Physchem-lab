// Four-channel curve panel — four real experiments side by side.
//
// Borrowed from the workstation reference: only the 2×2 arrangement and the
// per-channel header (point count + axis info). The channel titles are the
// experiments' own names: this repository holds no impedance-spectrum,
// cyclic-voltammetry, galvanostatic charge/discharge or potentiodynamic
// content, so no channel may carry those titles. Each channel is one
// ECharts instance fed by window.__physchemCurveSeriesData — the same
// sampler the single-curve view already uses — so no new sampling code and
// no fabricated points. The panel renders in the main lab view only; the
// child-demo page is untouched.
(function () {
  'use strict';

  // Channel table: number + catalogue id. Names, axis labels, units and
  // colours are always read from the catalogue entry at render time, so the
  // headers can never drift from the model definitions.
  var CHANNELS = [
    { n: 1, id: 'e3' },
    { n: 2, id: 'ch12' },
    { n: 3, id: 'o12' },
    { n: 4, id: 'k6' }
  ];

  var NON_QUALIFYING_IDS = ['pt1', 'pt2', 'pt3', 'pt4', 'pt5', 'pt6', 'pt7', 'pt8', 'p4', 'p6', 'p8'];

  // Fixed channel palette (2026-12-16): colour encodes the channel
  // position, oscilloscope-style, and is identical on every visit.
  // The catalogue colours cannot do this job here — ch12 and o12 are
  // both #22d3ee in the catalogue, so channels 2 and 3 were
  // indistinguishable. Single-experiment views keep the catalogue
  // colour; the channel header chip and legend carry this palette.
  var CHANNEL_COLORS = ['#22d3ee', '#f472b6', '#fbbf24', '#34d399'];

  function channelColor(n) {
    return CHANNEL_COLORS[(Number(n) - 1) % CHANNEL_COLORS.length] || CHANNEL_COLORS[0];
  }

  function fmt(v, n) {
    n = (n === undefined) ? 2 : n;
    if (!isFinite(v)) return '—';
    if (Math.abs(v) >= 1e6 || (Math.abs(v) < 1e-3 && v !== 0)) return Number(v).toExponential(2);
    return Number(v).toFixed(n);
  }

  function findModel(id) {
    var list = (typeof window !== 'undefined' && window.EXP) || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    return null;
  }

  // Default parameters from the model's own parameter descriptors.
  function defaultParams(model) {
    var params = {};
    (model.params || []).forEach(function (d) { params[d.key] = d.value; });
    return params;
  }

  // ECharts option for one channel. Mirrors the single-curve renderer in
  // legacy-app.js (grid, axes, tooltip, glow + core line, markPoint), but
  // is a pure function of (model, sampled data) so Node tests can check it
  // without a browser or ECharts.
  function buildChannelOption(model, data, channelNumber) {
    var g = model.curve;
    var col = channelNumber ? channelColor(channelNumber) : (g.col || '#a78bfa');
    var seriesName = g.yL || g.name;
    var series = [
      { type: 'line', data: data, showSymbol: false, connectNulls: false, silent: true, z: 1, lineStyle: { color: col, width: 8, opacity: 0.25 } },
      { name: seriesName, type: 'line', data: data, showSymbol: false, connectNulls: false, z: 2, lineStyle: { color: col, width: 2.4 }, itemStyle: { color: col }, emphasis: { focus: 'series' } }
    ];
    var legendData = [{ name: seriesName, icon: 'roundRect', itemStyle: { color: col } }];
    if (g.mk && g.mk.length) {
      var params = defaultParams(model);
      var pts = [];
      g.mk.forEach(function (mk) {
        var markerX = typeof mk.x === 'function' ? mk.x(params) : mk.x;
        var myValue = g.fn(params, markerX, 0);
        if (!Number.isFinite(markerX) || !Number.isFinite(myValue)) return;
        pts.push({ coord: [markerX, myValue], value: myValue, symbol: 'circle', symbolSize: 10, itemStyle: { color: mk.c || '#fbbf24' }, label: { show: true, formatter: mk.l || '', color: mk.c || '#fbbf24', fontSize: 11, position: 'top', fontFamily: 'Menlo,Consolas,monospace' } });
        if (mk.l) {
          series.push({ name: mk.l, type: 'scatter', data: [[markerX, myValue]], symbol: 'circle', symbolSize: 10, z: 3, itemStyle: { color: mk.c || '#fbbf24' }, label: { show: false }, tooltip: { show: false } });
          legendData.push({ name: mk.l, icon: 'circle', itemStyle: { color: mk.c || '#fbbf24' } });
        }
      });
      if (pts.length) series[1].markPoint = { data: pts };
    }
    return {
      animation: false,
      textStyle: { fontFamily: 'Menlo,Consolas,monospace' },
      grid: { left: 64, right: 24, top: 40, bottom: 44 },
      legend: { data: legendData, top: 2, right: 12, textStyle: { color: '#dbe7f3', fontSize: 11 }, itemWidth: 18, itemHeight: 10, backgroundColor: 'rgba(10,22,38,.85)', borderColor: 'rgba(120,160,220,.35)', borderWidth: 1, borderRadius: 7, padding: [4, 8] },
      tooltip: {
        trigger: 'axis', backgroundColor: '#0a1626', borderColor: '#2b465d',
        textStyle: { color: '#dbe7f3', fontSize: 11 },
        formatter: function (ps) {
          var list = Array.isArray(ps) ? ps : [ps];
          var p = null;
          for (var i = 0; i < list.length; i++) {
            if (list[i] && list[i].seriesIndex === 1) { p = list[i]; break; }
          }
          if (!p) p = list[0];
          if (!p || !Array.isArray(p.value) || p.value[1] === null || p.value[1] === undefined) return '无有效值';
          return (g.xL || 'x') + '：' + fmt(p.value[0], 3) + '<br/>' + (g.yL || 'y') + '：' + fmt(p.value[1], 4);
        }
      },
      xAxis: { type: 'value', min: g.xR[0], max: g.xR[1], splitNumber: g.xT || 8, name: g.xL || 'x', nameLocation: 'middle', nameGap: 30, nameTextStyle: { color: '#22d3ee', fontSize: 11.5 }, axisLabel: { color: '#5a6d87', fontSize: 10, formatter: function (v) { return fmt(v, 1); } }, axisLine: { lineStyle: { color: 'rgba(34,211,238,.5)' } }, splitLine: { lineStyle: { color: 'rgba(120,160,220,.07)' } } },
      yAxis: { type: 'value', min: g.yR[0], max: g.yR[1], splitNumber: g.yT || 6, name: g.yL || 'y', nameTextStyle: { color: '#22d3ee', fontSize: 11.5 }, axisLabel: { color: '#5a6d87', fontSize: 10, formatter: function (v) { return fmt(v, 1); } }, axisLine: { show: false }, splitLine: { lineStyle: { color: 'rgba(120,160,220,.07)' } } },
      series: series
    };
  }

  var rendered = {};
  var settled = {};
  var charts = [];

  // Returns true when the channel is done one way or another (rendered, or
  // permanently failed with an honest note). Returns false only when a retry
  // might help — sampling threw, which happens while the async domain core
  // (window.PHYS_DOMAIN, needed by ch12) is still loading.
  function renderChannel(ch) {
    if (typeof document === 'undefined') return true;
    if (rendered[ch.id] || settled[ch.id]) return true;
    var card = document.getElementById('mc-ch' + ch.n);
    if (!card) { settled[ch.id] = true; return true; }
    var nameEl = card.querySelector('[data-mc-name]');
    var metaEl = card.querySelector('[data-mc-meta]');
    var chartEl = card.querySelector('[data-mc-chart]');
    var model = findModel(ch.id);
    if (!model || !model.curve || typeof model.curve.fn !== 'function') {
      if (nameEl) nameEl.textContent = '通道 ' + ch.n + ' · 未找到实验 ' + ch.id;
      settled[ch.id] = true;
      return true;
    }
    var g = model.curve;
    if (nameEl) nameEl.textContent = '通道 ' + ch.n + ' · ' + g.name;
    if (card.style && card.style.setProperty) card.style.setProperty('--mc-color', channelColor(ch.n));
    if (metaEl) metaEl.textContent = '来源 ' + g.id + ' · ' + (g.xL || 'x') + ' → ' + (g.yL || 'y') + ' · 301 点 · 来自 curveSeriesData · 通道色 ' + channelColor(ch.n);
    if (!window.echarts) {
      if (chartEl) chartEl.textContent = '图表库未加载，曲线暂不可用。';
      if (typeof console !== 'undefined' && console.warn) console.warn('[multichannel] ECharts not loaded; channel ' + ch.id + ' skipped');
      settled[ch.id] = true;
      return true;
    }
    var sampler = window.__physchemCurveSeriesData;
    if (typeof sampler !== 'function') { settled[ch.id] = true; return true; }
    var data;
    try {
      data = sampler(g, defaultParams(model), 0);
    } catch (e) {
      if (chartEl) chartEl.textContent = '该通道采样失败，刷新后重试。';
      if (typeof console !== 'undefined' && console.warn) console.warn('[multichannel] sampling failed for ' + ch.id + '; retrying', e);
      return false;
    }
    var chart = window.echarts.init(chartEl);
    chart.setOption(buildChannelOption(model, data, ch.n), { notMerge: true });
    charts.push(chart);
    rendered[ch.id] = true;
    return true;
  }

  // The domain core (window.PHYS_DOMAIN) loads asynchronously in the main
  // app; ch12's curve function needs it. Poll briefly, render what can be
  // sampled, and keep retrying the rest instead of failing the panel.
  function renderMultichannel() {
    if (typeof document === 'undefined') return false;
    var host = document.getElementById('multichannel');
    if (!host) return false;
    var done = 0;
    CHANNELS.forEach(function (ch) { if (renderChannel(ch)) done++; });
    return done === CHANNELS.length;
  }

  function initMultichannelPanel() {
    if (typeof document === 'undefined') return false;
    if (!document.getElementById('multichannel')) return false;
    var attempts = 0;
    function tick() {
      attempts++;
      if (renderMultichannel()) return;
      if (attempts >= 40) {
        // Give up polling; channels that rendered stay rendered, the rest
        // keep their honest note from renderChannel.
        return;
      }
      setTimeout(tick, 250);
    }
    tick();
    if (typeof window !== 'undefined') {
      window.addEventListener('resize', function () {
        // 面板在单实验视图里是 display:none；此时量到的容器尺寸为 0，
        // 直接 resize 会把 ECharts 实例压成 0 尺寸。恢复可见后由
        // syncHomeSections 补发一次 resize，那时再量才是真尺寸。
        var host = document.getElementById('multichannel');
        if (!host || host.style.display === 'none') return;
        charts.forEach(function (c) { if (c && typeof c.resize === 'function') c.resize(); });
      });
    }
    return true;
  }

  var api = {
    CHANNELS: CHANNELS,
    CHANNEL_COLORS: CHANNEL_COLORS,
    channelColor: channelColor,
    NON_QUALIFYING_IDS: NON_QUALIFYING_IDS,
    findModel: findModel,
    defaultParams: defaultParams,
    buildChannelOption: buildChannelOption,
    renderMultichannel: renderMultichannel,
    initMultichannelPanel: initMultichannelPanel
  };

  if (typeof window !== 'undefined') window.PHYS_MULTICHANNEL = api;
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initMultichannelPanel);
    else initMultichannelPanel();
  }
})();
