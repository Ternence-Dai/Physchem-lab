// Blackbody radiation spectrum surface B(λ,T) — dependency-free canvas 3D renderer.
//
// The surface is the real o4 Planck-spectrum function sampled live at render
// time on a (wavelength, temperature) grid. It is NOT a phase diagram: no
// equilibrium-amount-vs-(T, P) dataset exists in this repository and none is
// built. Pure geometry lives in the exported functions so Node tests can
// verify projection, rotation and the Wien ridge without a browser canvas.
//
// Zero CDN, zero vendored dependency, zero copied formula: the spectrum fn is
// always looked up from window.EXP (experiment o4) at init time, never
// duplicated here. The only constant duplicated is the Wien constant, which
// the o4 model itself uses (2.897771955e-3 m·K) and which the blackbody
// challenge module already shares.
(function () {
  'use strict';

  var WIEN_CONSTANT_M_K = 2.897771955e-3;
  var LAMBDA_MIN_NM = 0;
  var LAMBDA_MAX_NM = 3000;
  var TEMP_MIN_K = 1000;
  var TEMP_MAX_K = 8000;
  var Z_MAX = 1.1;
  var TAU = Math.PI * 2;

  function peakWavelengthNm(T) {
    if (!Number.isFinite(T) || T <= 0) return null;
    return WIEN_CONSTANT_M_K / T * 1e9;
  }

  // Normalised box coordinates: x = wavelength, y = temperature, z = intensity.
  function normalizePoint(lambdaNm, tempK, value) {
    return {
      x: lambdaNm / 1500 - 1,
      y: (tempK - 4500) / 3500,
      z: value / Z_MAX
    };
  }

  function denormalizePoint(p) {
    return {
      lambdaNm: (p.x + 1) * 1500,
      tempK: p.y * 3500 + 4500,
      value: p.z * Z_MAX
    };
  }

  // Sample the real spectrum function on a (lambda, temperature) grid.
  // spectrumFn is o4's fn: fn({T}, lambdaNm) -> relative intensity 0..~1.
  function sampleSurface(spectrumFn, lambdaSteps, tempSteps) {
    if (typeof spectrumFn !== 'function') throw new Error('sampleSurface needs a spectrum function');
    lambdaSteps = Math.max(2, Math.floor(lambdaSteps) || 61);
    tempSteps = Math.max(2, Math.floor(tempSteps) || 29);
    var lambdas = [];
    var temps = [];
    var values = [];
    var i, j;
    for (i = 0; i < lambdaSteps; i++) {
      lambdas.push(LAMBDA_MIN_NM + (LAMBDA_MAX_NM - LAMBDA_MIN_NM) * i / (lambdaSteps - 1));
    }
    for (j = 0; j < tempSteps; j++) {
      temps.push(TEMP_MIN_K + (TEMP_MAX_K - TEMP_MIN_K) * j / (tempSteps - 1));
    }
    for (j = 0; j < tempSteps; j++) {
      var row = [];
      for (i = 0; i < lambdaSteps; i++) {
        var v = spectrumFn({ T: temps[j] }, lambdas[i]);
        row.push(Number.isFinite(v) ? v : 0);
      }
      values.push(row);
    }
    return { lambdas: lambdas, temps: temps, values: values };
  }

  function clampView(view) {
    var az = view && Number.isFinite(view.az) ? view.az : 0;
    var el = view && Number.isFinite(view.el) ? view.el : 0;
    var scale = view && Number.isFinite(view.scale) ? view.scale : 1;
    az = ((az % TAU) + TAU) % TAU;
    el = Math.max(-1.4, Math.min(1.4, el));
    scale = Math.max(0.5, Math.min(3, scale));
    return { az: az, el: el, scale: scale };
  }

  function baseScale(size, scale) {
    return Math.min(size.w, size.h) * 0.42 * scale;
  }

  // Orthographic projection. p is a normalised point {x, y, z}.
  // Returns screen coordinates plus depth (rotated y) for painter sorting.
  function projectPoint(p, view, size) {
    var v = clampView(view);
    var cosA = Math.cos(v.az), sinA = Math.sin(v.az);
    var cosE = Math.cos(v.el), sinE = Math.sin(v.el);
    var x1 = p.x * cosA - p.y * sinA;
    var y1 = p.x * sinA + p.y * cosA;
    var z1 = p.z;
    var x2 = x1;
    var y2 = y1 * cosE - z1 * sinE;
    var z2 = y1 * sinE + z1 * cosE;
    var s = baseScale(size, v.scale);
    return {
      sx: size.w / 2 + s * x2,
      sy: size.h * 0.52 - s * z2,
      depth: y2
    };
  }

  // Inverse of projectPoint given the depth the projection returned.
  function unprojectPoint(sx, sy, depth, view, size) {
    var v = clampView(view);
    var cosA = Math.cos(v.az), sinA = Math.sin(v.az);
    var cosE = Math.cos(v.el), sinE = Math.sin(v.el);
    var s = baseScale(size, v.scale);
    var x2 = (sx - size.w / 2) / s;
    var z2 = (size.h * 0.52 - sy) / s;
    var y2 = depth;
    var y1 = y2 * cosE + z2 * sinE;
    var z1 = -y2 * sinE + z2 * cosE;
    return {
      x: x2 * cosA + y1 * sinA,
      y: -x2 * sinA + y1 * cosA,
      z: z1
    };
  }

  var RAMP = [
    [0, [22, 50, 74]],
    [0.35, [43, 108, 176]],
    [0.6, [217, 119, 6]],
    [0.85, [248, 113, 113]],
    [1, [253, 230, 138]]
  ];

  function colorForZ(z) {
    var t = Math.max(0, Math.min(1, z));
    var i;
    for (i = 1; i < RAMP.length; i++) {
      if (t <= RAMP[i][0]) {
        var t0 = RAMP[i - 1][0], c0 = RAMP[i - 1][1];
        var t1 = RAMP[i][0], c1 = RAMP[i][1];
        var f = t1 === t0 ? 0 : (t - t0) / (t1 - t0);
        var r = Math.round(c0[0] + (c1[0] - c0[0]) * f);
        var g = Math.round(c0[1] + (c1[1] - c0[1]) * f);
        var b = Math.round(c0[2] + (c1[2] - c0[2]) * f);
        return 'rgb(' + r + ',' + g + ',' + b + ')';
      }
    }
    var last = RAMP[RAMP.length - 1][1];
    return 'rgb(' + last[0] + ',' + last[1] + ',' + last[2] + ')';
  }

  function drawSurface(ctx, grid, spectrumFn, view, size) {
    var v = clampView(view);
    var W = size.w, H = size.h;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#0a1626';
    ctx.fillRect(0, 0, W, H);

    // Project every grid node once.
    var proj = [];
    var tj, li;
    for (tj = 0; tj < grid.temps.length; tj++) {
      var prow = [];
      for (li = 0; li < grid.lambdas.length; li++) {
        prow.push(projectPoint(normalizePoint(grid.lambdas[li], grid.temps[tj], grid.values[tj][li]), v, size));
      }
      proj.push(prow);
    }

    // Quads, far first (painter's algorithm on rotated-y depth).
    var quads = [];
    for (tj = 0; tj < grid.temps.length - 1; tj++) {
      for (li = 0; li < grid.lambdas.length - 1; li++) {
        var a = proj[tj][li], b = proj[tj][li + 1], c = proj[tj + 1][li + 1], d = proj[tj + 1][li];
        var avgZ = (grid.values[tj][li] + grid.values[tj][li + 1] + grid.values[tj + 1][li + 1] + grid.values[tj + 1][li]) / 4;
        var avgDepth = (a.depth + b.depth + c.depth + d.depth) / 4;
        quads.push({ pts: [a, b, c, d], z: avgZ, depth: avgDepth });
      }
    }
    quads.sort(function (q1, q2) { return q2.depth - q1.depth; });
    for (var q = 0; q < quads.length; q++) {
      var quad = quads[q];
      ctx.beginPath();
      ctx.moveTo(quad.pts[0].sx, quad.pts[0].sy);
      for (var k = 1; k < 4; k++) ctx.lineTo(quad.pts[k].sx, quad.pts[k].sy);
      ctx.closePath();
      ctx.fillStyle = colorForZ(quad.z / Z_MAX);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Wien ridge: the peak of the real spectrum at each sampled temperature.
    ctx.beginPath();
    var started = false;
    for (tj = 0; tj < grid.temps.length; tj++) {
      var T = grid.temps[tj];
      var lambdaMax = peakWavelengthNm(T);
      var peakValue = spectrumFn({ T: T }, lambdaMax);
      var pt = projectPoint(normalizePoint(lambdaMax, T, peakValue), v, size);
      if (!started) { ctx.moveTo(pt.sx, pt.sy); started = true; }
      else ctx.lineTo(pt.sx, pt.sy);
    }
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Axes from the (0 nm, 1000 K, 0) corner.
    function axisLine(p1, p2) {
      var a = projectPoint(p1, v, size), b = projectPoint(p2, v, size);
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(b.sx, b.sy);
      ctx.strokeStyle = 'rgba(34,211,238,0.6)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    function axisLabel(text, p) {
      var a = projectPoint(p, v, size);
      ctx.font = '11px Menlo,Consolas,monospace';
      ctx.fillStyle = '#8fa3b8';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, a.sx, a.sy);
    }
    var origin = { x: -1, y: -1, z: 0 };
    axisLine(origin, { x: 1, y: -1, z: 0 });
    axisLine(origin, { x: -1, y: 1, z: 0 });
    axisLine(origin, { x: -1, y: -1, z: 1 });
    axisLabel('0', { x: -1, y: -1, z: 0 });
    axisLabel('λ 3000 nm', { x: 1, y: -1, z: 0 });
    axisLabel('T 8000 K', { x: -1, y: 1, z: 0 });
    axisLabel('B/B_peak 1.0', { x: -1, y: -1, z: 1 });
    axisLabel('λ (nm)', { x: 0.35, y: -1, z: 0 });
    axisLabel('T (K)', { x: -1, y: 0.35, z: 0 });
    axisLabel('λ_max 脊线', normalizePoint(peakWavelengthNm(4500), 4500, 1));
  }

  function defaultView() {
    return { az: -0.7, el: 0.6, scale: 1 };
  }

  function findSpectrumFn() {
    var list = (typeof window !== 'undefined' && window.EXP) || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === 'o4' && list[i].curve && typeof list[i].curve.fn === 'function') {
        return list[i].curve.fn;
      }
    }
    return null;
  }

  function initBlackbodySurface() {
    if (typeof document === 'undefined') return false;
    var canvas = document.getElementById('bb3d');
    if (!canvas || typeof canvas.getContext !== 'function') return false;
    var spectrumFn = findSpectrumFn();
    if (!spectrumFn) {
      var note = document.querySelector('[data-bb3d-readout]');
      if (note) note.textContent = '未找到黑体辐射模型 o4，曲面暂不可用。';
      return false;
    }
    var grid = sampleSurface(spectrumFn, 61, 29);
    var view = defaultView();
    var readout = document.querySelector('[data-bb3d-readout]');

    function render() {
      var dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
      var w = canvas.clientWidth || 900;
      var h = canvas.clientHeight || 520;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      var ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawSurface(ctx, grid, spectrumFn, view, { w: w, h: h });
      if (readout) {
        readout.textContent = '视角 方位 ' + Math.round(view.az * 180 / Math.PI) + '° · 俯仰 ' + Math.round(view.el * 180 / Math.PI) + '°';
      }
    }

    var dragging = false, lastX = 0, lastY = 0;
    canvas.addEventListener('pointerdown', function (e) {
      dragging = true; lastX = e.clientX; lastY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      view.az += (e.clientX - lastX) * 0.005;
      view.el += (e.clientY - lastY) * 0.005;
      lastX = e.clientX; lastY = e.clientY;
      view = clampView(view);
      render();
    });
    function endDrag() { dragging = false; }
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);
    var reset = document.getElementById('bb3dReset');
    if (reset) reset.addEventListener('click', function () { view = defaultView(); render(); });
    if (typeof window !== 'undefined') window.addEventListener('resize', render);
    render();
    return true;
  }

  var api = {
    WIEN_CONSTANT_M_K: WIEN_CONSTANT_M_K,
    LAMBDA_MIN_NM: LAMBDA_MIN_NM,
    LAMBDA_MAX_NM: LAMBDA_MAX_NM,
    TEMP_MIN_K: TEMP_MIN_K,
    TEMP_MAX_K: TEMP_MAX_K,
    Z_MAX: Z_MAX,
    peakWavelengthNm: peakWavelengthNm,
    normalizePoint: normalizePoint,
    denormalizePoint: denormalizePoint,
    sampleSurface: sampleSurface,
    projectPoint: projectPoint,
    unprojectPoint: unprojectPoint,
    clampView: clampView,
    colorForZ: colorForZ,
    drawSurface: drawSurface,
    defaultView: defaultView,
    initBlackbodySurface: initBlackbodySurface
  };

  if (typeof window !== 'undefined') window.PHYS_BLACKBODY_SURFACE = api;
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initBlackbodySurface);
    else initBlackbodySurface();
  }
})();
