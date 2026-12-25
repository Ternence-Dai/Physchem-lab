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
const experimentRouteSource = await readFile(path.join(root, "miniprogram/utils/experiment-route.js"), "utf8");
const experimentRouteModule = { exports: {} };
runInNewContext(experimentRouteSource, {
  module: experimentRouteModule,
  exports: experimentRouteModule.exports,
  Array
}, { filename: "miniprogram/utils/experiment-route.js", timeout: 1000 });
const experimentRoute = experimentRouteModule.exports;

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
      if (name === "../../utils/experiment-route") return experimentRoute;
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

test("notebook search and evidence filters compose over the full local record snapshot", async () => {
  const pageSource = await readFile(path.join(root, "miniprogram/pages/notebook/index.js"), "utf8");
  const fixture = [
    notebook.createNotebookRecord({
      ...legacyRow, id: "R-VERIFIED", experimentId: "p1", experimentName: "抛体运动",
      note: "低角度射程观察", modelId: "projectile", modelVersion: "1.0.0",
      equation: "x = v cos(theta) t", assumptions: "忽略空气阻力",
      catalogueSource: "evidence-register", formulaReferenceStatus: "verified",
      formulaReferenceLabel: "公式来源已核查", independentBenchmarkStatus: "verified",
      benchmarkLabel: "解析基准通过", measuredDatasetStatus: "not_supplied",
      measuredDatasetLabel: "无实测数据集", verificationScopeLabel: "计算器回归",
      parameters: [{ key: "angle", label: "发射角", value: 25, unit: "°" }],
      results: [{ label: "射程", value: 50, display: "50", unit: "m" }]
    }),
    notebook.createNotebookRecord({
      ...legacyRow, id: "R-REVIEW", experimentId: "p2", experimentName: "单摆",
      note: "待核查的公式来源", modelId: "pendulum", modelVersion: "1.0.0",
      equation: "T = 2pi sqrt(L/g)", assumptions: "小角度近似",
      catalogueSource: "evidence-register", formulaReferenceStatus: "partially_verified",
      formulaReferenceLabel: "部分来源待核验", independentBenchmarkStatus: "verified",
      benchmarkLabel: "解析基准通过", measuredDatasetStatus: "not_supplied",
      measuredDatasetLabel: "无实测数据集", verificationScopeLabel: "理想模型",
      parameters: [{ key: "length", label: "摆长", value: 1, unit: "m" }],
      results: [{ label: "周期", value: 2, display: "2", unit: "s" }]
    }),
    notebook.createNotebookRecord({
      ...legacyRow, id: "X-REVIEW", experimentId: "p9", experimentName: "能斯特方程",
      note: "电势与活度比", modelId: "nernstPotential", modelVersion: "1.0.0",
      equation: "E = E° - RT/nF ln Q", assumptions: "Q 使用活度定义",
      catalogueSource: "native-extension", formulaReferenceStatus: "not_yet_item_verified",
      formulaReferenceLabel: "公式来源待逐项登记", independentBenchmarkStatus: "verified",
      benchmarkLabel: "解析基准通过", measuredDatasetStatus: "not_supplied",
      measuredDatasetLabel: "无实测数据集", verificationScopeLabel: "公式/解析基准口径核查",
      parameters: [{ key: "electronCount", label: "电子转移数", value: 1, unit: "e-" }],
      results: [{ label: "反应电势", value: .28, display: "0.28", unit: "V" }]
    }),
    notebook.createNotebookRecord({
      ...legacyRow, id: "X-VERIFIED", experimentId: "p10", experimentName: "法拉第电解",
      note: "质量与电量计算", modelId: "faradayElectrolysis", modelVersion: "1.0.0",
      equation: "m = MIt/nF", assumptions: "100% 法拉第效率",
      catalogueSource: "native-extension", formulaReferenceStatus: "verified",
      formulaReferenceLabel: "公式来源已核查", independentBenchmarkStatus: "verified",
      benchmarkLabel: "解析基准通过", measuredDatasetStatus: "not_supplied",
      measuredDatasetLabel: "无实测数据集", verificationScopeLabel: "模型解析回归",
      parameters: [{ key: "currentA", label: "电流", value: 2, unit: "A" }],
      results: [{ label: "理论质量", value: 1, display: "1", unit: "g" }]
    })
  ];
  let definition;
  let stored = fixture.slice();
  const wx = {
    getStorageSync(key) { assert.equal(key, "physchem-mini-notebook-v1"); return stored; },
    setStorageSync(key, value) { assert.equal(key, "physchem-mini-notebook-v1"); stored = value; },
    removeStorageSync(key) { assert.equal(key, "physchem-mini-notebook-v1"); stored = []; },
    showToast() {},
    showModal(options) { options.success({ confirm: true }); }
  };
  runInNewContext(pageSource, {
    Page(value) { definition = value; },
    require(name) {
      if (name === "../../utils/notebook") return notebook;
      throw new Error("Unexpected notebook page dependency: " + name);
    },
    wx, Date, String, Number, Object
  }, { filename: "miniprogram/pages/notebook/index.js", timeout: 1000 });
  const page = { ...definition, data: { ...definition.data }, setData(patch) { this.data = { ...this.data, ...patch }; } };
  page.onShow();
  assert.equal(page.data.totalCount, 4);
  assert.equal(page.data.filteredCount, 4);
  assert.equal(page.data.filters.find(item => item.id === "evidence-register").count, 2);
  assert.equal(page.data.filters.find(item => item.id === "native-extension").count, 2);
  assert.equal(page.data.filters.find(item => item.id === "formula-verified").count, 2);
  assert.equal(page.data.filters.find(item => item.id === "formula-review").count, 2);

  page.chooseFilter({ currentTarget: { dataset: { filter: "formula-review" } } });
  assert.equal(page.data.filteredCount, 2);
  page.onSearchInput({ detail: { value: "nernstPotential" } });
  assert.equal(page.data.filteredCount, 1);
  assert.equal(page.data.records[0].id, "X-REVIEW");

  page.chooseFilter({ currentTarget: { dataset: { filter: "evidence-register" } } });
  assert.equal(page.data.filteredCount, 0);
  assert.equal(page.data.totalCount, 4);
  page.onSearchInput({ detail: { value: "摆长" } });
  assert.equal(page.data.filteredCount, 1);
  assert.equal(page.data.records[0].id, "R-REVIEW");

  page.onSearchInput({ detail: { value: "无此关键词" } });
  assert.equal(page.data.filteredCount, 0);
  assert.equal(page.data.allRecords.length, 4);
  page.clearFilters();
  assert.equal(page.data.filteredCount, 4);

  page.chooseFilter({ currentTarget: { dataset: { filter: "native-extension" } } });
  assert.equal(page.data.filteredCount, 2);
  page.removeRecord({ currentTarget: { dataset: { id: "X-REVIEW" } } });
  assert.equal(stored.length, 3);
  assert.equal(page.data.filteredCount, 1);
  assert.equal(page.data.records[0].id, "X-VERIFIED");

  page.onSearchInput({ detail: { value: "no-match" } });
  assert.equal(page.data.filteredCount, 0);
  page.clearAll();
  assert.equal(stored.length, 0);
  assert.equal(page.data.totalCount, 0);
});

test("raw storage preservation guard remains strict and does not rewrite damaged rows", () => {
  const raw = [legacyRow, { id: "damaged", note: "partial" }];
  assert.equal(notebook.assertNotebookStore(raw), raw);
  assert.throws(() => notebook.assertNotebookStore({ damaged: true }), /为保护现有数据/);
});

test("experiment save path and notebook UI expose reproducible inputs and model assumptions", async () => {
  const experiment = await readFile(path.join(root, "miniprogram/pages/experiment/index.js"), "utf8");
  const notebookWxml = await readFile(path.join(root, "miniprogram/pages/notebook/index.wxml"), "utf8");
  assert.ok(experiment.includes("modelId: item.model"));
  assert.ok(experiment.includes("modelVersion: item.modelVersion"));
  assert.ok(experiment.includes("catalogueSource: item.catalogueSource"));
  assert.ok(experiment.includes("independentBenchmarkStatus: item.independentBenchmarkStatus"));
  assert.ok(experiment.includes("verificationScopeLabel: item.verificationScopeLabel"));
  assert.ok(experiment.includes("parameters: this.data.fields.map"));
  assert.ok(experiment.includes("assumptions: this.data.assumption"));
  assert.ok(experiment.includes("buildManualMeasurementEntries"));
  assert.ok(notebookWxml.includes("item.parameters"));
  assert.ok(notebookWxml.includes("item.assumptions"));
  assert.match(notebookWxml, /模型输出，非实测/);
});


test("manual measurement entries are validated and compared with the saved model output", () => {
  const entries = notebook.buildManualMeasurementEntries([
    { label: "射程", unit: "m", measuredValue: "99.75", uncertainty: "0.25" },
    { label: "飞行时间", unit: "s", measuredValue: "", uncertainty: "" }
  ]);
  assert.deepEqual(JSON.parse(JSON.stringify(entries)), [
    { label: "射程", unit: "m", measuredValue: 99.75, uncertainty: 0.25 }
  ]);

  const record = notebook.createNotebookRecord({
    ...legacyRow,
    id: 1700000000009,
    results: [{ label: "射程", value: 100, display: "100.00", unit: "m" }],
    measurementSource: "manual",
    measurements: entries
  });
  assert.equal(record.measurementSource, "manual");
  assert.equal(record.measurements.length, 1);
  assert.equal(record.measurements[0].modelValue, 100);
  assert.equal(record.measurements[0].delta, -0.25);
  assert.equal(record.measurements[0].measuredDisplay, "99.7500");
  assert.equal(record.measurements[0].uncertainty, 0.25);
});

test("manual measurement capture rejects malformed values, unmatched results and unsupported sources", () => {
  assert.throws(() => notebook.buildManualMeasurementEntries([{ label: "R", unit: "m", measuredValue: "0x10", uncertainty: "" }]), /有限数字/);
  assert.throws(() => notebook.buildManualMeasurementEntries([{ label: "R", unit: "m", measuredValue: "1", uncertainty: "-0.1" }]), /大于或等于零/);
  assert.throws(() => notebook.buildManualMeasurementEntries([{ label: "R", unit: "m", measuredValue: "", uncertainty: "0.1" }]), /必须先填写实测值/);
  assert.throws(() => notebook.buildManualMeasurementEntries([{ label: "R", unit: "m", measuredValue: "Infinity", uncertainty: "" }]), /有限数字/);

  const base = {
    ...legacyRow,
    id: 1700000000010,
    results: [{ label: "Model range", value: 10, display: "10", unit: "m" }],
    measurements: [{ label: "Different quantity", unit: "m", measuredValue: 9 }]
  };
  assert.throws(() => notebook.createNotebookRecord({ ...base, measurementSource: "manual" }), /实验记录内容不完整/);
  assert.throws(() => notebook.createNotebookRecord({
    ...base,
    measurements: [{ label: "Model range", unit: "m", measuredValue: 9 }],
    measurementSource: "sensor-auto"
  }), /实验记录内容不完整/);
  assert.throws(() => notebook.createNotebookRecord({
    ...base,
    measurements: [{ label: "Model range", unit: "m", measuredValue: 9, uncertainty: -1 }],
    measurementSource: "manual"
  }), /实验记录内容不完整/);
});

test("legacy records remain readable without fabricated measurement metadata", () => {
  const record = notebook.normalizeNotebookRecords([legacyRow])[0];
  assert.equal(record.measurementSource, "");
  assert.deepEqual(Array.from(record.measurements), []);
});

test("experiment and notebook UI expose manual measurements and explicit residual labels", async () => {
  const experiment = await readFile(path.join(root, "miniprogram/pages/experiment/index.js"), "utf8");
  const experimentMarkup = await readFile(path.join(root, "miniprogram/pages/experiment/index.wxml"), "utf8");
  const notebookMarkup = await readFile(path.join(root, "miniprogram/pages/notebook/index.wxml"), "utf8");
  assert.match(experiment, /buildManualMeasurementEntries/);
  assert.match(experiment, /measurementSource: measurements.length \? "manual" : ""/);
  assert.match(experimentMarkup, /bindinput="onMeasuredInput"/);
  assert.match(experimentMarkup, /MANUAL MEASUREMENT/);
  assert.ok(notebookMarkup.includes("未经仪器/数据文件核验"));
  assert.match(notebookMarkup, /measurement\.deltaDisplay/);

});


test("experiment page saves a manual measurement, uncertainty and model residual into the notebook", async () => {
  const domainSource = await readFile(path.join(root, "miniprogram/utils/domain.js"), "utf8");
  const domainModule = { exports: {} };
  runInNewContext(domainSource, {
    module: domainModule,
    exports: domainModule.exports,
    Math,
    Number,
    Error
  }, { filename: "miniprogram/utils/domain.js", timeout: 1000 });

  const experimentSource = await readFile(path.join(root, "miniprogram/pages/experiment/index.js"), "utf8");
  let definition;
  let stored = [];
  const toasts = [];
  const wx = {
    getStorageSync(key) { assert.equal(key, "physchem-mini-notebook-v1"); return stored; },
    setStorageSync(key, value) { assert.equal(key, "physchem-mini-notebook-v1"); stored = value; },
    showToast(value) { toasts.push(value); },
    switchTab() {}
  };
  runInNewContext(experimentSource, {
    Page(value) { definition = value; },
    require(name) {
      if (name === "../../data/experiments") return experiments;
      if (name === "../../utils/domain") return domainModule.exports;
      if (name === "../../utils/notebook") return notebook;
      if (name === "../../utils/experiment-route") return experimentRoute;
      throw new Error("Unexpected experiment page dependency: " + name);
    },
    wx,
    Date,
    Number,
    String,
    Set,
    Object
  }, { filename: "miniprogram/pages/experiment/index.js", timeout: 1000 });

  const page = {
    ...definition,
    data: { ...definition.data },
    setData(patch) { this.data = { ...this.data, ...patch }; }
  };
  page.onLoad({ id: "p1" });
  assert.equal(page.data.canCalculate, true);
  assert.equal(page.data.measurementInputs.length, 5);
  page.onMeasuredInput({
    currentTarget: { dataset: { index: "0", field: "measuredValue" } },
    detail: { value: "22.6" }
  });
  page.onMeasuredInput({
    currentTarget: { dataset: { index: "0", field: "uncertainty" } },
    detail: { value: "0.1" }
  });
  page.onNoteInput({ detail: { value: "人工测量记录：与理想模型存在小幅偏差。" } });
  page.saveNote();
  assert.equal(stored.length, 1);
  assert.equal(stored[0].measurementSource, "manual");
  assert.equal(stored[0].measurements[0].label, "水平速度");
  assert.equal(stored[0].measurements[0].measuredValue, 22.6);
  assert.equal(stored[0].measurements[0].uncertainty, 0.1);
  assert.ok(Number.isFinite(stored[0].measurements[0].delta));
  assert.equal(stored[0].measurements[0].modelValue, stored[0].results[0].value);
  assert.equal(page.data.measurementInputs[0].measuredValue, "");

  page.onMeasuredInput({
    currentTarget: { dataset: { index: "0", field: "measuredValue" } },
    detail: { value: "0x10" }
  });
  page.onNoteInput({ detail: { value: "不合法数值应被拒绝。" } });
  page.saveNote();
  assert.equal(stored.length, 1);
  assert.match(page.data.measurementError, /有限数字/);
});
