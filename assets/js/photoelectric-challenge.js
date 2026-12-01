/* 光电效应「预测—验证」挑战 —— 纯逻辑模块（无 DOM、无存储）。
 *
 * 交互范式：先预测、后验证。用户在当前波长 λ 与逸出功 W 下先写下
 * 预测（能否打出光电子、遏止电压多少），锁定后一键按模型验证。
 *
 * 物理模型沿用实验 o5（光电效应）既有实现，不引入新公式：
 * 光子能量 E = hc/λ（hc = 1240 eV·nm）、最大动能 Ek = max(0, E − W)、
 * 红限波长 λ₀ = hc/W、遏止电压 U₀ = Ek/e（数值等于 Ek 的 eV 数值），
 * 与 experiment-catalogue.js 中 o5 的 fn/ro 用的是同一组表达式；
 * 单测 test/photoelectric-challenge.test.js 对 o5 原 fn 做跨校验。
 * 预测与战绩只存在于页面会话内的普通对象中，不写任何存档。
 */
(function (global) {
  'use strict';

  var HC_EV_NM = 1240; // 沿用 o5 既有 hc = 1240 eV·nm

  function photonEnergyEv(lambdaNm) {
    if (!Number.isFinite(lambdaNm) || lambdaNm <= 0) return null;
    return HC_EV_NM / lambdaNm;
  }

  // 能否发生光电效应：与 o5 ro 的判据一致（E > W，严格大于；
  // E == W 时 Ek = 0，o5 读数判「不能」）。
  function canEmit(lambdaNm, workFunctionEv) {
    var energy = photonEnergyEv(lambdaNm);
    if (energy === null || !Number.isFinite(workFunctionEv) || workFunctionEv <= 0) return null;
    return energy > workFunctionEv;
  }

  // 与 o5 曲线 fn 在 x = λ 处的取值同一表达式：max(0, hc/λ − W)。
  function maxKineticEv(lambdaNm, workFunctionEv) {
    var energy = photonEnergyEv(lambdaNm);
    if (energy === null || !Number.isFinite(workFunctionEv) || workFunctionEv <= 0) return null;
    return Math.max(0, energy - workFunctionEv);
  }

  // 遏止电压 U₀ = Ek/e：以伏特计的数值与以 eV 计的 Ek 数值相等，
  // 与 o5 ro 把 Ek 数值直接标为 V 的既有口径一致。
  function stoppingVoltageV(lambdaNm, workFunctionEv) {
    return maxKineticEv(lambdaNm, workFunctionEv);
  }

  // 红限波长 λ₀ = hc/W，与 o5 ro 的 hc/p.W 同式；o5 曲线上的红限
  // 标记即按此式实时定位（原写死的 540 只在默认 W = 2.3 时近似成立）。
  function thresholdWavelengthNm(workFunctionEv) {
    if (!Number.isFinite(workFunctionEv) || workFunctionEv <= 0) return null;
    return HC_EV_NM / workFunctionEv;
  }

  // 遏止电压预测的命中容差：实际值的 10%，下限 0.15 V。下限依据
  // o5 滑杆的量化步长——W 步长 0.1 eV 直接对应 0.1 V，λ 步长 10 nm
  // 在短波段（200 nm 附近）对应约 0.3 eV 的能量变化、半步约 0.15；
  // 容差小于这个量级时，预测再准也会被滑杆量化误判为未命中。
  function stoppingToleranceV(actualV) {
    if (!Number.isFinite(actualV) || actualV < 0) return null;
    return Math.max(0.15, actualV * 0.1);
  }

  function createSession() {
    return {
      rounds: 0,
      emissionCorrect: 0,
      voltageRounds: 0,
      voltageCorrect: 0,
      pending: null,
      lastResult: null
    };
  }

  // 锁定预测：把预测连同当时的 λ/W 快照一起存入 pending，验证只按
  // 快照计算——锁定后再拖滑杆不影响本题判定。预测「能发射」时必须
  // 给出有限非负的遏止电压，否则拒绝锁定（返回 false）。
  function lockPrediction(session, prediction, lambdaNm, workFunctionEv) {
    if (!session || !prediction || typeof prediction.emit !== 'boolean') return false;
    if (photonEnergyEv(lambdaNm) === null || !Number.isFinite(workFunctionEv) || workFunctionEv <= 0) return false;
    var stoppingV = null;
    if (prediction.emit) {
      if (!Number.isFinite(prediction.stoppingV) || prediction.stoppingV < 0) return false;
      stoppingV = prediction.stoppingV;
    }
    session.pending = {
      emit: prediction.emit,
      stoppingV: stoppingV,
      lambdaNm: lambdaNm,
      workFunctionEv: workFunctionEv
    };
    session.lastResult = null;
    return true;
  }

  // 一键验证：按 pending 快照用 o5 既有模型算实际值并判定。
  // - 发射判定：预测的能/不能与实际一致即对。
  // - 电压判定：仅当实际能发射时存在（voltageHit 为 true/false）；
  //   实际不能发射时 voltageHit = null，本题不计入电压战绩。
  //   实际能发射但预测了「不能」，电压无从作答，记 false。
  // 验证后 pending 清空，重复验证返回 null、不重复计分。
  function verifyPrediction(session) {
    if (!session || !session.pending) return null;
    var pending = session.pending;
    var energy = photonEnergyEv(pending.lambdaNm);
    var actualEmit = canEmit(pending.lambdaNm, pending.workFunctionEv);
    var actualKinetic = maxKineticEv(pending.lambdaNm, pending.workFunctionEv);
    var actualStopping = stoppingVoltageV(pending.lambdaNm, pending.workFunctionEv);
    var tolerance = stoppingToleranceV(actualStopping);
    var emissionHit = pending.emit === actualEmit;
    var voltageHit = null;
    var voltageError = null;
    if (actualEmit) {
      if (pending.emit && pending.stoppingV !== null) {
        voltageError = pending.stoppingV - actualStopping;
        voltageHit = Math.abs(voltageError) <= tolerance;
      } else {
        voltageHit = false;
      }
    }
    session.rounds += 1;
    if (emissionHit) session.emissionCorrect += 1;
    if (voltageHit !== null) {
      session.voltageRounds += 1;
      if (voltageHit) session.voltageCorrect += 1;
    }
    var result = {
      lambdaNm: pending.lambdaNm,
      workFunctionEv: pending.workFunctionEv,
      thresholdNm: thresholdWavelengthNm(pending.workFunctionEv),
      photonEnergyEv: energy,
      actualEmit: actualEmit,
      actualKineticEv: actualKinetic,
      actualStoppingV: actualStopping,
      predictedEmit: pending.emit,
      predictedStoppingV: pending.stoppingV,
      emissionHit: emissionHit,
      voltageHit: voltageHit,
      voltageErrorV: voltageError,
      toleranceV: tolerance
    };
    session.pending = null;
    session.lastResult = result;
    return result;
  }

  // 下一题：清掉未验证的预测与上一题结果，战绩保留。
  function resetRound(session) {
    if (!session) return;
    session.pending = null;
    session.lastResult = null;
  }

  var api = {
    HC_EV_NM: HC_EV_NM,
    photonEnergyEv: photonEnergyEv,
    canEmit: canEmit,
    maxKineticEv: maxKineticEv,
    stoppingVoltageV: stoppingVoltageV,
    thresholdWavelengthNm: thresholdWavelengthNm,
    stoppingToleranceV: stoppingToleranceV,
    createSession: createSession,
    lockPrediction: lockPrediction,
    verifyPrediction: verifyPrediction,
    resetRound: resetRound
  };
  global.PHYS_PHOTOELECTRIC_CHALLENGE = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
