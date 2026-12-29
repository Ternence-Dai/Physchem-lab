import test from "node:test";
import assert from "node:assert/strict";
import { csvCell, parseFiniteInput, varianceBarPresentation } from "../assets/js/uncertainty-budget-format-v1.js";

test("blank and non-finite numeric fields never become silent zero values", () => {
  assert.ok(Number.isNaN(parseFiniteInput("")));
  assert.ok(Number.isNaN(parseFiniteInput("   ")));
  assert.ok(Number.isNaN(parseFiniteInput("Infinity")));
  assert.ok(Number.isNaN(parseFiniteInput("not-a-number")));
  assert.equal(parseFiniteInput("0"), 0);
  assert.equal(parseFiniteInput("-1.25"), -1.25);
  assert.equal(parseFiniteInput(2.5), 2.5);
});

test("correlated variance contributions retain signed values and scale symmetrically", () => {
  assert.deepEqual(varianceBarPresentation(-0.25, 0.5), {
    direction: "negative",
    widthPercent: 25,
    signedPercent: -25
  });
  assert.deepEqual(varianceBarPresentation(0.75, 0.5), {
    direction: "positive",
    widthPercent: 50,
    signedPercent: 75
  });
  assert.equal(varianceBarPresentation(0, 0).widthPercent, 0);
  assert.throws(() => varianceBarPresentation(Number.NaN, 1), RangeError);
});

test("CSV text cells neutralize spreadsheet formula prefixes without changing numeric values", () => {
  assert.equal(csvCell("=1+1"), '"\'=1+1"');
  assert.equal(csvCell("  @SUM(A1:A2)"), '"\'  @SUM(A1:A2)"');
  assert.equal(csvCell('sensor "A"'), '"sensor ""A"""');
  assert.equal(csvCell(-1), '"-1"');
});
