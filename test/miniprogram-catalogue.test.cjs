const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
function loadWechatModule(relativePath) {
  const file = path.join(root, relativePath);
  const moduleRecord = { exports: {} };
  vm.runInNewContext(fs.readFileSync(file, "utf8"), {
    module: moduleRecord,
    exports: moduleRecord.exports,
    Date,
    Math,
    Number,
    String,
    Set,
    Map
  }, { filename: relativePath, timeout: 1000 });
  return moduleRecord.exports;
}
const experiments = loadWechatModule("miniprogram/data/experiments.js");

test("catalogue contains 108 evidence-register experiments plus two native extensions", () => {
  assert.equal(experiments.length, 110);
  assert.equal(new Set(experiments.map(item => item.id)).size, 110);
  const registered = experiments.filter(item => item.catalogueSource === "evidence-register");
  const extensions = experiments.filter(item => item.catalogueSource === "native-extension");
  assert.equal(registered.length, 108);
  assert.equal(extensions.length, 2);
  assert.deepEqual(extensions.map(item => item.id).sort(), ["p10", "p9"]);
  assert.equal(registered.filter(item => item.category === "物理").length, 46);
  assert.equal(registered.filter(item => item.category === "化学").length, 62);
  assert.ok(experiments.every(item => item.name && item.code && Array.isArray(item.tags)));
});

test("only the six implemented and independently benchmarked native models are executable", () => {
  const available = experiments.filter(item => item.state === "available");
  assert.deepEqual(available.map(item => item.id).sort(), ["p1", "p2", "p3", "p4", "p9", "p10"]);
  assert.ok(available.every(item => item.model && item.independentBenchmarkStatus === "verified"));
  const pending = experiments.filter(item => item.state !== "available");
  assert.equal(pending.length, 104);
  assert.ok(pending.every(item => item.model === null));
});

test("all catalogue rows preserve evidence and model metadata without implying measurement", () => {
  const formulaStates = new Set(["verified", "partially_verified", "not_yet_item_verified"]);
  const benchmarkStates = new Set(["verified", "not_supplied"]);
  for (const item of experiments) {
    assert.ok(formulaStates.has(item.formulaReferenceStatus), item.id);
    assert.ok(benchmarkStates.has(item.independentBenchmarkStatus), item.id);
    assert.ok(["documented", "not_structured"].includes(item.assumptionsStatus), item.id);
    assert.equal(item.measuredDatasetStatus, "not_supplied", item.id);
    assert.ok(Number.isInteger(item.formulaCount) && item.formulaCount >= 0, item.id);
    assert.ok(Number.isInteger(item.parameterCount) && item.parameterCount >= 0, item.id);
  }
});

function loadCataloguePage() {
  let definition;
  const navigations = [];
  const toasts = [];
  const source = fs.readFileSync(path.join(root, "miniprogram/pages/catalogue/index.js"), "utf8");
  vm.runInNewContext(source, {
    Page(value) { definition = value; },
    require(name) {
      if (name === "../../data/experiments") return experiments;
      throw new Error("Unexpected catalogue dependency: " + name);
    },
    wx: {
      navigateTo(value) { navigations.push(value); },
      showToast(value) { toasts.push(value); }
    }
  }, { filename: "miniprogram/pages/catalogue/index.js", timeout: 1000 });
  const page = {
    ...definition,
    data: { ...definition.data },
    setData(patch) { this.data = { ...this.data, ...patch }; }
  };
  return { page, navigations, toasts };
}

test("catalogue search finds names and topic tags and combines with category filters", () => {
  const { page } = loadCataloguePage();
  page.onLoad();
  assert.equal(page.data.visibleCount, 110);
  page.onSearchInput({ detail: { value: "吉布斯自由能" } });
  assert.ok(page.data.experiments.some(item => item.id === "k38"));
  assert.ok(page.data.visibleCount > 0);
  page.chooseCategory({ currentTarget: { dataset: { category: "化学" } } });
  assert.ok(page.data.experiments.every(item => item.category === "化学"));
  page.onSearchInput({ detail: { value: "圆周" } });
  assert.ok(page.data.experiments.every(item => item.category === "化学"));
});

test("catalogue exposes empty and reset states and rejects unknown route IDs", () => {
  const { page, navigations, toasts } = loadCataloguePage();
  page.onLoad();
  page.onSearchInput({ detail: { value: "不存在的实验" } });
  assert.equal(page.data.isEmpty, true);
  assert.equal(page.data.visibleCount, 0);
  page.clearSearch();
  page.chooseCategory({ currentTarget: { dataset: { category: "全部" } } });
  assert.equal(page.data.visibleCount, 110);
  page.openExperiment({ currentTarget: { dataset: { id: "p10" } } });
  assert.equal(navigations[0].url, "/pages/experiment/index?id=p10");
  page.openExperiment({ currentTarget: { dataset: { id: "bad-id" } } });
  assert.equal(toasts.length, 1);
});

test("catalogue UI surfaces search, evidence state and migration boundaries", () => {
  const wxml = fs.readFileSync(path.join(root, "miniprogram/pages/catalogue/index.wxml"), "utf8");
  assert.match(wxml, /bindinput="onSearchInput"/);
  assert.match(wxml, /item\.formulaReferenceLabel/);
  assert.match(wxml, /item\.benchmarkLabel/);
  assert.match(wxml, /item\.assumptionsLabel/);
  assert.match(wxml, /item\.measuredDatasetLabel/);
  assert.match(wxml, /原生迁移审核中/);
  assert.match(wxml, /108 项证据登记目录/);
});
