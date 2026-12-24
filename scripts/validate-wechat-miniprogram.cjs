const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),root=path.resolve(__dirname,"../miniprogram");
function loadWxModule(file){const module={exports:{}};vm.runInNewContext(fs.readFileSync(file,"utf8"),{module,exports:module.exports,require,Math,Number,Error});return module.exports}
const required=["app.js","app.json","app.wxss","sitemap.json","data/experiments.js","utils/domain.js","pages/catalogue/index.js","pages/catalogue/index.wxml","pages/catalogue/index.wxss","pages/experiment/index.js","pages/experiment/index.wxml","pages/experiment/index.wxss","pages/notebook/index.js","pages/notebook/index.wxml","pages/notebook/index.wxss"];
for(const f of required){const p=path.join(root,f);if(!fs.existsSync(p)||!fs.statSync(p).size)throw Error("Missing or empty: "+f)}
const cfg=JSON.parse(fs.readFileSync(path.join(root,"app.json"),"utf8"));for(const page of cfg.pages)for(const ext of [".js",".wxml",".wxss"])if(!fs.existsSync(path.join(root,page+ext)))throw Error("Missing route asset: "+page+ext);
const list=loadWxModule(path.join(root,"data/experiments.js")),available=list.filter(x=>x.state==="available");if(list.length!==8||available.length!==4)throw Error("Expected 8 curated models and exactly 4 validated native models");
const d=loadWxModule(path.join(root,"utils/domain.js")),p=d.projectile({v0:32,angle:45,g:9.8});if(Math.abs(p.range-104.48979591836735)>1e-9)throw Error("Projectile reference mismatch");
if(Math.abs(d.pendulum({length:1,g:9.8})-2.0060666807106475)>1e-12)throw Error("Pendulum reference mismatch");
if(Math.abs(d.spring({mass:1,k:30,x:.6,v:0}).total-5.4)>1e-12)throw Error("Spring energy reference mismatch");
const o=d.ohms({voltage:12,resistance:12});if(o.current!==1||o.power!==12||o.heat60!==720)throw Error("Ohm reference mismatch");
for(const f of required.filter(x=>x.endsWith(".js")))new Function(fs.readFileSync(path.join(root,f),"utf8"));
console.log("WeChat Mini Program routes, source files and four numerical reference vectors passed.");