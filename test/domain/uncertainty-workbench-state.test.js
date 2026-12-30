import test from "node:test";
import assert from "node:assert/strict";
import {
  addIndependentCorrelationDimension,
  removeCorrelationDimension
} from "../../src/domain/uncertainty-workbench-state.js";

test("adding an input preserves existing correlations and assumes independence for the new input", () => {
  const original = [
    [1, 0.35, -0.2],
    [0.35, 1, 0.1],
    [-0.2, 0.1, 1]
  ];
  const expanded = addIndependentCorrelationDimension(original);
  assert.deepEqual(expanded, [
    [1, 0.35, -0.2, 0],
    [0.35, 1, 0.1, 0],
    [-0.2, 0.1, 1, 0],
    [0, 0, 0, 1]
  ]);
  assert.deepEqual(original, [
    [1, 0.35, -0.2],
    [0.35, 1, 0.1],
    [-0.2, 0.1, 1]
  ]);
});

test("removing one input preserves all remaining pairwise correlations", () => {
  const matrix = [
    [1, 0.35, -0.2],
    [0.35, 1, 0.1],
    [-0.2, 0.1, 1]
  ];
  assert.deepEqual(removeCorrelationDimension(matrix, 1), [
    [1, -0.2],
    [-0.2, 1]
  ]);
});

test("correlation dimension operations reject malformed or impossible edits", () => {
  assert.throws(() => addIndependentCorrelationDimension([[1, 2], [2, 1]]), RangeError);
  assert.throws(() => addIndependentCorrelationDimension([[1, 0], [0]]), RangeError);
  assert.throws(() => removeCorrelationDimension([[1]], 0), RangeError);
  assert.throws(() => removeCorrelationDimension([[1, 0], [0, 1]], 2), RangeError);
});
