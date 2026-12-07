import test from "node:test";
import assert from "node:assert/strict";
import { compareExperimentArchiveSnapshots } from "../src/domain/experiment-archive-comparison.js";

const base = {
  experimentId: "unit-conversion-regression",
  experimentSnapshotVersion: 1,
  modelVersion: "physchem-engine-v2",
  snapshotAt: "2026-11-25T00:00:00.000Z",
  params: { temperatureK: 298.15 },
  readouts: [{ label: "Pressure", value: "1 bar(abs)" }]
};

function compare(leftValue, rightValue) {
  return compareExperimentArchiveSnapshots(
    { ...base, readouts: [{ label: "Result", value: leftValue }] },
    { ...base, snapshotAt: "2026-11-25T00:01:00.000Z", readouts: [{ label: "Result", value: rightValue }] }
  ).readouts[0];
}

test("archive comparison converts pressure units through the explicit SI allowlist", () => {
  const result = compare("1 bar(abs)", "100 kPa(abs)");
  assert.equal(result.comparable, true);
  assert.equal(result.converted, true);
  assert.equal(result.unit, "bar(abs)");
  assert.equal(result.delta, 0);
  assert.match(result.reason, /已按受控换算表转换/);
});

test("archive comparison refuses cross-unit pressure conversion without an explicit absolute/gauge basis", () => {
  for (const [left, right] of [
    ["1 bar", "100 kPa"],
    ["1 bar(abs)", "100 kPa(g)"],
    ["1 MPa(g)", "1000 kPa(abs)"]
  ]) {
    const result = compare(left, right);
    assert.equal(result.comparable, false);
    assert.equal(result.converted, false);
    assert.equal(result.delta, null);
    assert.match(result.reason, /压力单位未标明|绝压与表压基准不同/);
  }
});

test("archive comparison keeps identical unqualified pressure units comparable without conversion", () => {
  const result = compare("1 bar", "1.2 bar");
  assert.equal(result.comparable, true);
  assert.equal(result.converted, false);
  assert.equal(result.unit, "bar");
  assert.ok(Math.abs(result.delta - 0.2) < 1e-12);
});

test("archive comparison converts pressure values only within the same explicit reference basis", () => {
  const gauge = compare("1 bar(g)", "100 kPa(g)");
  assert.equal(gauge.comparable, true);
  assert.equal(gauge.converted, true);
  assert.equal(gauge.delta, 0);
  assert.equal(gauge.unit, "bar(g)");
});


test("archive comparison handles affine temperature conversion without changing the reference unit", () => {
  const result = compare("25 °C", "298.15 K");
  assert.equal(result.comparable, true);
  assert.equal(result.converted, true);
  assert.equal(result.unit, "°C");
  assert.ok(Math.abs(result.delta) < 1e-10);
});

test("archive comparison retains exact-unit comparisons without marking a conversion", () => {
  const result = compare("2.5 MPa", "2.1 MPa");
  assert.equal(result.comparable, true);
  assert.equal(result.converted, false);
  assert.equal(result.unit, "MPa");
  assert.ok(Math.abs(result.delta + 0.4) < 1e-12);
});

test("archive comparison refuses unknown or cross-dimension unit conversions", () => {
  for (const [left, right] of [["1 psi", "6.9 kPa"], ["1 V", "1000 mA"]]) {
    const result = compare(left, right);
    assert.equal(result.comparable, false);
    assert.equal(result.converted, false);
    assert.equal(result.delta, null);
    assert.match(result.reason, /不在受控换算表内|压力单位未标明/);
  }
});

test("archive comparison reports non-finite converted deltas as incomparable", () => {
  const result = compare("1 Pa(abs)", "1e308 MPa(abs)");
  assert.equal(result.comparable, false);
  assert.equal(result.delta, null);
  assert.match(result.reason, /换算结果超出数值范围/);
});
