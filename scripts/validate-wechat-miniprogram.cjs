const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),root=path.resolve(__dirname,"../miniprogram");
function loadWxModule(file){const module={exports:{}};vm.runInNewContext(fs.readFileSync(file,"utf8"),{module,exports:module.exports,require,Math,Number,Error});return module.exports}
const required=["app.js","app.json","app.wxss","sitemap.json","data/experiments.js","utils/domain.js","utils/notebook.js","pages/catalogue/index.js","pages/catalogue/index.wxml","pages/catalogue/index.wxss","pages/experiment/index.js","pages/experiment/index.wxml","pages/experiment/index.wxss","pages/notebook/index.js","pages/notebook/index.wxml","pages/notebook/index.wxss"];
for(const f of required){const p=path.join(root,f);if(!fs.existsSync(p)||!fs.statSync(p).size)throw Error("Missing or empty: "+f)}
const cfg=JSON.parse(fs.readFileSync(path.join(root,"app.json"),"utf8"));for(const page of cfg.pages)for(const ext of [".js",".wxml",".wxss"])if(!fs.existsSync(path.join(root,page+ext)))throw Error("Missing route asset: "+page+ext);
const project=JSON.parse(fs.readFileSync(path.join(__dirname,"../project.config.json"),"utf8"));if(project.compileType!=="miniprogram"||project.miniprogramRoot!=="miniprogram/")throw Error("Invalid WeChat project root or compile type");if(project.appid!=="touristappid"&&!/^wx[0-9a-f]{16}$/.test(project.appid))throw Error("Invalid WeChat AppID; use touristappid only for local preview or a real wx AppID");
const list=loadWxModule(path.join(root,"data/experiments.js")),available=list.filter(x=>x.state==="available");if(list.length!==10||available.length!==6)throw Error("Expected 10 curated models and exactly 6 validated native models");
const notebook=loadWxModule(path.join(root,"utils/notebook.js"));
const validNotebookRow={id:1700000000000,experimentId:"p1",experimentName:"抛体运动",note:"观察到射程随角度变化。",createdAt:"2026-12-24T00:00:00.000Z",results:[{label:"射程",display:"104.49",unit:"m"}]};
const safeNotebook=notebook.normalizeNotebookRecords([validNotebookRow,{...validNotebookRow},{...validNotebookRow,id:1700000000001,note:"x".repeat(2001)},{...validNotebookRow,id:1700000000002,createdAt:"not-a-date"},{...validNotebookRow,id:1700000000003,results:[{label:"",display:"1",unit:"m"}]},null]);
if(safeNotebook.length!==1||safeNotebook[0].id!==validNotebookRow.id)throw Error("Notebook sanitizer must remove duplicates and malformed local records");
const reproducibleNotebookRow={...validNotebookRow,id:1700000000004,modelId:"projectile",modelVersion:"1",assumptions:"忽略空气阻力。",parameters:[{key:"v0",label:"初速度",value:32,unit:"m/s"},{key:"angle",label:"发射角",value:45,unit:"°"}]};
const reproducibleNotebook=notebook.normalizeNotebookRecords([reproducibleNotebookRow]);
if(reproducibleNotebook.length!==1||reproducibleNotebook[0].modelId!=="projectile"||reproducibleNotebook[0].parameters.length!==2||reproducibleNotebook[0].assumptions!=="忽略空气阻力。")throw Error("Notebook must preserve model identity, assumptions and reproducible input parameters");
const invalidParameters=notebook.normalizeNotebookRecords([{...reproducibleNotebookRow,id:1700000000005,parameters:[{key:"v0",label:"初速度",value:Infinity,unit:"m/s"}]}]);
if(invalidParameters.length!==0)throw Error("Notebook accepted non-finite reproducibility parameters");
if(notebook.normalizeNotebookRecords({bad:true}).length!==0)throw Error("Corrupt notebook root must be hidden from the normalized view");
let corruptStoreRejected=false;try{notebook.assertNotebookStore({bad:true});}catch{corruptStoreRejected=true;}
if(!corruptStoreRejected)throw Error("Corrupt notebook root must block writes rather than be overwritten");
const invalidRawRow={id:"damaged",note:"truncated"};
const rawRows=[validNotebookRow,invalidRawRow];
if(notebook.assertNotebookStore(rawRows)!==rawRows||notebook.assertNotebookStore(rawRows).length!==2)throw Error("Raw notebook rows must be preserved before write operations");
let oversizedRootRejected=false;try{notebook.assertNotebookStore(Array.from({length:101},(_,i)=>({...validNotebookRow,id:1700000010000+i})));}catch{oversizedRootRejected=true;}
if(!oversizedRootRejected)throw Error("Oversized raw notebook store must block writes");
const many=Array.from({length:105},(_,i)=>({...validNotebookRow,id:1700000001000+i}));
if(notebook.normalizeNotebookRecords(many).length!==100)throw Error("Notebook history must remain capped at 100 records");
let longNoteRejected=false;try{notebook.createNotebookRecord({...validNotebookRow,note:"x".repeat(2001)});}catch{longNoteRejected=true;}
if(!longNoteRejected)throw Error("Oversized notebook observation was accepted");
const notebookPage=fs.readFileSync(path.join(root,"pages/notebook/index.js"),"utf8");
const experimentPage=fs.readFileSync(path.join(root,"pages/experiment/index.js"),"utf8");
if(!notebookPage.includes("normalizeNotebookRecords")||!notebookPage.includes("assertNotebookStore")||!experimentPage.includes("createNotebookRecord")||!experimentPage.includes("assertNotebookStore"))throw Error("Notebook sanitizer and raw-store guard are not wired into read and write paths");
const notebookWxml=fs.readFileSync(path.join(root,"pages/notebook/index.wxml"),"utf8");
if(!experimentPage.includes("modelId:this.data.experiment.model")||!experimentPage.includes("parameters:this.data.fields.map")||!experimentPage.includes("assumptions:this.data.assumption")||!notebookWxml.includes("item.parameters")||!notebookWxml.includes("item.assumptions"))throw Error("Experiment notebook must save and display reproducible model input snapshots");
if(!experimentPage.includes("[record,...stored]")||!notebookPage.includes("let removed = false"))throw Error("Notebook write/delete paths must preserve unrelated raw rows");

const d=loadWxModule(path.join(root,"utils/domain.js")),p=d.projectile({v0:32,angle:45,g:9.8});if(Math.abs(p.range-104.48979591836735)>1e-9)throw Error("Projectile reference mismatch");
if(Math.abs(d.pendulum({length:1,g:9.8})-2.007089923154493)>1e-12)throw Error("Pendulum reference mismatch");
if(Math.abs(d.spring({mass:1,k:30,x:.6,v:0}).total-5.4)>1e-12)throw Error("Spring energy reference mismatch");
const o=d.ohms({voltage:12,resistance:12});if(o.current!==1||o.power!==12||o.heat60!==720)throw Error("Ohm reference mismatch");
const n=d.nernstPotentialFromLog10Quotient({standardPotentialV:.34,electronCount:1,log10ReactionQuotient:1,temperatureK:298.15});if(Math.abs(n-.28084065031318817)>1e-12)throw Error("Nernst 25 °C reference mismatch");
if(d.nernstPotentialFromLog10Quotient({standardPotentialV:.34,electronCount:1,log10ReactionQuotient:0,temperatureK:298.15})!==.34)throw Error("Nernst standard-state reference mismatch");
const n2=d.nernstPotentialFromLog10Quotient({standardPotentialV:.34,electronCount:2,log10ReactionQuotient:6,temperatureK:310.15});if(Math.abs(n2-.15537877941943964)>1e-12)throw Error("Nernst temperature/electron-count reference mismatch");
for(const [label,input] of [["zero electron count",{standardPotentialV:.34,electronCount:0,log10ReactionQuotient:1,temperatureK:298.15}],["fractional electron count",{standardPotentialV:.34,electronCount:1.5,log10ReactionQuotient:1,temperatureK:298.15}],["zero temperature",{standardPotentialV:.34,electronCount:1,log10ReactionQuotient:1,temperatureK:0}],["non-finite quotient",{standardPotentialV:.34,electronCount:1,log10ReactionQuotient:Infinity,temperatureK:298.15}]]){let rejected=false;try{d.nernstPotentialFromLog10Quotient(input)}catch{rejected=true}if(!rejected)throw Error("Nernst boundary accepted "+label)}
const faraday=d.faradayElectrolysis({currentA:10.23,timeSeconds:3600,molarMassGPerMol:107.8682,electronCountZ:1,faradaicEfficiencyPercent:100});if(Math.abs(faraday.chargeC-36828)>1e-9||Math.abs(faraday.electronMoles-.3816953229139177)>1e-12||Math.abs(faraday.theoreticalMassG-41.17278743114306)>1e-10)throw Error("Faraday silver-deposition reference vector mismatch");
const faradayHalf=d.faradayElectrolysis({currentA:10.23,timeSeconds:3600,molarMassGPerMol:107.8682,electronCountZ:2,faradaicEfficiencyPercent:50});if(Math.abs(faradayHalf.efficiencyAdjustedMassG-faraday.theoreticalMassG*.25)>1e-12)throw Error("Faraday electron-count/efficiency scaling mismatch");
for(const [label,input] of [["zero current",{currentA:0,timeSeconds:60,molarMassGPerMol:63.546,electronCountZ:2}],["fractional z",{currentA:1,timeSeconds:60,molarMassGPerMol:63.546,electronCountZ:1.5}],["z above range",{currentA:1,timeSeconds:60,molarMassGPerMol:63.546,electronCountZ:9}],["negative efficiency",{currentA:1,timeSeconds:60,molarMassGPerMol:63.546,electronCountZ:2,faradaicEfficiencyPercent:-1}],["efficiency above 100%",{currentA:1,timeSeconds:60,molarMassGPerMol:63.546,electronCountZ:2,faradaicEfficiencyPercent:101}],["non-finite time",{currentA:1,timeSeconds:Infinity,molarMassGPerMol:63.546,electronCountZ:2}]]){let rejected=false;try{d.faradayElectrolysis(input)}catch{rejected=true}if(!rejected)throw Error("Faraday boundary accepted "+label)}
for(const f of required.filter(x=>x.endsWith(".js")))new Function(fs.readFileSync(path.join(root,f),"utf8"));
console.log("WeChat Mini Program routes, source files and five numerical reference vectors passed, including Nernst boundary cases.");
