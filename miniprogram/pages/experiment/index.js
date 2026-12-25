const catalogue=require("../../data/experiments"),domain=require("../../utils/domain"),{normalizeNotebookRecords,createNotebookRecord,assertNotebookStore,buildManualMeasurementEntries}=require("../../utils/notebook"),KEY="physchem-mini-notebook-v1";
const { resolveExperimentRoute } = require("../../utils/experiment-route");
const defs={
p1:{fields:[["v0","初速度","m/s",1,60,1,32],["angle","发射角","°",0,90,1,45],["g","重力加速度","m/s²",1.6,20,.1,9.8]],assumption:"理想抛体：忽略空气阻力，发射与落地高度相同。",calc:p=>{const r=domain.projectile(p);return [["水平速度",r.vx,"m/s"],["竖直速度",r.vy,"m/s"],["飞行时间",r.time,"s"],["射程",r.range,"m"],["最大高度",r.height,"m"]]}},
p2:{fields:[["length","摆长","m",.1,3,.05,1],["g","重力加速度","m/s²",1.6,20,.1,9.8]],assumption:"小角度、无阻尼单摆近似。读数不是阻尼动画的逐周期测量值。",calc:p=>[["无阻尼近似周期",domain.pendulum(p),"s"],["无阻尼近似频率",1/domain.pendulum(p),"Hz"]]},
p3:{fields:[["mass","质量","kg",.1,10,.1,1],["k","劲度系数","N/m",1,200,1,30],["x","位移","m",-2,2,.05,.6],["v","速度","m/s",-10,10,.1,0]],assumption:"理想线性弹簧、无阻尼振动。",calc:p=>{const r=domain.spring(p);return [["角频率",r.omega,"rad/s"],["周期",r.period,"s"],["动能",r.kinetic,"J"],["弹性势能",r.elastic,"J"],["总机械能",r.total,"J"]]}},
p4:{fields:[["voltage","电压","V",.1,48,.1,12],["resistance","电阻","Ω",.1,100,.1,12]],assumption:"理想电阻与恒定直流工况；热量按该功率持续 60 秒计算。",calc:p=>{const r=domain.ohms(p);return [["电流",r.current,"A"],["功率",r.power,"W"],["60 秒热量",r.heat60,"J"]]}},
p9:{fields:[["standardPotentialV","标准电势 E°","V",-2,2,.01,.34],["electronCount","电子转移数 n","e⁻",1,4,1,1],["log10ReactionQuotient","lg Q","lg Q",-6,6,.1,1],["temperatureK","温度","K",273.15,373.15,.5,298.15]],assumption:"使用能斯特方程 E = E° − (RT/nF) ln Q。Q 必须是无量纲反应商（以热力学活度定义）；只有在适当的理想稀溶液近似下才可用标准化浓度比代替活度。这里计算的是所定义反应的电势，不是完整电池电动势；完整电池电压需要按阴极与阳极电势差计算。",calc:p=>{const potential=domain.nernstPotentialFromLog10Quotient(p),quotient=Math.pow(10,p.log10ReactionQuotient);return [["反应商 Q",quotient,"无量纲"],["反应电势 E",potential,"V"],["相对标准电势 ΔE",potential-p.standardPotentialV,"V"]]}},p10:{fields:[["currentA","电流 I","A",.01,100, .1,10.23],["timeSeconds","通电时间 t","s",1,86400,60,3600],["molarMassGPerMol","产物摩尔质量 M","g/mol",1,300,.1,107.8682],["electronCountZ","电子转移数 z","e⁻",1,8,1,1],["faradaicEfficiencyPercent","法拉第效率 η","%",0,100,1,100]],assumption:"法拉第定律：Q=It，n(e⁻)=Q/F，m=MItη/(zF)。假设电流恒定、已明确目标产物的半反应及电子转移数 z；法拉第效率 η 用于表示进入目标产物的电荷比例。100% 效率是理想上限，实际结果可能因副反应、传质和电极状态而偏低。公式与计量方法参考 OpenStax Chemistry 2e §17.7 Electrolysis。此工具是理论估算，不是设备控制或湿实验操作指导。",calc:p=>{const r=domain.faradayElectrolysis(p);return [["通过电荷 Q",r.chargeC,"C"],["电子物质的量 n(e⁻)",r.electronMoles,"mol"],["产物物质的量",r.productMoles,"mol"],["100% 效率理论质量",r.theoreticalMassG,"g"],["效率修正估算质量",r.efficiencyAdjustedMassG,"g"]]}}
};
Page({
  data: {
    experiment: null,
    fields: [],
    results: [],
    measurementInputs: [],
    measurementError: "",
    assumption: "",
    error: "",
    note: "",
    canCalculate: false
  },

  onLoad(options) {
    const route = resolveExperimentRoute(options, catalogue);
    if (!route.valid) {
      wx.showToast({ title: "实验条目不存在或链接已失效", icon: "none" });
      wx.switchTab({ url: "/pages/catalogue/index" });
      return;
    }
    const item = route.experiment;
    const definition = defs[item.id];
    this.setData({
      experiment: item,
      canCalculate: Boolean(definition),
      fields: definition
        ? definition.fields.map(field => ({
            key: field[0], label: field[1], unit: field[2],
            min: field[3], max: field[4], step: field[5], value: field[6]
          }))
        : [],
      assumption: definition
        ? definition.assumption
        : "此实验原生计算模型尚未完成迁移。当前仅展示目录信息，不提供未经验证的计算结果。"
    });
    if (definition) this.calculate();
  },

  onFieldChange(event) {
    const key = event && event.currentTarget && event.currentTarget.dataset
      ? event.currentTarget.dataset.key : "";
    const value = Number(event && event.detail ? event.detail.value : NaN);
    const fields = this.data.fields.map(field =>
      field.key === key ? { ...field, value } : field
    );
    this.setData({ fields });
    this.calculate(fields);
  },

  calculate(fields = this.data.fields) {
    const definition = this.data.experiment && defs[this.data.experiment.id];
    if (!definition) return;
    const parameters = {};
    fields.forEach(field => { parameters[field.key] = Number(field.value); });
    try {
      const results = definition.calc(parameters).map(result => ({
        label: result[0],
        value: result[1],
        unit: result[2],
        display: Number(result[1]).toPrecision(5)
      }));
      const previous = new Map(
        (this.data.measurementInputs || []).map(item => [item.label + String.fromCharCode(0) + item.unit, item])
      );
      const measurementInputs = results.map(result => {
        const saved = previous.get(result.label + String.fromCharCode(0) + result.unit);
        return {
          label: result.label,
          unit: result.unit,
          modelDisplay: result.display,
          measuredValue: saved ? saved.measuredValue : "",
          uncertainty: saved ? saved.uncertainty : ""
        };
      });
      this.setData({ results, measurementInputs, error: "" });
    } catch (error) {
      this.setData({ results: [], measurementInputs: [], error: error.message || "参数超出模型范围" });
    }
  },

  onMeasuredInput(event) {
    const dataset = event && event.currentTarget ? event.currentTarget.dataset || {} : {};
    const index = Number(dataset.index);
    const field = dataset.field;
    if (!Number.isSafeInteger(index) || index < 0 ||
        index >= this.data.measurementInputs.length ||
        (field !== "measuredValue" && field !== "uncertainty")) return;
    const value = event && event.detail && typeof event.detail.value === "string"
      ? event.detail.value : "";
    const measurementInputs = this.data.measurementInputs.map((item, itemIndex) =>
      itemIndex === index ? { ...item, [field]: value } : item
    );
    this.setData({ measurementInputs, measurementError: "" });
  },

  onNoteInput(event) {
    const value = event && event.detail ? event.detail.value : "";
    this.setData({ note: typeof value === "string" ? value : "" });
  },

  saveNote() {
    const note = typeof this.data.note === "string" ? this.data.note.trim() : "";
    if (!note) {
      wx.showToast({ title: "先填写实验观察", icon: "none" });
      return;
    }
    if (note.length > 2000) {
      wx.showToast({ title: "观察备注最多 2000 字", icon: "none" });
      return;
    }

    try {
      const measurements = buildManualMeasurementEntries(this.data.measurementInputs || []);
      const stored = assertNotebookStore(wx.getStorageSync(KEY));
      let id = Date.now();
      const used = new Set(stored.filter(row => row && typeof row === "object").map(row => String(row.id)));
      while (used.has(String(id))) id += 1;
      const item = this.data.experiment;
      const record = createNotebookRecord({
        id,
        experimentId: item.id,
        experimentName: item.name,
        note,
        createdAt: new Date().toISOString(),
        modelId: item.model,
        modelVersion: item.modelVersion || "unversioned",
        equation: item.equation,
        assumptions: this.data.assumption,
        catalogueSource: item.catalogueSource,
        formulaReferenceStatus: item.formulaReferenceStatus,
        formulaReferenceLabel: item.formulaReferenceLabel,
        assumptionsStatus: item.assumptionsStatus,
        assumptionsLabel: item.assumptionsLabel,
        independentBenchmarkStatus: item.independentBenchmarkStatus,
        benchmarkLabel: item.benchmarkLabel,
        measuredDatasetStatus: item.measuredDatasetStatus,
        measuredDatasetLabel: item.measuredDatasetLabel,
        verificationScopeLabel: item.verificationScopeLabel,
        parameters: this.data.fields.map(field => ({
          key: field.key, label: field.label, value: Number(field.value), unit: field.unit
        })),
        results: this.data.results.map(result => ({
          label: result.label, value: result.value, display: result.display, unit: result.unit
        })),
        measurementSource: measurements.length ? "manual" : "",
        measurements
      });
      wx.setStorageSync(KEY, [record, ...stored].slice(0, 100));
      this.setData({
        note: "",
        measurementInputs: this.data.measurementInputs.map(item => ({
          ...item, measuredValue: "", uncertainty: ""
        })),
        measurementError: ""
      });
      wx.showToast({ title: "已保存在本机", icon: "success" });
    } catch (error) {
      const message = error && error.message ? error.message : "保存失败";
      this.setData({ measurementError: message });
      wx.showToast({ title: message, icon: "none" });
    }
  }
});
