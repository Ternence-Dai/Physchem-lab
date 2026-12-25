const { normalizeNotebookRecords, assertNotebookStore } = require("../../utils/notebook");
const KEY = "physchem-mini-notebook-v1";
const FILTERS = Object.freeze(["all", "evidence-register", "native-extension", "formula-verified", "formula-review"]);

function matchesFilter(record, filter) {
  if (filter === "all") return true;
  if (filter === "evidence-register" || filter === "native-extension") return record.catalogueSource === filter;
  if (filter === "formula-verified") return record.formulaReferenceStatus === "verified";
  if (filter === "formula-review") return record.formulaReferenceStatus === "partially_verified" || record.formulaReferenceStatus === "not_yet_item_verified";
  return false;
}

function matchesQuery(record, query) {
  if (!query) return true;
  const parameterText = (record.parameters || []).map(item => [item.key, item.label, item.value, item.unit].join(" ")).join(" ");
  const resultText = (record.results || []).map(item => [item.label, item.value, item.display, item.unit].join(" ")).join(" ");
  const measurementText = (record.measurements || []).map(item =>
    [item.label, item.unit, item.measuredValue, item.modelValue, item.delta].join(" ")
  ).join(" ");
  const haystack = [
    record.id, record.experimentId, record.experimentName, record.note,
    record.modelId, record.modelVersion, record.equation, record.assumptions,
    record.catalogueSource, record.formulaReferenceStatus, record.formulaReferenceLabel,
    record.assumptionsStatus, record.assumptionsLabel,
    record.independentBenchmarkStatus, record.benchmarkLabel,
    record.measuredDatasetStatus, record.measuredDatasetLabel,
    record.verificationScopeLabel, parameterText, resultText, record.measurementSource, measurementText
  ].join(" ").toLocaleLowerCase();
  return haystack.includes(query);
}

Page({
  data: {
    records: [], allRecords: [], totalCount: 0, filteredCount: 0,
    query: "", activeFilter: "all", hasActiveFilters: false,
    filters: [
      { id: "all", label: "全部", count: 0 },
      { id: "evidence-register", label: "证据登记册", count: 0 },
      { id: "native-extension", label: "原生扩展", count: 0 },
      { id: "formula-verified", label: "公式已核查", count: 0 },
      { id: "formula-review", label: "公式待核查", count: 0 }
    ]
  },

  onShow() { this.load(); },

  load() {
    try {
      const raw = assertNotebookStore(wx.getStorageSync(KEY));
      const allRecords = normalizeNotebookRecords(raw);
      const counts = {
        all: allRecords.length,
        "evidence-register": allRecords.filter(row => row.catalogueSource === "evidence-register").length,
        "native-extension": allRecords.filter(row => row.catalogueSource === "native-extension").length,
        "formula-verified": allRecords.filter(row => row.formulaReferenceStatus === "verified").length,
        "formula-review": allRecords.filter(row => row.formulaReferenceStatus === "partially_verified" || row.formulaReferenceStatus === "not_yet_item_verified").length
      };
      this.setData({
        allRecords,
        totalCount: allRecords.length,
        filters: this.data.filters.map(item => ({ ...item, count: counts[item.id] }))
      });
      this.applyFilters();
    } catch (error) {
      this.setData({ records: [], allRecords: [], totalCount: 0, filteredCount: 0 });
      wx.showToast({ title: "本机记录读取失败", icon: "none" });
    }
  },

  chooseFilter(event) {
    const selected = event && event.currentTarget && event.currentTarget.dataset ? event.currentTarget.dataset.filter : "";
    if (!FILTERS.includes(selected)) return;
    this.setData({ activeFilter: selected });
    this.applyFilters();
  },

  onSearchInput(event) {
    const value = event && event.detail ? event.detail.value : "";
    this.setData({ query: typeof value === "string" ? value.slice(0, 100) : "" });
    this.applyFilters();
  },

  clearFilters() {
    this.setData({ query: "", activeFilter: "all" });
    this.applyFilters();
  },

  applyFilters() {
    const query = String(this.data.query || "").trim().toLocaleLowerCase();
    const filter = FILTERS.includes(this.data.activeFilter) ? this.data.activeFilter : "all";
    const records = (this.data.allRecords || []).filter(record => matchesFilter(record, filter) && matchesQuery(record, query));
    this.setData({ records, filteredCount: records.length, hasActiveFilters: Boolean(query || filter !== "all") });
  },

  removeRecord(event) {
    const id = String(event.currentTarget.dataset.id);
    wx.showModal({
      title: "删除实验记录",
      content: "该记录只保存在当前设备。删除后无法恢复，是否继续？",
      success: result => {
        if (!result.confirm) return;
        try {
          const rows = assertNotebookStore(wx.getStorageSync(KEY));
          let removed = false;
          const next = rows.filter(row => {
            if (!removed && row && typeof row === "object" && String(row.id) === id) { removed = true; return false; }
            return true;
          });
          if (!removed) throw new Error("记录已变化或已不存在");
          wx.setStorageSync(KEY, next);
          this.load();
        } catch (error) {
          wx.showToast({ title: "删除失败", icon: "none" });
        }
      }
    });
  },

  clearAll() {
    if (!this.data.allRecords.length) return;
    wx.showModal({
      title: "清空全部记录",
      content: "这会删除本机保存的全部实验观察记录，且无法恢复。",
      confirmColor: "#c65b46",
      success: result => {
        if (!result.confirm) return;
        try {
          wx.removeStorageSync(KEY);
          this.load();
        } catch (error) {
          wx.showToast({ title: "清空失败", icon: "none" });
        }
      }
    });
  }
});
