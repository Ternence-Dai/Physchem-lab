import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

// Load the browser classic script in a sandbox, the same way the page
// loads it (window global, no module system).
const challengeSource = await readFile(new URL('../assets/js/blackbody-challenge.js', import.meta.url), 'utf8');
const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(challengeSource, sandbox);
const challenge = sandbox.window.PHYS_BLACKBODY_CHALLENGE;

const catalogue = await readFile(new URL('../assets/js/experiment-catalogue.js', import.meta.url), 'utf8');
const indexHtml = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const legacyApp = await readFile(new URL('../assets/js/legacy-app.js', import.meta.url), 'utf8');
const serviceWorker = await readFile(new URL('../service-worker.js', import.meta.url), 'utf8');

// Extract o4's own Planck spectrum function exactly like
// scripts/validate-blackbody.cjs does, for cross-checking that the
// challenge reuses the experiment's existing model.
const o4Section = catalogue.slice(catalogue.indexOf("id:'o4'"));
const fnMatch = o4Section.match(/fn:function\(p,x\)\{[\s\S]*?\n \},/);
assert.ok(fnMatch, 'o4 spectrum function must be extractable');
const spectrumFn = new Function('return (' + fnMatch[0].slice(3, -1) + ')')();

test('peak wavelength follows the Wien displacement law already used by o4', () => {
  assert.equal(challenge.WIEN_CONSTANT_M_K, 2.897771955e-3);
  assert.ok(o4Section.includes('2.897771955e-3'), 'o4 must keep the same Wien constant');
  // 5000 K -> 579.554391 nm, the peak point validate-blackbody pins.
  assert.ok(Math.abs(challenge.peakWavelengthNm(5000) - 579.554391) < 1e-6);
  assert.ok(Math.abs(challenge.peakWavelengthNm(1000) - 2897.771955) < 1e-6);
  // Hotter means shorter peak wavelength, strictly monotonic here.
  assert.ok(challenge.peakWavelengthNm(3000) > challenge.peakWavelengthNm(6000));
});

test('peak wavelength rejects non-positive or non-finite temperatures', () => {
  assert.equal(challenge.peakWavelengthNm(0), null);
  assert.equal(challenge.peakWavelengthNm(-1200), null);
  assert.equal(challenge.peakWavelengthNm(Number.NaN), null);
  assert.equal(challenge.peakWavelengthNm(Number.POSITIVE_INFINITY), null);
  assert.equal(challenge.temperatureForPeakNm(0), null);
  assert.equal(challenge.temperatureForPeakNm(-580), null);
});

test('temperature-for-peak is the inverse of peak wavelength', () => {
  for (const t of [1200, 2897.771955, 4321, 7999]) {
    const back = challenge.temperatureForPeakNm(challenge.peakWavelengthNm(t));
    assert.ok(Math.abs(back - t) / t < 1e-9, `round trip failed for ${t} K`);
  }
});

test('tolerance is 2 percent of the target with a 10 nm floor', () => {
  assert.equal(challenge.toleranceNm(1000), 20);
  assert.equal(challenge.toleranceNm(2000), 40);
  assert.equal(challenge.toleranceNm(300), 10);
  assert.equal(challenge.toleranceNm(450), 10);
  assert.equal(challenge.toleranceNm(0), null);
});

test('hit判定 respects the tolerance band on both sides', () => {
  const target = 1000; // tolerance 20 nm
  const tAt = (peakNm) => challenge.temperatureForPeakNm(peakNm);
  assert.equal(challenge.evaluateChallenge(tAt(1000), target).hit, true, 'exact peak must hit');
  assert.equal(challenge.evaluateChallenge(tAt(1019.5), target).hit, true, 'inside band above target');
  assert.equal(challenge.evaluateChallenge(tAt(980.5), target).hit, true, 'inside band below target');
  assert.equal(challenge.evaluateChallenge(tAt(1020.5), target).hit, false, 'outside band above target');
  assert.equal(challenge.evaluateChallenge(tAt(979.5), target).hit, false, 'outside band below target');
});

test('hints point the user toward the target temperature', () => {
  const target = 1000;
  const tooLong = challenge.evaluateChallenge(challenge.temperatureForPeakNm(1400), target);
  assert.equal(tooLong.hint, 'hotter', 'peak too long must suggest raising the temperature');
  const tooShort = challenge.evaluateChallenge(challenge.temperatureForPeakNm(700), target);
  assert.equal(tooShort.hint, 'colder', 'peak too short must suggest lowering the temperature');
  const onTarget = challenge.evaluateChallenge(challenge.temperatureForPeakNm(1000), target);
  assert.equal(onTarget.hint, 'hit');
  const invalid = challenge.evaluateChallenge(0, target);
  assert.equal(invalid.hit, false);
  assert.equal(invalid.hint, null);
});

test('generated targets are reachable with the o4 slider range 1000-8000 K', () => {
  assert.equal(challenge.nextTargetNm(() => 0), challenge.TARGET_MIN_NM);
  assert.equal(challenge.nextTargetNm(() => 0.999999), 2000);
  assert.equal(challenge.nextTargetNm(() => Number.NaN), challenge.TARGET_MIN_NM);
  for (const r of [0, 0.13, 0.5, 0.87, 0.999999]) {
    const target = challenge.nextTargetNm(() => r);
    const needed = challenge.temperatureForPeakNm(target);
    assert.ok(needed >= 1000 && needed <= 8000, `target ${target} nm needs ${needed} K, outside the slider range`);
    assert.equal(target % 10, 0, 'targets are rounded to 10 nm steps');
  }
});

test('session latches a hit once per round and counts rounds honestly', () => {
  const rolls = [0.5, 0.25, 0.75];
  let i = 0;
  const session = challenge.createSession(() => rolls[i++ % rolls.length]);
  const firstTarget = session.targetNm;
  assert.equal(session.status, 'playing');
  // Miss first: no score change.
  challenge.evaluateSession(session, 1000);
  assert.deepEqual([session.rounds, session.hits, session.status], [0, 0, 'playing']);
  // Hit: latched and counted once even if evaluated repeatedly.
  const hitTemp = challenge.temperatureForPeakNm(firstTarget);
  challenge.evaluateSession(session, hitTemp);
  challenge.evaluateSession(session, hitTemp);
  assert.deepEqual([session.rounds, session.hits, session.status], [1, 1, 'hit']);
  // Advancing after a hit must not count another round.
  const secondTarget = challenge.advanceSession(session);
  assert.notEqual(secondTarget, firstTarget);
  assert.deepEqual([session.rounds, session.hits, session.status], [1, 1, 'playing']);
  // Skipping a live round counts it as a missed round.
  challenge.advanceSession(session);
  assert.deepEqual([session.rounds, session.hits, session.status], [2, 1, 'playing']);
});

test('challenge peak is the maximum of o4’s own Planck spectrum function', () => {
  for (const t of [1500, 3000, 5000, 7000]) {
    const peak = challenge.peakWavelengthNm(t);
    const peakValue = spectrumFn({ T: t }, peak);
    assert.ok(peakValue > 0.99 && peakValue <= 1.01, `spectrum at challenge peak for ${t} K: ${peakValue}`);
    for (let lambda = 60; lambda <= 3000; lambda += 7) {
      const value = spectrumFn({ T: t }, lambda);
      assert.ok(value <= peakValue + 1e-9, `spectrum at ${lambda} nm exceeds the peak for ${t} K`);
    }
  }
});

test('challenge is wired into the o4 experiment, the page and the service worker', () => {
  assert.match(o4Section, /mk:\[\{x:function\(p\)\{return 2\.897771955e-3\/p\.T\*1e9;\}/,
    'o4 must mark λ_max on the curve with the peak following the temperature');
  assert.match(o4Section, /ch:\{paramKey:'T'\}/, 'o4 must declare the challenge on its temperature parameter');
  assert.ok(legacyApp.includes('challenge:g.ch||null'), 'mkCurve must pass the challenge declaration through');
  assert.ok(legacyApp.includes('PHYS_BLACKBODY_CHALLENGE'), 'legacy app must drive the challenge panel from the shared module');
  assert.ok(legacyApp.includes('challengeSession'), 'challenge state must live in the in-memory session variable');
  assert.ok(!challengeSource.includes('localStorage'), 'challenge module must not persist anything');
  const challengeTag = indexHtml.indexOf('assets/js/blackbody-challenge.js');
  const legacyTag = indexHtml.indexOf('assets/js/legacy-app.js');
  assert.ok(challengeTag !== -1 && legacyTag !== -1 && challengeTag < legacyTag,
    'index.html must load the challenge module before the legacy app');
  assert.ok(serviceWorker.includes("'./assets/js/blackbody-challenge.js'"), 'service worker must precache the challenge module');
});
