const { normalizeNotebookRecords, assertNotebookStore } = require("../../utils/notebook");
const KEY = "physchem-mini-notebook-v1";

Page({
  data: { records: [] },

  onShow() {
    this.load();
  },

  load() {
    try {
      const records = normalizeNotebookRecords(wx.getStorageSync(KEY));
      this.setData({ records });
    } catch (error) {
      this.setData({ records: [] });
      wx.showToast({ title: "本机记录读取失败", icon: "none" });
    }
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
            if (!removed && row && typeof row === "object" && String(row.id) === id) {
              removed = true;
              return false;
            }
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
    if (!this.data.records.length) return;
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
