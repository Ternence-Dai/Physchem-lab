import test from "node:test";
import assert from "node:assert/strict";
import { propagateStandardUncertainty } from "../src/domain/index.js";

test("propagates independent input uncertainties using sensitivity coefficients", () => {
  // y = x + 2z; u(x)=0.3 and u(z)=0.4, hence u(y)=sqrt(0.3² + 0.8²).
  const result = propagateStandardUncertainty({
    value: 12,
    components: [
      { name: "x", sensitivity: 1, standardUncertainty: 0.3 },
      { name: "z", sensitivity: 2, standardUncertainty: 0.4 }
    ]
  });
  assert.ok(Math.abs(result.standardUncertainty - Math.hypot(0.3, 0.8)) < 1e-14);
  assert.equal(result.coverageFactor, 2);
  assert.ok(Math.abs(result.expandedUncertainty - 2 * Math.hypot(0.3, 0.8)) < 1e-14);
  assert.equal(result.relativeStandardUncertainty, result.standardUncertainty / 12);
  assert.equal(result.components[1].signedOutputContribution, 0.8);
  assert.ok(Math.abs(result.components.reduce((sum, item) => sum + item.varianceFraction, 0) - 1) < 1e-14);
  assert.equal(Object.isFrozen(result), true);
  assert.equal(Object.isFrozen(result.components), true);
});

test("preserves signed sensitivity contributions and supports zero uncertainty", () => {
  const result = propagateStandardUncertainty({
    value: -5,
    coverageFactor: 1.96,
    components: [
      { name: "temperature", sensitivity: -2, standardUncertainty: 0.25 },
      { name: "calibration", sensitivity: 3, standardUncertainty: 0 }
    ]
  });
  assert.equal(result.components[0].signedOutputContribution, -0.5);
  assert.equal(result.standardUncertainty, 0.5);
  assert.equal(result.expandedUncertainty, 0.98);
  assert.equal(result.components[1].varianceFraction, 0);
});

test("uses scaled hypot for large uncertainty budgets without squaring overflow", () => {
  const result = propagateStandardUncertainty({
    value: 1e308,
    components: [
      { name: "a", sensitivity: 1, standardUncertainty: 1e308 },
      { name: "b", sensitivity: 1, standardUncertainty: 1e308 }
    ],
    coverageFactor: 1
  });
  assert.ok(Number.isFinite(result.standardUncertainty));
  assert.ok(Math.abs(result.standardUncertainty / (Math.SQRT2 * 1e308) - 1) < 1e-14);
});


test("rejects relative uncertainty ratios and percentages outside the finite numeric range", () => {
  assert.throws(() => propagateStandardUncertainty({
    value: Number.MIN_VALUE,
    components: [{ name: "resolution", sensitivity: 1, standardUncertainty: 1 }]
  }), /relative standard uncertainty exceeds the finite numeric range/);

  // The ratio itself is finite (~1e308), but expressing it as a percentage
  // would overflow binary64. Do not serialize Infinity as an ambiguous JSON null.
  assert.throws(() => propagateStandardUncertainty({
    value: 1e-308,
    components: [{ name: "resolution", sensitivity: 1, standardUncertainty: 1 }]
  }), /relative standard uncertainty percentage exceeds the finite numeric range/);
});

test("returns null relative uncertainty for a zero-valued output", () => {
  const result = propagateStandardUncertainty({
    value: 0,
    components: [{ name: "offset", sensitivity: 1, standardUncertainty: 0.2 }]
  });
  assert.equal(result.standardUncertainty, 0.2);
  assert.equal(result.relativeStandardUncertainty, null);
  assert.equal(result.relativeStandardUncertaintyPercent, null);
});

test("rejects incomplete, ambiguous, invalid and unsafe uncertainty budgets", () => {
  const good = {
    value: 1,
    components: [{ name: "x", sensitivity: 1, standardUncertainty: 0.1 }]
  };
  assert.throws(() => propagateStandardUncertainty({ ...good, value: Infinity }), /finite number/);
  assert.throws(() => propagateStandardUncertainty({ ...good, coverageFactor: 0 }), /positive number/);
  assert.throws(() => propagateStandardUncertainty({ ...good, correlation: [[1]] }), /unsupported fields/);
  assert.throws(() => propagateStandardUncertainty({
    ...good,
    components: [
      { name: "x", sensitivity: 1, standardUncertainty: 0.1 },
      { name: "x", sensitivity: 2, standardUncertainty: 0.2 }
    ]
  }), /unique/);
  assert.throws(() => propagateStandardUncertainty({
    ...good,
    components: [{ name: "x", sensitivity: 1, standardUncertainty: -0.1 }]
  }), /non-negative/);
  assert.throws(() => propagateStandardUncertainty({
    ...good,
    components: [{ name: "x", sensitivity: Infinity, standardUncertainty: 0.1 }]
  }), /sensitivity.*finite/);
  const sparse = [];
  sparse.length = 1;
  assert.throws(() => propagateStandardUncertainty({ value: 1, components: sparse }), /dense array/);
  assert.throws(() => propagateStandardUncertainty({
    value: 1,
    components: [{ name: "x", sensitivity: 1e308, standardUncertainty: 10 }]
  }), /finite numeric range/);
});

test("rejects property accessors instead of evaluating hidden caller logic", () => {
  const component = { name: "x", sensitivity: 1 };
  Object.defineProperty(component, "standardUncertainty", {
    enumerable: true,
    get() { throw new Error("must not run"); }
  });
  assert.throws(() => propagateStandardUncertainty({ value: 1, components: [component] }), /own data property/);
});
