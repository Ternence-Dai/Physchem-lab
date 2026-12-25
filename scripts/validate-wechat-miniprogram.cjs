const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),root=path.resolve(__dirname,"../miniprogram");
function loadWxModule(file){const module={exports:{}};vm.runInNewContext(fs.readFileSync(file,"utf8"),{module,exports:module.exports,require,Math,Number,Error});return module.exports}
const required=["app.js","app.json","app.wxss","sitemap.json","data/experiments.js","utils/domain.js","utils/notebook.js","utils/experiment-route.js","pages/catalogue/index.js","pages/catalogue/index.wxml","pages/catalogue/index.wxss","pages/experiment/index.js","pages/experiment/index.wxml","pages/experiment/index.wxss","pages/notebook/index.js","pages/notebook/index.wxml","pages/notebook/index.wxss"];
for(const f of required){const p=path.join(root,f);if(!fs.existsSync(p)||!fs.statSync(p).size)throw Error("Missing or empty: "+f)}
const cfg=JSON.parse(fs.readFileSync(path.join(root,"app.json"),"utf8"));for(const page of cfg.pages)for(const ext of [".js",".wxml",".wxss"])if(!fs.existsSync(path.join(root,page+ext)))throw Error("Missing route asset: "+page+ext);
const project=JSON.parse(fs.readFileSync(path.join(__dirname,"../project.config.json"),"utf8"));if(project.compileType!=="miniprogram"||project.miniprogramRoot!=="miniprogram/")throw Error("Invalid WeChat project root or compile type");if(project.appid!=="touristappid"&&!/^wx[0-9a-f]{16}$/.test(project.appid))throw Error("Invalid WeChat AppID; use touristappid only for local preview or a real wx AppID");
const list=loadWxModule(path.join(root,"data/experiments.js")),available=list.filter(x=>x.state==="available");
if(list.length!==110||new Set(list.map(x=>x.id)).size!==110)throw Error("Expected 108 evidence-register experiments plus two unique native extensions");
const registered=list.filter(x=>x.catalogueSource==="evidence-register"),extensions=list.filter(x=>x.catalogueSource==="native-extension");
if(registered.length!==108||extensions.length!==2||extensions.some(x=>!["p9","p10"].includes(x.id)))throw Error("Catalogue source partition must remain 108 registered entries plus p9/p10 extensions");
if(available.length!==6||available.some(x=>!x.model))throw Error("Only six independently benchmarked native models may be executable");
if(available.some(x=>x.modelVersion!=="1.0.0"))throw Error("Every native WeChat calculator must declare its reproducibility model version 1.0.0");
const validFormulaStates=new Set(["verified","partially_verified","not_yet_item_verified"]);
const validBenchmarkStates=new Set(["verified","not_supplied"]);
for(const item of list){
 if(!item.id||!item.name||!item.category||!Array.isArray(item.tags)||!Array.isArray(item.parameterUnits))throw Error("Experiment catalogue metadata incomplete: "+(item.id||"unknown"));
 if(!Number.isInteger(item.formulaCount)||item.formulaCount<0||!Number.isInteger(item.parameterCount)||item.parameterCount<0)throw Error("Experiment formula/parameter counts invalid: "+item.id);
 if(!validFormulaStates.has(item.formulaReferenceStatus)||!validBenchmarkStates.has(item.independentBenchmarkStatus))throw Error("Experiment evidence state invalid: "+item.id);
 if(item.state!=="available"&&item.model!==null)throw Error("Unmigrated experiment must not expose a native model: "+item.id);
 if(item.catalogueSource==="native-extension"&&item.independentBenchmarkStatus!=="verified")throw Error("Native extension is missing an independent calculation regression: "+item.id);
 if(item.state==="available"&&item.independentBenchmarkStatus!=="verified")throw Error("Executable native model lacks a registered analytic benchmark: "+item.id);
}
const nativeIds=available.map(x=>x.id).sort().join(",");
if(nativeIds!==["p1","p2","p3","p4","p9","p10"].sort().join(","))throw Error("Unexpected set of migrated native calculators");
const notebook=loadWxModule(path.join(root,"utils/notebook.js"));
const validNotebookRow={id:1700000000000,experimentId:"p1",experimentName:"抛体运动",note:"观察到射程随角度变化。",createdAt:"2026-12-24T00:00:00.000Z",results:[{label:"射程",display:"104.49",unit:"m"}]};
const safeNotebook=notebook.normalizeNotebookRecords([validNotebookRow,{...validNotebookRow},{...validNotebookRow,id:1700000000001,note:"x".repeat(2001)},{...validNotebookRow,id:1700000000002,createdAt:"not-a-date"},{...validNotebookRow,id:1700000000003,results:[{label:"",display:"1",unit:"m"}]},null]);
if(safeNotebook.length!==1||safeNotebook[0].id!==validNotebookRow.id)throw Error("Notebook sanitizer must remove duplicates and malformed local records");
const reproducibleNotebookRow={...validNotebookRow,id:1700000000004,modelId:"projectile",modelVersion:"1.0.0",equation:"x=v0*cos(theta)*t",assumptions:"忽略空气阻力。",catalogueSource:"evidence-register",formulaReferenceStatus:"verified",formulaReferenceLabel:"公式来源已逐项核查",assumptionsStatus:"documented",assumptionsLabel:"假设已记录",independentBenchmarkStatus:"verified",benchmarkLabel:"解析基准已登记",measuredDatasetStatus:"not_supplied",measuredDatasetLabel:"未提供实测数据集",verificationScopeLabel:"公式/解析基准口径核查，不代表软件或实验验证",parameters:[{key:"v0",label:"初速度",value:32,unit:"m/s"},{key:"angle",label:"发射角",value:45,unit:"°"}],results:[{label:"射程",value:104.48979591836735,display:"104.49",unit:"m"}]};
const reproducibleNotebook=notebook.normalizeNotebookRecords([reproducibleNotebookRow]);
if(reproducibleNotebook.length!==1||reproducibleNotebook[0].modelId!=="projectile"||reproducibleNotebook[0].modelVersion!=="1.0.0"||reproducibleNotebook[0].equation!=="x=v0*cos(theta)*t"||reproducibleNotebook[0].parameters.length!==2||reproducibleNotebook[0].results[0].value!==104.48979591836735||reproducibleNotebook[0].assumptions!=="忽略空气阻力。"||reproducibleNotebook[0].catalogueSource!=="evidence-register"||reproducibleNotebook[0].formulaReferenceStatus!=="verified"||reproducibleNotebook[0].independentBenchmarkStatus!=="verified"||reproducibleNotebook[0].measuredDatasetStatus!=="not_supplied"||!reproducibleNotebook[0].verificationScopeLabel)throw Error("Notebook must preserve model version, evidence provenance, assumptions, exact output and input parameters");
const legacyNotebook=notebook.normalizeNotebookRecords([validNotebookRow]);
if(legacyNotebook.length!==1||legacyNotebook[0].catalogueSource!==""||legacyNotebook[0].formulaReferenceLabel!=="")throw Error("Legacy notebook rows must remain readable without fabricated evidence metadata");
const invalidEvidence=notebook.normalizeNotebookRecords([{...reproducibleNotebookRow,id:1700000000006,formulaReferenceLabel:"x".repeat(241)}]);
if(invalidEvidence.length!==0)throw Error("Notebook accepted oversized evidence metadata");
const invalidParameters=notebook.normalizeNotebookRecords([{...reproducibleNotebookRow,id:1700000000005,parameters:[{key:"v0",label:"初速度",value:Infinity,unit:"m/s"}]}]);
if(invalidParameters.length!==0)throw Error("Notebook accepted non-finite reproducibility parameters");
const manualEntries=notebook.buildManualMeasurementEntries([{label:"射程",unit:"m",measuredValue:"99.75",uncertainty:"0.25"}]);
const measuredNotebook=notebook.createNotebookRecord({...reproducibleNotebookRow,id:1700000000007,measurementSource:"manual",measurements:manualEntries});
if(measuredNotebook.measurements.length!==1||Math.abs(measuredNotebook.measurements[0].delta-(99.75-reproducibleNotebookRow.results[0].value))>1e-12||measuredNotebook.measurements[0].uncertainty!==.25)throw Error("Manual measurement snapshot failed model comparison or uncertainty preservation");
let malformedMeasurementRejected=false;
try{notebook.buildManualMeasurementEntries([{label:"射程",unit:"m",measuredValue:"0x10",uncertainty:""}]);}catch{malformedMeasurementRejected=true;}
if(!malformedMeasurementRejected)throw Error("Manual measurement input accepted non-decimal numeric coercion");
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
if(!notebookPage.includes("applyFilters()")||!notebookPage.includes("matchesQuery")||!notebookPage.includes("matchesFilter")||!notebookPage.includes("clearFilters")||!notebookPage.includes("allRecords")||!notebookPage.includes('"evidence-register"')||!notebookPage.includes('"native-extension"')||!notebookPage.includes('"formula-verified"')||!notebookPage.includes('"formula-review"'))throw Error("Notebook search/evidence filter logic is not wired.");
const notebookWxml=fs.readFileSync(path.join(root,"pages/notebook/index.wxml"),"utf8");
if(!notebookWxml.includes('bindinput="onSearchInput"')||!notebookWxml.includes('bindtap="chooseFilter"')||!notebookWxml.includes('filteredCount')||!notebookWxml.includes('wx:elif="{{filteredCount===0}}"'))throw Error("Notebook search/filter/no-match UI is incomplete.");
if(!experimentPage.includes("modelId:this.data.experiment.model")||!experimentPage.includes("equation:this.data.experiment.equation")||!experimentPage.includes("parameters:this.data.fields.map")||!experimentPage.includes("value:r.value")||!experimentPage.includes("assumptions:this.data.assumption")||!experimentPage.includes("modelVersion:this.data.experiment.modelVersion")||!experimentPage.includes("catalogueSource:this.data.experiment.catalogueSource")||!experimentPage.includes("independentBenchmarkStatus:this.data.experiment.independentBenchmarkStatus")||!experimentPage.includes("verificationScopeLabel:this.data.experiment.verificationScopeLabel")||!notebookWxml.includes("item.parameters")||!notebookWxml.includes("item.equation")||!notebookWxml.includes("item.assumptions")||!notebookWxml.includes("item.formulaReferenceLabel")||!notebookWxml.includes("item.benchmarkLabel")||!notebookWxml.includes("item.measuredDatasetLabel")||!notebookWxml.includes("item.verificationScopeLabel"))throw Error("Experiment notebook must save and display reproducible model input snapshots");
const experimentWxml=fs.readFileSync(path.join(root,"pages/experiment/index.wxml"),"utf8");
if(!experimentPage.includes("onMeasuredInput")||!experimentPage.includes("buildManualMeasurementEntries")||!experimentWxml.includes("MANUAL MEASUREMENT")||!experimentWxml.includes("item.measuredValue")||!experimentWxml.includes("item.uncertainty")||!notebookWxml.includes("item.measurements")||!notebookWxml.includes("measurement.deltaDisplay"))throw Error("Manual measurement capture and model-comparison UI are not fully wired");
if(!experimentPage.includes("[record,...stored]")||!notebookPage.includes("let removed = false"))throw Error("Notebook write/delete paths must preserve unrelated raw rows");

const cataloguePageSource=fs.readFileSync(path.join(root,"pages/catalogue/index.js"),"utf8");
const catalogueMarkup=fs.readFileSync(path.join(root,"pages/catalogue/index.wxml"),"utf8");
if(!catalogueMarkup.includes('wx:for="{{experiments}}"')||!catalogueMarkup.includes('bindinput="onSearchInput"')||!catalogueMarkup.includes('bindtap="chooseCategory"')||!catalogueMarkup.includes('bindtap="chooseStateFilter"')||!catalogueMarkup.includes('bindtap="chooseEvidenceFilter"')||!catalogueMarkup.includes("item.formulaReferenceLabel")||!catalogueMarkup.includes("item.benchmarkLabel")||!catalogueMarkup.includes("evidenceFilterOptions")||!catalogueMarkup.includes("stateFilterOptions")||!catalogueMarkup.includes("重置检索与筛选"))throw Error("Catalogue UI must render composable taxonomy, migration-state and scientific-evidence filters");
if(!cataloguePageSource.includes("applyFilters()")||!cataloguePageSource.includes("encodeURIComponent(id)"))throw Error("Catalogue search/filter/navigation contract missing");
let catalogueDefinition;
const catalogueNavigations=[],catalogueToasts=[];
vm.runInNewContext(cataloguePageSource,{
 Page(value){catalogueDefinition=value;},
 require(name){if(name==="../../data/experiments")return list;throw Error("Unexpected catalogue dependency: "+name);},
 wx:{navigateTo(value){catalogueNavigations.push(value);},showToast(value){catalogueToasts.push(value);}}
},{filename:"miniprogram/pages/catalogue/index.js",timeout:1000});
const catalogueInstance={...catalogueDefinition,data:{...catalogueDefinition.data},setData(patch){this.data={...this.data,...patch};}};
catalogueInstance.onLoad();
if(catalogueInstance.data.allExperiments.length!==110||catalogueInstance.data.manifestCount!==108||catalogueInstance.data.extensionCount!==2||catalogueInstance.data.availableCount!==6||catalogueInstance.data.reviewCount!==104)throw Error("Catalogue must expose 108 register entries, 2 native extensions, 6 native models and 104 pending entries");
const stateCounts=catalogueInstance.data.stateFilterOptions.map(x=>x.count).join(",");
if(stateCounts!=="110,6,104")throw Error("Catalogue migration-state facets must reflect 110/6/104 source counts");
const evidenceOptions=catalogueInstance.data.evidenceFilterOptions;
for(const [id,count] of [["formula-verified",21],["formula-partial",2],["formula-pending",87],["assumptions-documented",25],["assumptions-unstructured",85],["benchmark-verified",10],["benchmark-missing",100],["measured-supplied",0]]){
 const option=evidenceOptions.find(x=>x.id===id);
 if(!option||option.count!==count)throw Error("Catalogue evidence facet count mismatch: "+id);
}
catalogueInstance.chooseStateFilter({currentTarget:{dataset:{id:"available"}}});
if(catalogueInstance.data.visibleCount!==6||catalogueInstance.data.experiments.some(x=>x.state!=="available"))throw Error("Native-model state filter mismatch");
catalogueInstance.chooseEvidenceFilter({currentTarget:{dataset:{id:"formula-verified"}}});
if(catalogueInstance.data.visibleCount!==3||catalogueInstance.data.experiments.some(x=>x.formulaReferenceStatus!=="verified"))throw Error("Formula verification filter must compose with model state");
catalogueInstance.chooseCategory({currentTarget:{dataset:{category:"物理"}}});
if(catalogueInstance.data.visibleCount!==3||catalogueInstance.data.experiments.some(x=>x.category!=="物理"))throw Error("Taxonomy filter must compose with state and formula evidence");
catalogueInstance.onSearchInput({detail:{value:"公式来源已逐项核查"}});
if(catalogueInstance.data.visibleCount!==3)throw Error("Evidence metadata must be searchable as part of the composed filter");
catalogueInstance.chooseEvidenceFilter({currentTarget:{dataset:{id:"measured-supplied"}}});
if(catalogueInstance.data.visibleCount!==0||!catalogueInstance.data.isEmpty)throw Error("Measured-data filter must return an honest zero-result state");
catalogueInstance.chooseStateFilter({currentTarget:{dataset:{id:"invalid"}}});
if(catalogueInstance.data.activeStateFilter!=="available")throw Error("Unknown model-state filter must be rejected");
catalogueInstance.resetFilters();
if(catalogueInstance.data.visibleCount!==110||catalogueInstance.data.activeFilter!=="全部"||catalogueInstance.data.activeStateFilter!=="all"||catalogueInstance.data.activeEvidenceFilter!=="all"||catalogueInstance.data.query!=="")throw Error("Composite filter reset must restore all 110 experiments");
catalogueInstance.onSearchInput({detail:{value:"吉布斯自由能"}});
if(catalogueInstance.data.visibleCount<1||!catalogueInstance.data.experiments.some(x=>x.name==="吉布斯自由能与自发性"))throw Error("Catalogue search did not find the expected chemistry topic");
catalogueInstance.chooseCategory({currentTarget:{dataset:{category:"化学"}}});
if(catalogueInstance.data.experiments.some(x=>x.category!=="化学"))throw Error("Chemistry category filter leaked another category");
catalogueInstance.onSearchInput({detail:{value:"不存在的实验名称"}});
if(!catalogueInstance.data.isEmpty||catalogueInstance.data.visibleCount!==0)throw Error("Catalogue empty search state was not exposed");
catalogueInstance.clearSearch();
catalogueInstance.chooseCategory({currentTarget:{dataset:{category:"全部"}}});
if(catalogueInstance.data.visibleCount!==110)throw Error("Resetting search and category must restore the complete catalogue");
catalogueInstance.openExperiment({currentTarget:{dataset:{id:"p10"}}});
if(catalogueNavigations.length!==1||catalogueNavigations[0].url!=="/pages/experiment/index?id=p10")throw Error("Native experiment navigation failed");
catalogueInstance.openExperiment({currentTarget:{dataset:{id:"invalid"}}});
if(catalogueToasts.length!==1)throw Error("Unknown experiment ID must be rejected");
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
