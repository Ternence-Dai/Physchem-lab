import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const root = new URL("../", import.meta.url);
const ui = await readFile(new URL("assets/js/uncertainty-workbench-v1.js", root), "utf8");
const html = await readFile(new URL("index.html", root), "utf8");
const worker = await readFile(new URL("service-worker.js", root), "utf8");

test("GUM UI commits correlation editor state only after domain validation", () => {
  assert.match(ui, /propagateStandardUncertainty\(\{ value, coverageFactor, components, correlationMatrix: matrix \}\)/);
  assert.match(ui, /correlations = result\.correlationMatrix\.map\(row => \[\.\.\.row\]\)/);
  assert.doesNotMatch(ui, /correlations = matrix;/);
});

test("invalid correlation input clears displayed contribution values", () => {
  assert.match(ui, /querySelectorAll\("\.uw-contribution"\)\.forEach\(cell => \{ cell\.textContent = "—"; \}\)/);
});

test("exact covariance cancellation is disclosed without fabricating a normalized share", () => {
  assert.match(ui, /result\.standardUncertainty === 0/);
  assert.match(ui, /总方差为0，归一化贡献比例未定义/);
  assert.match(ui, /component\.signedOutputContribution/);
  assert.doesNotMatch(ui, /component\.varianceFraction/);
});

test("row addition and removal use the last validated matrix, not an invalid editor draft", () => {
  assert.match(ui, /correlations = addIndependentCorrelationDimension\(correlations\)/);
  assert.match(ui, /correlations = removeCorrelationDimension\(correlations, index\)/);
  assert.doesNotMatch(ui, /const parsed = JSON\.parse\(host\.querySelector\('#uw-correlation-matrix'\)\.value\)/);
});

test("new local state helper is included in the offline service-worker shell", () => {
  assert.match(html, /uncertainty-workbench-v1\.js\?v=20261230-valid-correlation-state-v2/);
  assert.match(worker, /const CACHE = 'physchem-v24'/);
  assert.match(worker, /'\.\/src\/domain\/uncertainty-workbench-state\.js'/);
  assert.match(worker, /uncertainty-workbench-v1\.js\?v=20261230-valid-correlation-state-v2/);
});

test("service-worker precache script parses before PWA registration", () => {
  assert.doesNotThrow(() => new vm.Script(worker, { filename: "service-worker.js" }));
});
