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
    this.setData({
      allExperiments: experiments,
      filters,
      manifestCount: experiments.filter(item => item.catalogueSource === "evidence-register").length,
      extensionCount: experiments.filter(item => item.catalogueSource === "native-extension").length,
      availableCount,
      reviewCount
    });
    this.applyFilters();
  },

  applyFilters() {
    const filter = this.data.activeFilter;
    const query = String(this.data.query || "").trim().toLowerCase();
    const all = this.data.allExperiments || [];
    const visible = all.filter(item => {
      const matchesFilter = filter === "全部" ||
        item.category === filter ||
        (Array.isArray(item.tags) && item.tags.includes(filter));
      const searchable = [
        item.id,
        item.code,
        item.name,
        item.category,
        item.sourceGroup,
        ...(item.tags || [])
      ].join(" ").toLowerCase();
      return matchesFilter && (!query || searchable.includes(query));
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
