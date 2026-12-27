import { propagateStandardUncertainty } from "../../src/domain/uncertainty.js";

const host = document.getElementById("uncertaintyWorkbench");
if (host) {
  const rows = [
    { name: "温度测量", sensitivity: 1, uncertainty: 0.15 },
    { name: "质量测量", sensitivity: 0.8, uncertainty: 0.02 },
    { name: "仪器校准", sensitivity: 1.2, uncertainty: 0.05 }
  ];
  const number = (value) => Number(value);
  let correlations = [[1,0,0],[0,1,0],[0,0,1]];
  const fmt = (value) => Number.isFinite(value) ? Number(value).toPrecision(4) : "—";
  host.innerHTML = `
    <div class="uw-head"><div><span class="eyebrow">GUM · UNCERTAINTY BUDGET</span><h3>测量不确定度工作台</h3><p>输入测量结果、灵敏度系数、标准不确定度及输入量间的相关系数，实时计算合成标准不确定度与扩展不确定度。</p></div><span class="uw-tag">一阶传播 · 可配置相关性</span></div>
    <div class="uw-controls"><label>被测量结果 <input id="uw-value" type="number" step="any" value="25.0"></label><label>覆盖因子 k <input id="uw-k" type="number" min="0.000001" step="any" value="2"></label></div>
    <div class="uw-table-wrap"><table class="uw-table"><thead><tr><th>不确定度来源</th><th>灵敏度系数 cᵢ</th><th>标准不确定度 u(xᵢ)</th><th>贡献 |cᵢ|uᵢ</th><th></th></tr></thead><tbody id="uw-rows"></tbody></table></div>
    <section class="uw-correlation"><h4>输入量相关系数矩阵 rᵢⱼ</h4><p>填写对称、半正定的相关系数矩阵；默认单位矩阵代表输入量相互独立。</p><label for="uw-correlation-matrix">相关系数矩阵（JSON）</label><textarea id="uw-correlation-matrix" rows="3" spellcheck="false">[[1,0,0],[0,1,0],[0,0,1]]</textarea></section>
    <div class="uw-actions"><button type="button" id="uw-add">＋ 添加输入量</button><button type="button" id="uw-reset">恢复示例</button><span id="uw-status" role="status" aria-live="polite"></span></div>
    <div class="uw-results" aria-live="polite"><div><small>合成标准不确定度 uᶜ</small><strong id="uw-standard">—</strong></div><div><small>扩展不确定度 U = kuᶜ</small><strong id="uw-expanded">—</strong></div><div><small>相对标准不确定度</small><strong id="uw-relative">—</strong></div></div>
    <p class="uw-equation">相关输入量：uᶜ²(y) = ΣᵢΣⱼ cᵢu(xᵢ) · rᵢⱼ · cⱼu(xⱼ)。结果表达：y ± U（覆盖因子 k）。</p>
    <p class="uw-note">边界说明：相关矩阵需对称且半正定；算法会拒绝无效矩阵。当前仍为一阶线性传播；显著非线性或非正态分布应使用蒙特卡洛方法进一步评估。示例数值不是实测数据。</p>`;
  const tbody = host.querySelector("#uw-rows");
  const status = host.querySelector("#uw-status");
  function renderRows() {
    tbody.replaceChildren();
    rows.forEach((row, index) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `<td><input data-field="name" aria-label="输入量名称" maxlength="80"></td><td><input data-field="sensitivity" aria-label="灵敏度系数" type="number" step="any"></td><td><input data-field="uncertainty" aria-label="标准不确定度" type="number" min="0" step="any"></td><td class="uw-contribution" id="uw-c-${index}">—</td><td><button type="button" data-remove aria-label="删除此输入量">删除</button></td>`;
      tr.querySelector('[data-field="name"]').value = row.name;
      tr.querySelector('[data-field="sensitivity"]').value = row.sensitivity;
      tr.querySelector('[data-field="uncertainty"]').value = row.uncertainty;
      tr.querySelectorAll("input").forEach(input => input.addEventListener("input", () => {
        row[input.dataset.field] = input.dataset.field === "name" ? input.value : number(input.value);
        calculate();
      }));
      tr.querySelector("[data-remove]").addEventListener("click", () => {
        if (rows.length === 1) { status.textContent = "至少保留一个输入量。"; return; }
        let previousMatrix = correlations;
        try { const parsed = JSON.parse(host.querySelector('#uw-correlation-matrix').value); if (Array.isArray(parsed) && parsed.length === rows.length && parsed.every(line => Array.isArray(line) && line.length === rows.length)) previousMatrix = parsed; } catch {}
        rows.splice(index, 1);
        correlations = previousMatrix.filter((_, rowIndex) => rowIndex !== index).map(line => line.filter((_, columnIndex) => columnIndex !== index));
        host.querySelector('#uw-correlation-matrix').value = JSON.stringify(correlations);
        renderRows(); calculate();
      });
      tbody.appendChild(tr);
    });
  }
  function calculate() {
    try {
      const value = number(host.querySelector("#uw-value").value);
      const coverageFactor = number(host.querySelector("#uw-k").value);
      const components = rows.map(row => ({
        name: row.name.trim(),
        sensitivity: row.sensitivity,
        standardUncertainty: row.uncertainty
      }));
      const matrix = JSON.parse(host.querySelector('#uw-correlation-matrix').value);
      correlations = matrix;
      const result = propagateStandardUncertainty({ value, coverageFactor, components, correlationMatrix: matrix });
      result.components.forEach((component, index) => {
        const cell = host.querySelector("#uw-c-" + index);
        if (cell) cell.textContent = fmt(Math.abs(component.signedOutputContribution));
      });
      host.querySelector("#uw-standard").textContent = fmt(result.standardUncertainty);
      host.querySelector("#uw-expanded").textContent = fmt(result.expandedUncertainty);
      host.querySelector("#uw-relative").textContent = result.relativeStandardUncertaintyPercent === null ? "被测量为 0" : fmt(result.relativeStandardUncertaintyPercent) + "%";
      status.textContent = "计算完成 · " + rows.length + " 个输入量";
      status.dataset.state = "ok";
    } catch (error) {
      host.querySelector("#uw-standard").textContent = "—";
      host.querySelector("#uw-expanded").textContent = "—";
      host.querySelector("#uw-relative").textContent = "—";
      status.textContent = error instanceof Error ? error.message : "输入无效";
      status.dataset.state = "error";
    }
  }
  host.querySelector("#uw-value").addEventListener("input", calculate);
  host.querySelector("#uw-k").addEventListener("input", calculate);
  host.querySelector("#uw-correlation-matrix").addEventListener("input", calculate);
  host.querySelector("#uw-add").addEventListener("click", () => {
    if (rows.length >= 20) { status.textContent = "最多支持 20 个输入量。"; return; }
    let previousMatrix = correlations;
    try { const parsed = JSON.parse(host.querySelector('#uw-correlation-matrix').value); if (Array.isArray(parsed) && parsed.length === rows.length && parsed.every(line => Array.isArray(line) && line.length === rows.length)) previousMatrix = parsed; } catch {}
    rows.push({ name: "新增输入量 " + (rows.length + 1), sensitivity: 1, uncertainty: 0.1 });
    correlations = previousMatrix.map(line => [...line, 0]);
    correlations.push(Array.from({ length: rows.length }, (_, index) => index === rows.length - 1 ? 1 : 0));
    host.querySelector('#uw-correlation-matrix').value = JSON.stringify(correlations);
    renderRows(); calculate();
  });
  host.querySelector("#uw-reset").addEventListener("click", () => {
    rows.splice(0, rows.length, { name: "温度测量", sensitivity: 1, uncertainty: 0.15 }, { name: "质量测量", sensitivity: 0.8, uncertainty: 0.02 }, { name: "仪器校准", sensitivity: 1.2, uncertainty: 0.05 });
    correlations = Array.from({ length: rows.length }, (_, i) => Array.from({ length: rows.length }, (_, j) => i === j ? 1 : 0));
    host.querySelector("#uw-correlation-matrix").value = JSON.stringify(correlations);
    host.querySelector("#uw-value").value = "25.0"; host.querySelector("#uw-k").value = "2";
    renderRows(); calculate();
  });
  renderRows(); calculate();
}
