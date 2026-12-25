const experiments = require("../../data/experiments");

function unique(values) {
  return [...new Set(values.filter(value => typeof value === "string" && value.trim()))];
}

Page({
  data: {
    allExperiments: [],
    experiments: [],
    filters: ["全部"],
    activeFilter: "全部",
    stateFilterOptions: [],
    activeStateFilter: "all",
    evidenceFilterOptions: [],
    activeEvidenceFilter: "all",
    query: "",
    manifestCount: 108,
    extensionCount: 2,
    availableCount: 0,
    reviewCount: 0,
    visibleCount: 0,
    isEmpty: false
  },

  onLoad() {
    this.refresh();
  },

  refresh() {
    const categories = unique(experiments.map(item => item.category));
    const tags = unique(experiments.flatMap(item => item.tags || []))
      .filter(tag => !categories.includes(tag));
    const filters = ["全部", ...categories, ...tags];
    const availableCount = experiments.filter(item => item.state === "available").length;
    const reviewCount = experiments.length - availableCount;
    const count = predicate => experiments.filter(predicate).length;
    const stateFilterOptions = [
      { id: "all", label: "全部状态", count: experiments.length },
      { id: "available", label: "原生可计算", count: availableCount },
      { id: "review", label: "待迁移审核", count: reviewCount }
    ];
    const evidenceFilterOptions = [
      { id: "all", label: "全部证据", count: experiments.length },
      { id: "formula-verified", label: "公式已核查", count: count(item => item.formulaReferenceStatus === "verified") },
      { id: "formula-partial", label: "公式部分核查", count: count(item => item.formulaReferenceStatus === "partially_verified") },
      { id: "formula-pending", label: "公式待逐项核查", count: count(item => item.formulaReferenceStatus === "not_yet_item_verified") },
      { id: "assumptions-documented", label: "假设已记录", count: count(item => item.assumptionsStatus === "documented") },
      { id: "assumptions-unstructured", label: "假设未结构化", count: count(item => item.assumptionsStatus === "not_structured") },
      { id: "benchmark-verified", label: "解析基准已登记", count: count(item => item.independentBenchmarkStatus === "verified") },
      { id: "benchmark-missing", label: "尚无解析基准", count: count(item => item.independentBenchmarkStatus === "not_supplied") },
      { id: "measured-supplied", label: "实测数据集已登记", count: count(item => item.measuredDatasetStatus !== "not_supplied") }
    ];
    this.setData({
      allExperiments: experiments,
      filters,
      stateFilterOptions,
      evidenceFilterOptions,
      manifestCount: count(item => item.catalogueSource === "evidence-register"),
      extensionCount: count(item => item.catalogueSource === "native-extension"),
      availableCount,
      reviewCount
    });
    this.applyFilters();
  },

  applyFilters() {
    const filter = this.data.activeFilter;
    const stateFilter = this.data.activeStateFilter || "all";
    const evidenceFilter = this.data.activeEvidenceFilter || "all";
    const query = String(this.data.query || "").trim().toLowerCase();
    const all = this.data.allExperiments || [];
    const visible = all.filter(item => {
      const matchesCategory = filter === "全部" ||
        item.category === filter ||
        (Array.isArray(item.tags) && item.tags.includes(filter));
      const matchesState = stateFilter === "all" ||
        (stateFilter === "available" && item.state === "available") ||
        (stateFilter === "review" && item.state === "review");
      const matchesEvidence = evidenceFilter === "all" ||
        (evidenceFilter === "formula-verified" && item.formulaReferenceStatus === "verified") ||
        (evidenceFilter === "formula-partial" && item.formulaReferenceStatus === "partially_verified") ||
        (evidenceFilter === "formula-pending" && item.formulaReferenceStatus === "not_yet_item_verified") ||
        (evidenceFilter === "assumptions-documented" && item.assumptionsStatus === "documented") ||
        (evidenceFilter === "assumptions-unstructured" && item.assumptionsStatus === "not_structured") ||
        (evidenceFilter === "benchmark-verified" && item.independentBenchmarkStatus === "verified") ||
        (evidenceFilter === "benchmark-missing" && item.independentBenchmarkStatus === "not_supplied") ||
        (evidenceFilter === "measured-supplied" && item.measuredDatasetStatus !== "not_supplied");
      const searchable = [
        item.id,
        item.code,
        item.name,
        item.category,
        item.sourceGroup,
        item.brief,
        item.equation,
        item.model,
        item.modelVersion,
        item.formulaReferenceStatus,
        item.formulaReferenceLabel,
        item.assumptionsStatus,
        item.assumptionsLabel,
        item.independentBenchmarkStatus,
        item.benchmarkLabel,
        item.measuredDatasetStatus,
        item.measuredDatasetLabel,
        item.verificationScopeLabel,
        ...(item.tags || [])
      ].join(" ").toLowerCase();
      return matchesCategory && matchesState && matchesEvidence && (!query || searchable.includes(query));
    });
    this.setData({
      experiments: visible,
      visibleCount: visible.length,
      isEmpty: visible.length === 0
    });
  },

  onSearchInput(event) {
    const value = event && event.detail ? event.detail.value : "";
    this.setData({ query: typeof value === "string" ? value.slice(0, 80) : "" });
    this.applyFilters();
  },

  clearSearch() {
    this.setData({ query: "" });
    this.applyFilters();
  },

  chooseCategory(event) {
    const selected = event && event.currentTarget && event.currentTarget.dataset
      ? event.currentTarget.dataset.category
      : "";
    if (typeof selected !== "string" || !this.data.filters.includes(selected)) return;
    this.setData({ activeFilter: selected });
    this.applyFilters();
  },

  chooseStateFilter(event) {
    const selected = event && event.currentTarget && event.currentTarget.dataset
      ? event.currentTarget.dataset.id
      : "";
    if (!this.data.stateFilterOptions.some(option => option.id === selected)) return;
    this.setData({ activeStateFilter: selected });
    this.applyFilters();
  },

  chooseEvidenceFilter(event) {
    const selected = event && event.currentTarget && event.currentTarget.dataset
      ? event.currentTarget.dataset.id
      : "";
    if (!this.data.evidenceFilterOptions.some(option => option.id === selected)) return;
    this.setData({ activeEvidenceFilter: selected });
    this.applyFilters();
  },

  resetFilters() {
    this.setData({
      query: "",
      activeFilter: "全部",
      activeStateFilter: "all",
      activeEvidenceFilter: "all"
    });
    this.applyFilters();
  },

  openExperiment(event) {
    const id = event && event.currentTarget && event.currentTarget.dataset
      ? event.currentTarget.dataset.id
      : "";
    if (typeof id !== "string" || !(this.data.allExperiments || []).some(item => item.id === id)) {
      wx.showToast({ title: "实验条目不存在或已更新", icon: "none" });
      return;
    }
    wx.navigateTo({ url: "/pages/experiment/index?id=" + encodeURIComponent(id) });
  }
});
