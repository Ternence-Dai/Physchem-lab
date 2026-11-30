/* 黑体辐射「峰值追踪」测量挑战 —— 纯逻辑模块（无 DOM、无存储）。
 *
 * 物理模型沿用实验 o4（黑体辐射·维恩位移）既有实现，不引入新公式：
 * 峰值波长 λ_max = b / T，b = 2.897771955×10⁻³ m·K，与
 * experiment-catalogue.js 中 o4 的 ro/tt 用的是同一个维恩位移常数；
 * o4 的普朗克谱 fn（由 scripts/validate-blackbody.cjs 守住）在该
 * λ_max 处取最大值，单测 test/blackbody-challenge.test.js 对此做
 * 跨校验。挑战结果只存在于页面会话内的普通对象中，不写任何存档。
 */
(function (global) {
  'use strict';

  var WIEN_CONSTANT_M_K = 2.897771955e-3; // 沿用 o4 既有维恩位移常数，m·K
  // 目标峰值波长范围：对应所需温度约 1449–6439 K，落在 o4 温度滑杆
  // 1000–8000 K 量程内，保证每个目标都可达。
  var TARGET_MIN_NM = 450;
  var TARGET_MAX_NM = 2000;

  function peakWavelengthNm(temperatureK) {
    if (!Number.isFinite(temperatureK) || temperatureK <= 0) return null;
    return WIEN_CONSTANT_M_K / temperatureK * 1e9;
  }

  function temperatureForPeakNm(lambdaNm) {
    if (!Number.isFinite(lambdaNm) || lambdaNm <= 0) return null;
    return WIEN_CONSTANT_M_K / (lambdaNm * 1e-9);
  }

  // 命中容差：目标值的 ±2%，下限 10 nm（与滑杆 100 K 步长在目标
  // 中段对应的峰值移动量同量级，既可达又不至于随手命中）。
  function toleranceNm(targetNm) {
    if (!Number.isFinite(targetNm) || targetNm <= 0) return null;
    return Math.max(10, targetNm * 0.02);
  }

  function evaluateChallenge(temperatureK, targetNm) {
    var peakNm = peakWavelengthNm(temperatureK);
    var tol = toleranceNm(targetNm);
    if (peakNm === null || tol === null) {
      return { peakNm: peakNm, targetNm: targetNm, errorNm: null, absErrorNm: null, toleranceNm: tol, hit: false, hint: null };
    }
    var errorNm = peakNm - targetNm;
    var hit = Math.abs(errorNm) <= tol;
    // 峰值偏长（errorNm > 0）需升温把峰移向短波；偏短则需降温。
    return {
      peakNm: peakNm, targetNm: targetNm, errorNm: errorNm,
      absErrorNm: Math.abs(errorNm), toleranceNm: tol, hit: hit,
      hint: hit ? 'hit' : (errorNm > 0 ? 'hotter' : 'colder')
    };
  }

  function nextTargetNm(random) {
    var r = typeof random === 'function' ? random() : Math.random();
    if (!Number.isFinite(r)) r = 0;
    r = Math.min(Math.max(r, 0), 0.999999999);
    return Math.round((TARGET_MIN_NM + r * (TARGET_MAX_NM - TARGET_MIN_NM)) / 10) * 10;
  }

  function createSession(random) {
    return {
      random: typeof random === 'function' ? random : Math.random,
      targetNm: nextTargetNm(random),
      rounds: 0,
      hits: 0,
      status: 'playing'
    };
  }

  // 实时评估：本轮首次进入容差带即锁存命中并计分，同一轮不重复计。
  function evaluateSession(session, temperatureK) {
    var result = evaluateChallenge(temperatureK, session.targetNm);
    if (session.status === 'playing' && result.hit) {
      session.status = 'hit';
      session.hits += 1;
      session.rounds += 1;
    }
    return result;
  }

  // 换目标：进行中跳过计一轮未命中；命中后换目标不重复计轮。
  function advanceSession(session) {
    if (session.status === 'playing') session.rounds += 1;
    session.targetNm = nextTargetNm(session.random);
    session.status = 'playing';
    return session.targetNm;
  }

  var api = {
    WIEN_CONSTANT_M_K: WIEN_CONSTANT_M_K,
    TARGET_MIN_NM: TARGET_MIN_NM,
    TARGET_MAX_NM: TARGET_MAX_NM,
    peakWavelengthNm: peakWavelengthNm,
    temperatureForPeakNm: temperatureForPeakNm,
    toleranceNm: toleranceNm,
    evaluateChallenge: evaluateChallenge,
    nextTargetNm: nextTargetNm,
    createSession: createSession,
    evaluateSession: evaluateSession,
    advanceSession: advanceSession
  };
  global.PHYS_BLACKBODY_CHALLENGE = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
