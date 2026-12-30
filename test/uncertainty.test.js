import test from "node:test";
import assert from "node:assert/strict";
import { propagateStandardUncertainty } from "../src/domain/uncertainty.js";

const component = (name, sensitivity, standardUncertainty) => ({
  name, sensitivity, standardUncertainty
});

test("independent inputs preserve root-sum-square propagation", () => {
  const result = propagateStandardUncertainty({
    value: 10,
    components: [component("A", 1, 3), component("B", 1, 4)]
  });
  assert.equal(result.method, "first-order sensitivity-coefficient propagation; independent inputs");
  assert.equal(result.standardUncertainty, 5);
  assert.equal(result.expandedUncertainty, 10);
});

test("positive and negative correlations change the propagated uncertainty", () => {
  const components = [component("A", 1, 3), component("B", 1, 4)];
  const positive = propagateStandardUncertainty({
    value: 10, components, correlationMatrix: [[1, 0.5], [0.5, 1]]
  });
  const negative = propagateStandardUncertainty({
    value: 10, components, correlationMatrix: [[1, -0.5], [-0.5, 1]]
  });
  assert.ok(Math.abs(positive.standardUncertainty - Math.sqrt(37)) < 1e-12);
  assert.ok(Math.abs(negative.standardUncertainty - Math.sqrt(13)) < 1e-12);
  assert.match(positive.method, /correlated inputs/);
});

test("singular positive-semidefinite correlation matrices are accepted", () => {
  const result = propagateStandardUncertainty({
    value: 0,
    components: [component("A", 1, 3), component("B", 1, 4)],
    correlationMatrix: [[1, 1], [1, 1]]
  });
  assert.equal(result.standardUncertainty, 7);
  assert.equal(result.relativeStandardUncertainty, null);
});

test("correlated budget contributions preserve covariance cancellation and signed totals", () => {
  const result = propagateStandardUncertainty({
    value: 5,
    components: [component("A", 1, 3), component("B", -1, 4)],
    correlationMatrix: [[1, 0.9], [0.9, 1]]
  });
  assert.ok(result.components[0].varianceFraction < 0);
  assert.ok(result.components[1].varianceFraction > 1);
  const total = result.components.reduce((sum, item) => sum + item.varianceFraction, 0);
  assert.ok(Math.abs(total - 1) < 1e-12);
});

test("invalid dimensions, asymmetry, and non-PSD matrices are rejected", () => {
  const components = [component("A", 1, 1), component("B", 1, 1)];
  assert.throws(() => propagateStandardUncertainty({
    value: 1, components, correlationMatrix: [[1]]
  }), /square matrix/);
  assert.throws(() => propagateStandardUncertainty({
    value: 1, components, correlationMatrix: [[1, 0.2], [0.3, 1]]
  }), /symmetric/);
  assert.throws(() => propagateStandardUncertainty({
    value: 1,
    components: [component("A", 1, 1), component("B", 1, 1), component("C", 1, 1)],
    correlationMatrix: [[1, 0.9, 0.9], [0.9, 1, -0.9], [0.9, -0.9, 1]]
  }), /positive semidefinite/);
});


test("a zero total variance leaves normalized component budget shares undefined", () => {
  const result = propagateStandardUncertainty({
    value: 5,
    components: [component("A", 1, 3), component("B", 1, 3)],
    correlationMatrix: [[1, -1], [-1, 1]]
  });

  assert.equal(result.standardUncertainty, 0);
  assert.equal(result.expandedUncertainty, 0);
  assert.deepEqual(result.components.map(item => item.varianceFraction), [null, null]);
});

test("zero independent contributions also use undefined normalized budget shares", () => {
  const result = propagateStandardUncertainty({
    value: 5,
    components: [component("A", 1, 0), component("B", -2, 0)]
  });

  assert.equal(result.standardUncertainty, 0);
  assert.deepEqual(result.components.map(item => item.varianceFraction), [null, null]);
});
