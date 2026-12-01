import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

// Load the browser classic script in a sandbox, the same way the page
// loads it (window global, no module system).
const challengeSource = await readFile(new URL('../assets/js/photoelectric-challenge.js', import.meta.url), 'utf8');
const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(challengeSource, sandbox);
const challenge = sandbox.window.PHYS_PHOTOELECTRIC_CHALLENGE;

const catalogue = await readFile(new URL('../assets/js/experiment-catalogue.js', import.meta.url), 'utf8');
const indexHtml = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const legacyApp = await readFile(new URL('../assets/js/legacy-app.js', import.meta.url), 'utf8');
const serviceWorker = await readFile(new URL('../service-worker.js', import.meta.url), 'utf8');

// Extract o5's own curve function exactly as written in the catalogue,
// for cross-checking that the challenge reuses the experiment's model.
const o5Section = catalogue.slice(catalogue.indexOf("id:'o5'"), catalogue.indexOf("id:'o6'"));
const fnMatch = o5Section.match(/fn:function\(p,x\)\{[^\n]*\},/);
assert.ok(fnMatch, 'o5 curve function must be extractable');
const o5Fn = new Function('return (' + fnMatch[0].slice(3, -1) + ')')();

test('photon energy, kinetic energy and stopping voltage follow o5’s own model', () => {
  assert.equal(challenge.HC_EV_NM, 1240);
  assert.ok(o5Section.includes('var hc=1240'), 'o5 must keep hc = 1240');
  for (const lam of [200, 250, 300, 400, 539, 600, 700]) {
    for (const w of [1, 2.3, 3.5, 5]) {
      // The challenge kinetic energy is o5's curve function at x = λ.
      assert.equal(challenge.maxKineticEv(lam, w), o5Fn({ W: w }, lam),
        `Ek mismatch at λ=${lam} nm, W=${w} eV`);
      // Stopping voltage is numerically the kinetic energy, as in o5's readout.
      assert.equal(challenge.stoppingVoltageV(lam, w), challenge.maxKineticEv(lam, w));
      // Emission judgement matches o5 readout's E > W criterion.
      assert.equal(challenge.canEmit(lam, w), 1240 / lam > w);
    }
  }
  // Boundary: photon energy exactly equal to the work function emits nothing.
  assert.equal(challenge.canEmit(400, 3.1), false);
  assert.equal(challenge.maxKineticEv(400, 3.1), 0);
});

test('threshold wavelength is the hc/W expression o5’s readout already uses', () => {
  assert.ok(o5Section.includes('hc/p.W'), 'o5 readout must keep the hc/W threshold expression');
  for (const w of [1, 2.3, 3.5, 5]) {
    const threshold = challenge.thresholdWavelengthNm(w);
    assert.equal(threshold, 1240 / w);
    // o5's own curve crosses zero exactly at the threshold wavelength.
    assert.ok(Math.abs(o5Fn({ W: w }, threshold)) < 1e-9, `curve must be zero at λ₀ for W=${w}`);
    assert.ok(o5Fn({ W: w }, threshold - 10) > 0, 'shorter wavelengths must emit');
    assert.equal(o5Fn({ W: w }, threshold + 10), 0, 'longer wavelengths must not emit');
  }
  // The default-parameter threshold the old hardcoded marker approximated.
  assert.ok(Math.abs(challenge.thresholdWavelengthNm(2.3) - 539.13) < 0.01);
});

test('model functions reject non-positive or non-finite inputs', () => {
  assert.equal(challenge.photonEnergyEv(0), null);
  assert.equal(challenge.photonEnergyEv(-300), null);
  assert.equal(challenge.photonEnergyEv(Number.NaN), null);
  assert.equal(challenge.maxKineticEv(400, 0), null);
  assert.equal(challenge.maxKineticEv(400, -1), null);
  assert.equal(challenge.canEmit(400, Number.POSITIVE_INFINITY), null);
  assert.equal(challenge.thresholdWavelengthNm(0), null);
  assert.equal(challenge.thresholdWavelengthNm(-2.3), null);
});

test('stopping-voltage tolerance is 10 percent with a 0.15 V floor', () => {
  assert.equal(challenge.stoppingToleranceV(0), 0.15);
  assert.equal(challenge.stoppingToleranceV(1), 0.15);
  assert.equal(challenge.stoppingToleranceV(2), 0.2);
  assert.equal(challenge.stoppingToleranceV(5), 0.5);
  assert.equal(challenge.stoppingToleranceV(-1), null);
  assert.equal(challenge.stoppingToleranceV(Number.NaN), null);
});

test('locking a prediction requires a valid stopping voltage when predicting emission', () => {
  const session = challenge.createSession();
  assert.equal(challenge.lockPrediction(session, { emit: true }, 400, 2.3), false);
  assert.equal(challenge.lockPrediction(session, { emit: true, stoppingV: -0.5 }, 400, 2.3), false);
  assert.equal(challenge.lockPrediction(session, { emit: true, stoppingV: Number.NaN }, 400, 2.3), false);
  assert.equal(challenge.lockPrediction(session, { emit: 'yes', stoppingV: 0.8 }, 400, 2.3), false);
  assert.equal(challenge.lockPrediction(session, { emit: true, stoppingV: 0.8 }, 0, 2.3), false);
  assert.equal(session.pending, null, 'rejected locks must not leave a pending prediction');
  assert.equal(challenge.lockPrediction(session, { emit: false }, 400, 2.3), true);
  assert.equal(session.pending.stoppingV, null, 'a no-emission prediction carries no voltage');
});

test('verification judges against the locked snapshot, not later parameters', () => {
  const session = challenge.createSession();
  // λ=400 nm, W=2.3 eV: E=3.1 eV, Ek=U₀=0.8 V. Predict exactly that.
  assert.equal(challenge.lockPrediction(session, { emit: true, stoppingV: 0.8 }, 400, 2.3), true);
  const result = challenge.verifyPrediction(session);
  assert.equal(result.actualEmit, true);
  assert.ok(Math.abs(result.actualStoppingV - 0.8) < 1e-9);
  assert.equal(result.emissionHit, true);
  assert.equal(result.voltageHit, true);
  assert.deepEqual(
    [session.rounds, session.emissionCorrect, session.voltageRounds, session.voltageCorrect],
    [1, 1, 1, 1]
  );
  // A second verify without a new lock must not double-count.
  assert.equal(challenge.verifyPrediction(session), null);
  assert.equal(session.rounds, 1);
});

test('voltage judgement respects the tolerance band on both sides', () => {
  const within = challenge.createSession();
  challenge.lockPrediction(within, { emit: true, stoppingV: 0.94 }, 400, 2.3); // actual 0.8, tol 0.15
  assert.equal(challenge.verifyPrediction(within).voltageHit, true);
  const outside = challenge.createSession();
  challenge.lockPrediction(outside, { emit: true, stoppingV: 0.96 }, 400, 2.3);
  const result = challenge.verifyPrediction(outside);
  assert.equal(result.voltageHit, false);
  assert.equal(result.emissionHit, true, 'emission judgement stays correct when only the voltage misses');
  assert.deepEqual([outside.emissionCorrect, outside.voltageCorrect], [1, 0]);
});

test('no-emission rounds carry no voltage judgement and do not pollute voltage stats', () => {
  const correct = challenge.createSession();
  // λ=600 nm, W=2.3 eV: E≈2.07 eV < W, nothing is emitted.
  challenge.lockPrediction(correct, { emit: false }, 600, 2.3);
  const hit = challenge.verifyPrediction(correct);
  assert.equal(hit.actualEmit, false);
  assert.equal(hit.emissionHit, true);
  assert.equal(hit.voltageHit, null);
  assert.deepEqual([correct.rounds, correct.emissionCorrect, correct.voltageRounds], [1, 1, 0]);

  const wrong = challenge.createSession();
  challenge.lockPrediction(wrong, { emit: true, stoppingV: 0.5 }, 600, 2.3);
  const miss = challenge.verifyPrediction(wrong);
  assert.equal(miss.emissionHit, false);
  assert.equal(miss.voltageHit, null, 'predicting emission that never happens has no voltage to compare');
  assert.equal(wrong.voltageRounds, 0);
});

test('predicting no emission when emission happens fails both judgements', () => {
  const session = challenge.createSession();
  challenge.lockPrediction(session, { emit: false }, 300, 2.3); // E≈4.13 eV > W
  const result = challenge.verifyPrediction(session);
  assert.equal(result.actualEmit, true);
  assert.equal(result.emissionHit, false);
  assert.equal(result.voltageHit, false, 'no voltage answer was given for a round that has one');
  assert.deepEqual(
    [session.rounds, session.emissionCorrect, session.voltageRounds, session.voltageCorrect],
    [1, 0, 1, 0]
  );
});

test('re-locking replaces the pending prediction and reset keeps the score', () => {
  const session = challenge.createSession();
  challenge.lockPrediction(session, { emit: false }, 600, 2.3);
  challenge.lockPrediction(session, { emit: true, stoppingV: 0.8 }, 400, 2.3);
  const result = challenge.verifyPrediction(session);
  assert.equal(result.lambdaNm, 400, 'verification must use the latest locked snapshot');
  assert.equal(result.emissionHit, true);
  challenge.lockPrediction(session, { emit: false }, 600, 2.3);
  challenge.resetRound(session);
  assert.equal(session.pending, null);
  assert.equal(session.lastResult, null);
  assert.equal(session.rounds, 1, 'reset must keep the session score');
  assert.equal(challenge.verifyPrediction(session), null);
});

test('the red-limit marker is computed from the model and the challenge is wired in', () => {
  assert.match(o5Section, /mk:\[\{x:function\(p\)\{return 1240\/p\.W;\},l:'红限'/,
    'o5 must place the red-limit marker at hc/W computed from the current work function');
  assert.ok(!o5Section.includes('x:540'), 'the hardcoded marker position must be gone');
  assert.match(o5Section, /pv:\{lamKey:'lam',wKey:'W'\}/, 'o5 must declare the predict-verify challenge');
  assert.ok(legacyApp.includes('predict:g.pv||null'), 'mkCurve must pass the pv declaration through');
  assert.ok(legacyApp.includes('PHYS_PHOTOELECTRIC_CHALLENGE'), 'legacy app must drive the panel from the shared module');
  assert.ok(legacyApp.includes('pvSession'), 'prediction state must live in the in-memory session variable');
  assert.ok(!challengeSource.includes('localStorage'), 'challenge module must not persist anything');
  const challengeTag = indexHtml.indexOf('assets/js/photoelectric-challenge.js');
  const legacyTag = indexHtml.indexOf('assets/js/legacy-app.js');
  assert.ok(challengeTag !== -1 && legacyTag !== -1 && challengeTag < legacyTag,
    'index.html must load the challenge module before the legacy app');
  assert.ok(serviceWorker.includes("'./assets/js/photoelectric-challenge.js'"), 'service worker must precache the challenge module');
});
