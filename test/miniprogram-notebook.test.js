import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = await readFile(path.join(root, "miniprogram/utils/notebook.js"), "utf8");
const moduleRecord = { exports: {} };
runInNewContext(source, {
  module: moduleRecord,
  exports: moduleRecord.exports,
  Date,
  Number,
  Set,
  Math
}, { filename: "miniprogram/utils/notebook.js", timeout: 1000 });
const notebook = moduleRecord.exports;

const legacyRow = {
  id: 1700000000000,
  experimentId: "p1",
  experimentName: "抛体运动",
  note: "观察到射程随角度变化。",
  createdAt: "2026-12-24T00:00:00.000Z",
  results: [{ label: "射程", value: 104.48979591836735, display: "104.49", unit: "m" }]
};

test("legacy local notebook rows remain readable after the reproducibility schema extension", () => {
  const rows = notebook.normalizeNotebookRecords([legacyRow]);
  assert.equal(rows.length, 1);
  assert.deepEqual(Array.from(rows[0].parameters), []);
  assert.equal(rows[0].modelId, "");
  assert.equal(rows[0].assumptions, "");
});

test("new notebook snapshots preserve model identity, assumptions and every input parameter", () => {
  const input = {
    ...legacyRow,
    id: 1700000000001,
    modelId: "projectile",
    modelVersion: "1",
    equation: "x=v₀cosθ·t；y=v₀sinθ·t−½gt²",
    assumptions: "忽略空气阻力，发射与落地高度相同。",
    parameters: [
      { key: "v0", label: "初速度", value: 32, unit: "m/s" },
      { key: "angle", label: "发射角", value: 45, unit: "°" },
      { key: "g", label: "重力加速度", value: 9.8, unit: "m/s²" }
    ]
  };
  const record = notebook.createNotebookRecord(input);
  assert.equal(record.modelId, "projectile");
  assert.equal(record.modelVersion, "1");
  assert.equal(record.equation, input.equation);
  assert.equal(record.assumptions, input.assumptions);
  assert.equal(record.results[0].value, 104.48979591836735);
  assert.equal(record.parameters.length, 3);
  assert.equal(record.parameters[1].value, 45);
});

test("notebook sanitizer rejects invalid values, duplicate parameter keys and oversized snapshots", () => {
  const base = {
    ...legacyRow,
    id: 1700000000002,
    modelId: "projectile",
    modelVersion: "1",
    assumptions: "ideal model",
    parameters: [{ key: "v0", label: "Initial velocity", value: 32, unit: "m/s" }]
  };
  assert.equal(notebook.normalizeNotebookRecords([{ ...base, parameters: [{ ...base.parameters[0], value: Infinity }] }]).length, 0);
  assert.equal(notebook.normalizeNotebookRecords([{ ...base, results: [{ label: "R", value: Infinity, display: "NaN", unit: "m" }] }]).length, 0);
  assert.equal(notebook.normalizeNotebookRecords([{ ...base, parameters: [base.parameters[0], base.parameters[0]] }]).length, 0);
  assert.equal(notebook.normalizeNotebookRecords([{ ...base, parameters: Array.from({ length: 21 }, (_, i) => ({ key: "p" + i, label: "p", value: i, unit: "" })) }]).length, 0);
  assert.throws(() => notebook.createNotebookRecord({ ...base, assumptions: "x".repeat(2001) }), /实验记录内容不完整/);
});

test("raw storage preservation guard remains strict and does not rewrite damaged rows", () => {
  const raw = [legacyRow, { id: "damaged", note: "partial" }];
  assert.equal(notebook.assertNotebookStore(raw), raw);
  assert.throws(() => notebook.assertNotebookStore({ damaged: true }), /为保护现有数据/);
});

test("experiment save path and notebook UI expose reproducible inputs and model assumptions", async () => {
  const experiment = await readFile(path.join(root, "miniprogram/pages/experiment/index.js"), "utf8");
  const notebookWxml = await readFile(path.join(root, "miniprogram/pages/notebook/index.wxml"), "utf8");
  assert.match(experiment, /modelId:this\.data\.experiment\.model/);
  assert.match(experiment, /parameters:this\.data\.fields\.map/);
  assert.match(experiment, /assumptions:this\.data\.assumption/);
  assert.match(notebookWxml, /item\.parameters/);
  assert.match(notebookWxml, /item\.assumptions/);
  assert.match(notebookWxml, /模型输出，非实测/);
});
