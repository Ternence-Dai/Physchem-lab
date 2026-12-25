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
const experimentDataSource = await readFile(path.join(root, "miniprogram/data/experiments.js"), "utf8");
const experimentDataModule = { exports: {} };
runInNewContext(experimentDataSource, {
  module: experimentDataModule,
  exports: experimentDataModule.exports
}, { filename: "miniprogram/data/experiments.js", timeout: 1000 });
const experiments = experimentDataModule.exports;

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
    modelVersion: "1.0.0",
    equation: "x=v₀cosθ·t；y=v₀sinθ·t−½gt²",
    assumptions: "忽略空气阻力，发射与落地高度相同。",
    catalogueSource: "evidence-register",
    formulaReferenceStatus: "verified",
    formulaReferenceLabel: "公式来源已逐项核查",
    assumptionsStatus: "documented",
    assumptionsLabel: "假设已记录",
    independentBenchmarkStatus: "verified",
    benchmarkLabel: "解析基准已登记",
    measuredDatasetStatus: "not_supplied",
    measuredDatasetLabel: "未提供实测数据集",
    verificationScopeLabel: "公式/解析基准口径核查，不代表软件或实验验证",
    parameters: [
      { key: "v0", label: "初速度", value: 32, unit: "m/s" },
      { key: "angle", label: "发射角", value: 45, unit: "°" },
      { key: "g", label: "重力加速度", value: 9.8, unit: "m/s²" }
    ]
  };
  const record = notebook.createNotebookRecord(input);
  assert.equal(record.modelId, "projectile");
  assert.equal(record.modelVersion, "1.0.0");
  assert.equal(record.equation, input.equation);
  assert.equal(record.catalogueSource, "evidence-register");
  assert.equal(record.formulaReferenceStatus, "verified");
  assert.equal(record.independentBenchmarkStatus, "verified");
  assert.equal(record.measuredDatasetStatus, "not_supplied");
  assert.equal(record.verificationScopeLabel, input.verificationScopeLabel);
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

test("legacy notes receive no fabricated evidence metadata", () => {
  const record = notebook.normalizeNotebookRecords([legacyRow])[0];
  assert.equal(record.catalogueSource, "");
  assert.equal(record.formulaReferenceStatus, "");
  assert.equal(record.independentBenchmarkStatus, "");
  assert.equal(record.measuredDatasetStatus, "");
  assert.equal(record.verificationScopeLabel, "");
});

test("catalogue evidence snapshots preserve all six native model states", () => {
  const native = experiments.filter(item => item.state === "available");
  assert.equal(native.length, 6);
  assert.ok(native.every(item => item.modelVersion === "1.0.0"));
  for (const item of native) {
    const record = notebook.createNotebookRecord({
      ...legacyRow,
      id: "evidence-" + item.id,
      experimentId: item.id,
      experimentName: item.name,
      modelId: item.model,
      modelVersion: item.modelVersion,
      equation: item.equation,
      assumptions: "保存时实验页模型假设。",
      catalogueSource: item.catalogueSource,
      formulaReferenceStatus: item.formulaReferenceStatus,
      formulaReferenceLabel: item.formulaReferenceLabel,
      assumptionsStatus: item.assumptionsStatus,
      assumptionsLabel: item.assumptionsLabel,
      independentBenchmarkStatus: item.independentBenchmarkStatus,
      benchmarkLabel: item.benchmarkLabel,
      measuredDatasetStatus: item.measuredDatasetStatus,
      measuredDatasetLabel: item.measuredDatasetLabel,
      verificationScopeLabel: item.verificationScopeLabel
    });
    assert.equal(record.modelVersion, "1.0.0");
    assert.equal(record.catalogueSource, item.catalogueSource);
    assert.equal(record.formulaReferenceStatus, item.formulaReferenceStatus);
    assert.equal(record.independentBenchmarkStatus, item.independentBenchmarkStatus);
    assert.equal(record.measuredDatasetStatus, item.measuredDatasetStatus);
    assert.equal(record.verificationScopeLabel, item.verificationScopeLabel);
  }
  const nernst = native.find(item => item.id === "p9");
  assert.equal(nernst.formulaReferenceStatus, "not_yet_item_verified");
  assert.equal(nernst.independentBenchmarkStatus, "verified");
  assert.equal(nernst.measuredDatasetStatus, "not_supplied");
});

test("experiment page save writes the current model version and evidence provenance to device storage", async () => {
  const experimentPageSource = await readFile(path.join(root, "miniprogram/pages/experiment/index.js"), "utf8");
  const p9 = experiments.find(item => item.id === "p9");
  let definition;
  let stored = null;
  const toastMessages = [];
  const wx = {
    getStorageSync(key) {
      assert.equal(key, "physchem-mini-notebook-v1");
      return stored;
    },
    setStorageSync(key, value) {
      assert.equal(key, "physchem-mini-notebook-v1");
      stored = value;
    },
    showToast(value) { toastMessages.push(value); }
  };
  runInNewContext(experimentPageSource, {
    Page(value) { definition = value; },
    require(name) {
      if (name === "../../data/experiments") return experiments;
      if (name === "../../utils/domain") {
        return {
          nernstPotentialFromLog10Quotient() { return 0.28084065031318817; },
          faradayElectrolysis() { return { chargeC: 1, electronMoles: 1, productMoles: 1, theoreticalMassG: 1, efficiencyAdjustedMassG: 1 }; }
        };
      }
      if (name === "../../utils/notebook") return notebook;
      throw new Error("Unexpected experiment page dependency: " + name);
    },
    wx,
    Date,
    Number,
    Math
  }, { filename: "miniprogram/pages/experiment/index.js", timeout: 1000 });
  const page = {
    ...definition,
    data: {
      ...definition.data,
      experiment: p9,
      assumption: "Q 由热力学活度定义。",
      fields: [
        { key: "standardPotentialV", label: "标准电势 E°", value: 0.34, unit: "V" },
        { key: "electronCount", label: "电子转移数 n", value: 1, unit: "e⁻" }
      ],
      results: [{ label: "反应电势 E", value: 0.28084065031318817, display: "0.28084", unit: "V" }],
      note: "本次记录核对 p9 模型证据状态。"
    },
    setData(patch) { this.data = { ...this.data, ...patch }; }
  };
  page.saveNote();
  assert.equal(stored.length, 1);
  assert.equal(stored[0].modelId, "nernstPotential");
  assert.equal(stored[0].modelVersion, "1.0.0");
  assert.equal(stored[0].catalogueSource, "native-extension");
  assert.equal(stored[0].formulaReferenceStatus, "not_yet_item_verified");
  assert.equal(stored[0].independentBenchmarkStatus, "verified");
  assert.equal(stored[0].measuredDatasetStatus, "not_supplied");
  assert.equal(stored[0].verificationScopeLabel, p9.verificationScopeLabel);
  assert.equal(stored[0].parameters.length, 2);
  assert.equal(stored[0].results[0].value, 0.28084065031318817);
  assert.equal(page.data.note, "");
  assert.match(toastMessages.at(-1).title, /保存在本机/);
});

test("notebook evidence fields reject oversized or control-character content", () => {
  const base = {
    ...legacyRow,
    id: 1700000000010,
    catalogueSource: "evidence-register",
    formulaReferenceLabel: "公式来源已核查",
    verificationScopeLabel: "范围清晰"
  };
  assert.equal(notebook.normalizeNotebookRecords([{ ...base, formulaReferenceLabel: "x".repeat(241) }]).length, 0);
  assert.equal(notebook.normalizeNotebookRecords([{ ...base, verificationScopeLabel: "ok\nforged" }]).length, 0);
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
  assert.match(experiment, /modelVersion:this\.data\.experiment\.modelVersion/);
  assert.match(experiment, /catalogueSource:this\.data\.experiment\.catalogueSource/);
  assert.match(experiment, /independentBenchmarkStatus:this\.data\.experiment\.independentBenchmarkStatus/);
  assert.match(experiment, /verificationScopeLabel:this\.data\.experiment\.verificationScopeLabel/);
  assert.match(experiment, /parameters:this\.data\.fields\.map/);
  assert.match(experiment, /assumptions:this\.data\.assumption/);
  assert.match(notebookWxml, /item\.parameters/);
  assert.match(notebookWxml, /item\.assumptions/);
  assert.match(notebookWxml, /模型输出，非实测/);
});
