import { propagateStandardUncertainty } from "../../src/domain/uncertainty.js";
import { csvCell, parseFiniteInput, varianceBarPresentation } from "./uncertainty-budget-format-v1.js";

const fmt = (value) => Number.isFinite(value) ? new Intl.NumberFormat("zh-CN",{maximumFractionDigits:6}).format(value) : "—";

function el(tag, attrs = {}, text = "") {
  const node = document.createElement(tag);
  for (const [key,value] of Object.entries(attrs)) node.setAttribute(key,value);
  if (text) node.textContent = text;
  return node;
}

function mount() {
  if (document.getElementById("uncertaintyBudgetPanel")) return;
  const anchor = document.getElementById("labNotebook");
  if (!anchor) return;
  const panel = el("section",{id:"uncertaintyBudgetPanel",class:"ub-panel","aria-labelledby":"ubTitle"});
  const head = el("div",{class:"ub-panel__head"});
  const intro = el("div");
  intro.append(el("span",{class:"ub-panel__eyebrow"},"METROLOGY · GUM-STYLE UNCERTAINTY BUDGET"));
  intro.append(el("h3",{id:"ubTitle"},"测量不确定度工作台"));
  intro.append(el("p",{},"输入测量结果、覆盖因子及各来源的灵敏系数和标准不确定度，实时计算合成标准不确定度、扩展不确定度与贡献预算。"));
  head.append(intro,el("span",{class:"ub-panel__tag"},"一阶传播 · 独立 / 相关输入"));
  panel.append(head);
  const controls=el("div",{class:"ub-controls"});
  const valueField=el("label",{class:"ub-field"},"测量结果 y");
  const valueInput=el("input",{type:"number",step:"any",value:"10","aria-label":"测量结果"});
  valueField.append(valueInput);
  const unitField=el("label",{class:"ub-field"},"输出单位");
  const unitInput=el("input",{type:"text",maxlength:"24",value:"mm","aria-label":"输出单位"});
  unitField.append(unitInput);
  const factorField=el("label",{class:"ub-field"},"覆盖因子 k");
  const factorInput=el("input",{type:"number",min:"0.000001",step:"any",value:"2","aria-label":"覆盖因子"});
  factorField.append(factorInput);
  controls.append(valueField,unitField,factorField);panel.append(controls);
  const correlationField=el("label",{class:"ub-field ub-correlation-field"},"相关系数矩阵 R（可选 JSON）");
  const correlationInput=el("textarea",{rows:"3",spellcheck:"false","aria-label":"相关系数矩阵 JSON",placeholder:"例如：[[1,0.25],[0.25,1]]"});
  correlationField.append(correlationInput);
  correlationField.append(el("small",{},"按当前来源行顺序填写 n×n 对称半正定矩阵；留空表示相互独立。"));
  panel.append(correlationField);
  const tableWrap=el("div",{class:"ub-table-wrap"});
  const table=el("table",{class:"ub-table"});
  const thead=el("thead");const header=el("tr");
  ["不确定度来源","灵敏系数 cᵢ","标准不确定度 u(xᵢ)","操作"].forEach(t=>header.append(el("th",{},t)));
  thead.append(header);table.append(thead);
  const tbody=el("tbody");table.append(tbody);tableWrap.append(table);panel.append(tableWrap);
  const addButton=el("button",{type:"button"},"＋ 添加来源");
  const exportButton=el("button",{type:"button"},"导出不确定度预算 CSV");
  const actions=el("div",{class:"ub-actions"});actions.append(addButton,exportButton);panel.append(actions);
  const results=el("div",{class:"ub-results","aria-live":"polite"});
  const metrics=[["合成标准不确定度","uc"],["扩展不确定度","U"],["相对标准不确定度","relative"],["覆盖区间","interval"]];
  const metricNodes={};
  metrics.forEach(([label,key])=>{const card=el("div",{class:"ub-metric"});card.append(el("span",{},label));const strong=el("strong",{}, "—");card.append(strong);results.append(card);metricNodes[key]=strong;});
  panel.append(results);
  const budget=el("div",{class:"ub-budget"});budget.append(el("strong",{},"方差贡献预算"));const bars=el("div");budget.append(bars);panel.append(budget);
  const status=el("div",{class:"ub-status",role:"status","aria-live":"polite"});panel.append(status);
  panel.append(el("p",{class:"ub-note"},"方法边界：采用一阶灵敏系数传播；可选输入经校验的相关系数矩阵，留空时按输入量相互独立处理；不自动估计相关性、非线性或模型偏差。覆盖因子不等同于自动保证的置信概率。请记录输入来源、单位、校准状态及 A/B 类评定依据。"));
  anchor.parentNode.insertBefore(panel,anchor);

  function addRow(name="",sensitivity="1",uncertainty="0.1"){
    const row=el("tr",{class:"ub-component"});
    const nameCell=el("td");const nameInput=el("input",{type:"text",maxlength:"80",value:name,"aria-label":"不确定度来源名称"});nameCell.append(nameInput);
    const sensCell=el("td");const sensInput=el("input",{type:"number",step:"any",value:sensitivity,"aria-label":"灵敏系数"});sensCell.append(sensInput);
    const uncCell=el("td");const uncInput=el("input",{type:"number",min:"0",step:"any",value:uncertainty,"aria-label":"标准不确定度"});uncCell.append(uncInput);
    const actionCell=el("td");const remove=el("button",{type:"button","aria-label":"删除该来源"},"删除");remove.addEventListener("click",()=>{row.remove();calculate();});actionCell.append(remove);
    row.append(nameCell,sensCell,uncCell,actionCell);tbody.append(row);
    [nameInput,sensInput,uncInput].forEach(input=>input.addEventListener("input",calculate));
  }
  function calculate(){
    const components=[...tbody.querySelectorAll("tr")].map(row=>{
      const inputs=row.querySelectorAll("input");
      return {name:inputs[0].value.trim(),sensitivity:parseFiniteInput(inputs[1].value),standardUncertainty:parseFiniteInput(inputs[2].value)};
    });
    try{
      const correlationText=correlationInput.value.trim();
      let correlationMatrix;
      if(correlationText){
        try{correlationMatrix=JSON.parse(correlationText);}
        catch{throw new TypeError("相关系数矩阵 JSON 格式无效。");}
      }
      const input={value:parseFiniteInput(valueInput.value),coverageFactor:parseFiniteInput(factorInput.value),components};
      if(correlationMatrix!==undefined)input.correlationMatrix=correlationMatrix;
      const result=propagateStandardUncertainty(input);
      metricNodes.uc.textContent=fmt(result.standardUncertainty)+" "+unitInput.value;
      metricNodes.U.textContent=fmt(result.expandedUncertainty)+" "+unitInput.value;
      metricNodes.relative.textContent=result.relativeStandardUncertaintyPercent===null?"—":fmt(result.relativeStandardUncertaintyPercent)+"%";
      metricNodes.interval.textContent=fmt(result.value-result.expandedUncertainty)+" 至 "+fmt(result.value+result.expandedUncertainty)+" "+unitInput.value;
      bars.replaceChildren();
      const maximumAbsoluteFraction=Math.max(0,...result.components.map(component=>
        component.varianceFraction===null?0:Math.abs(component.varianceFraction)
      ));
      result.components.forEach(component=>{
        const line=el("div",{class:"ub-budget-row"+(component.varianceFraction===null?" is-unavailable":"")});
        line.append(el("span",{},component.name));
        const track=el("div",{class:"ub-bar"});
        if(component.varianceFraction!==null){
          const presentation=varianceBarPresentation(component.varianceFraction,maximumAbsoluteFraction);
          if(presentation.direction==="negative")line.classList.add("is-negative");
          const fill=el("i");fill.style.width=presentation.widthPercent+"%";track.append(fill);
        }
        line.append(track);
        const signedValue=component.varianceFraction===null
          ?"不适用（总方差为0）"
          :(component.varianceFraction>0?"+":"")+fmt(component.varianceFraction*100)+"%";
        line.append(el("strong",{},signedValue));bars.append(line);
      });
      status.textContent="计算完成 · "+result.method+
        (result.standardUncertainty===0?" · 总方差为0，归一化贡献比例未定义。":"");
      panel.dataset.valid="true";panel._uncertaintyResult=result;
    }catch(error){
      Object.values(metricNodes).forEach(node=>node.textContent="—");
      bars.replaceChildren();status.textContent=error instanceof Error?error.message:"输入无效";
      panel.dataset.valid="false";panel._uncertaintyResult=null;
    }
  }
  [valueInput,unitInput,factorInput,correlationInput].forEach(input=>input.addEventListener("input",calculate));
  addButton.addEventListener("click",()=>{addRow("新来源","1","0.1");calculate();});
  exportButton.addEventListener("click",()=>{
    const result=panel._uncertaintyResult;
    if(!result){status.textContent="请先修正输入，再导出预算。";return;}
    const rows=[["项目","数值","单位"],["测量结果",result.value,unitInput.value],["合成标准不确定度",result.standardUncertainty,unitInput.value],["扩展不确定度",result.expandedUncertainty,unitInput.value],["覆盖因子",result.coverageFactor,""],["相对标准不确定度",result.relativeStandardUncertaintyPercent??"","%"],["方法",result.method,""],["相关矩阵",correlationInput.value.trim()?"已显式输入":"默认独立输入",""],["相关系数矩阵 JSON",correlationInput.value.trim(),"原始输入"],[],["来源","灵敏系数","标准不确定度","带符号贡献","方差贡献比例"]];
    result.components.forEach(c=>rows.push([c.name,c.sensitivity,c.standardUncertainty,c.signedOutputContribution,c.varianceFraction]));
    const csv="\uFEFF"+rows.map(row=>row.map(csvCell).join(",")).join("\r\n");
    const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
    const link=el("a",{href:url,download:"measurement-uncertainty-budget.csv"});document.body.append(link);link.click();link.remove();URL.revokeObjectURL(url);
    status.textContent="已生成 CSV 预算文件。";
  });
  addRow("重复性","1","0.08");addRow("仪器分辨率","1","0.05");addRow("校准证书","1","0.03");calculate();
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount,{once:true});else mount();
