
(function(){
'use strict';
var E=function(i){return document.getElementById(i);};
var esc=function(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});};
var C=function(v,a,b){return v<a?a:(v>b?b:v);};
var F=function(v,n){n=(n===undefined)?2:n;if(!isFinite(v))return'—';if(Math.abs(v)>=1e6||(Math.abs(v)<1e-3&&v!==0))return v.toExponential(2);return Number(v).toFixed(n);};
var SE=function(m){var b=E('eb3');if(!b)return;b.textContent='⚠ '+m;b.style.display='block';clearTimeout(SE.t);SE.t=setTimeout(function(){b.style.display='none';},6000);};
function dSpr(c,x1,y1,x2,y2,co,am){var dx=x2-x1,dy=y2-y1,L=Math.sqrt(dx*dx+dy*dy);if(L<12)return;var ux=dx/L,uy=dy/L,nx=-uy,ny=ux;var ld=Math.min(18,L*0.13),n=co*2,sp=L-2*ld;c.beginPath();c.moveTo(x1,y1);c.lineTo(x1+ux*ld,y1+uy*ld);for(var i=1;i<n;i++){var t=ld+sp*i/n,s=(i%2?1:-1)*am;c.lineTo(x1+ux*t+nx*s,y1+uy*t+ny*s);}c.lineTo(x2-ux*ld,y2-uy*ld);c.lineTo(x2,y2);c.stroke();}
function lb(c,t,x,y,col,sz,al){sz=sz||11;al=al||'left';c.save();c.font=sz+'px Menlo,Consolas,monospace';c.fillStyle=col;c.textAlign=al;c.textBaseline='middle';c.fillText(t,x,y);c.restore();}
function pl(c,t,x,y,bg,fg){c.save();c.font='11px Menlo,Consolas,monospace';var w=c.measureText(t).width+20;c.fillStyle=bg;var r=9;c.beginPath();c.moveTo(x+r,y);c.lineTo(x+w-r,y);c.quadraticCurveTo(x+w,y,x+w,y+r);c.lineTo(x+w,y+23-r);c.quadraticCurveTo(x+w,y+23,x+w-r,y+23);c.lineTo(x+r,y+23);c.quadraticCurveTo(x,y+23,x,y+23-r);c.lineTo(x,y+r);c.quadraticCurveTo(x,y,x+r,y);c.closePath();c.fill();c.fillStyle=fg;c.textAlign='left';c.textBaseline='middle';c.fillText(t,x+10,y+11.5);c.restore();}
function rr(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.lineTo(x+w-r,y);c.quadraticCurveTo(x+w,y,x+w,y+r);c.lineTo(x+w,y+h-r);c.quadraticCurveTo(x+w,y+h,x+w-r,y+h);c.lineTo(x+r,y+h);c.quadraticCurveTo(x,y+h,x,y+h-r);c.lineTo(x,y+r);c.quadraticCurveTo(x,y,x+r,y);c.closePath();}
function ptR(s,x0,y0,x1,y1){var w=x1-x0,h=y1-y0,P=2*(w+h);var d=(((s%1)+1)%1)*P;if(d<w)return[x0+d,y0];d-=w;if(d<h)return[x1,y0+d];d-=h;if(d<w)return[x1-d,y1];d-=w;return[x0,y1-d];}
// Public drawing primitives shared with the separately loaded experiment catalogue.
window.PHYS_DRAW={clamp:C,roundedRect:rr,pill:pl,label:lb,spring:dSpr,perimeterPoint:ptR};

var EXP=window.EXP||(window.EXP=[]);

/* ============ 引擎渲染器 ============ */
/* 曲线采样（单一事实源）：在 xR 上等距取 N=300 共 301 个点，fn 非有限值记为
 * null 断点。canvas 回退渲染与 ECharts 渲染共用同一点列，数值不做任何加工。 */
function curveSeriesData(g,p,t){
  var N=300,out=[];
  for(var k=0;k<=N;k++){
    var xv=g.xR[0]+(g.xR[1]-g.xR[0])*k/N;
    var yv=g.fn(p,xv,t||0);
    out.push([xv,Number.isFinite(yv)?yv:null]);
  }
  return out;
}
window.__physchemCurveSeriesData=curveSeriesData;
function drawCurve(c,W,H,p,st,g){
  var padL=64,padR=24,padT=32,padB=44;
  var gw=W-padL-padR,gh=H-padT-padB;
  var xR=g.xR,yR=g.yR;
  var x2p=function(x){return padL+(x-xR[0])/(xR[1]-xR[0])*gw;};
  var y2p=function(y){return padT+gh-(y-yR[0])/(yR[1]-yR[0])*gh;};
  var xt=g.xT||8,yt=g.yT||6;
  c.strokeStyle='rgba(120,160,220,.07)';c.lineWidth=1;
  for(var i=0;i<=xt;i++){var xx=xR[0]+(xR[1]-xR[0])*i/xt;var px=x2p(xx);c.beginPath();c.moveTo(px,padT);c.lineTo(px,padT+gh);c.stroke();lb(c,F(xx,1),px,padT+gh+14,'#5a6d87',10,'center');}
  for(var j=0;j<=yt;j++){var yy=yR[0]+(yR[1]-yR[0])*j/yt;var py=y2p(yy);c.beginPath();c.moveTo(padL,py);c.lineTo(padL+gw,py);c.stroke();lb(c,F(yy,1),padL-6,py,'#5a6d87',10,'right');}
  var col=g.col||'#a78bfa';
  c.strokeStyle=col+'80';c.lineWidth=2;
  c.beginPath();c.moveTo(padL,padT);c.lineTo(padL,padT+gh);c.lineTo(padL+gw,padT+gh);c.stroke();
  var data=curveSeriesData(g,p,st.t||0);
  c.beginPath();
  var hasPrev=false;
  for(var k=0;k<data.length;k++){
    var pt=data[k];
    if(pt[1]===null){hasPrev=false;continue;}
    var pxx=x2p(pt[0]),pyy=y2p(pt[1]);
    if(hasPrev)c.lineTo(pxx,pyy);else c.moveTo(pxx,pyy);
    hasPrev=true;
  }
  c.strokeStyle=col+'40';c.lineWidth=8;c.stroke();
  c.strokeStyle=col;c.lineWidth=2.4;c.stroke();
  if(g.mk){for(var m=0;m<g.mk.length;m++){
    var mk=g.mk[m],markerX=typeof mk.x==='function'?mk.x(p):mk.x,myValue=g.fn(p,markerX,st.t||0);
    if(!Number.isFinite(markerX)||!Number.isFinite(myValue))continue;
    var mx=x2p(markerX),my=y2p(myValue);c.fillStyle=mk.c||'#fbbf24';
    c.beginPath();c.arc(mx,my,5,0,7);c.fill();lb(c,mk.l||'',mx+8,my-14,mk.c||'#fbbf24',11);
  }}
  lb(c,g.xL||'x',padL+gw/2,padT+gh+30,col,11.5,'center');
  lb(c,g.yL||'y',padL-40,padT+10,col,11.5,'center');
  // Legend (2026-12-16): the series colour is fixed per experiment in
  // the catalogue; name it (and every marker) so colour is never the
  // only encoding. Offset left of the bench action column.
  var legendItems=[{label:g.yL||'y',color:col,line:true}];
  if(g.mk)for(var li=0;li<g.mk.length;li++){
    if(g.mk[li].l)legendItems.push({label:g.mk[li].l,color:g.mk[li].c||'#fbbf24',line:false});
  }
  c.save();c.font='11px Menlo,Consolas,monospace';
  var legendW=0;
  for(var lj=0;lj<legendItems.length;lj++)legendW=Math.max(legendW,c.measureText(legendItems[lj].label).width);
  legendW+=44;
  var legendX=W-128-legendW,legendY=padT+6,legendH=legendItems.length*18+10;
  if(legendX>padL+40){
    c.fillStyle='rgba(10,22,38,.85)';rr(c,legendX,legendY,legendW,legendH,7);c.fill();
    c.strokeStyle='rgba(120,160,220,.35)';c.lineWidth=1;rr(c,legendX,legendY,legendW,legendH,7);c.stroke();
    for(var lk=0;lk<legendItems.length;lk++){
      var ly=legendY+14+lk*18,item=legendItems[lk];
      if(item.line){c.strokeStyle=item.color;c.lineWidth=2.4;c.beginPath();c.moveTo(legendX+9,ly);c.lineTo(legendX+27,ly);c.stroke();}
      else{c.fillStyle=item.color;c.beginPath();c.arc(legendX+18,ly,4.5,0,7);c.fill();}
      lb(c,item.label,legendX+34,ly,'#dbe7f3',11);
    }
  }
  c.restore();
}
/* ============ 曲线类实验的 ECharts 渲染（6.1.0，本地 vendor 文件，零 CDN）============
 * 只替换渲染层：点列来自 curveSeriesData，与 canvas 回退完全同源；坐标范围、
 * 刻度数、轴标题、曲线颜色与标记点语义均按曲线定义 g 原样映射。ECharts 未能
 * 加载时 drawCurrentFrame 自动回退到 canvas 的 drawCurve，曲线始终可见。 */
var curveChart=null,curveChartSig='';
function curveOverlayEl(){return E('curveChart');}
function hideCurveChart(){
  var host=curveOverlayEl();if(host)host.style.display='none';
  if(cv)cv.style.visibility='';
  curveChartSig='';
}
function renderCurveChart(){
  var host=curveOverlayEl();if(!host||!cur||!cur.curve)return false;
  var g=cur.curve;
  var sig=cur.id+'|'+JSON.stringify(P);
  if(host.style.display==='none'){host.style.display='block';if(cv)cv.style.visibility='hidden';}
  if(!curveChart)curveChart=window.echarts.init(host);
  if(sig===curveChartSig)return true;
  var col=g.col||'#a78bfa';
  var data=curveSeriesData(g,P,ST.t||0);
  var seriesName=g.yL||cur.name;
  var series=[
    {type:'line',data:data,showSymbol:false,connectNulls:false,silent:true,z:1,lineStyle:{color:col,width:8,opacity:0.25}},
    {name:seriesName,type:'line',data:data,showSymbol:false,connectNulls:false,z:2,lineStyle:{color:col,width:2.4},itemStyle:{color:col},emphasis:{focus:'series'}}
  ];
  var legendData=[{name:seriesName,icon:'roundRect',itemStyle:{color:col}}];
  if(g.mk&&g.mk.length){
    var pts=[];
    for(var m=0;m<g.mk.length;m++){
      var mk=g.mk[m],markerX=typeof mk.x==='function'?mk.x(P):mk.x,myValue=g.fn(P,markerX,ST.t||0);
      if(!Number.isFinite(markerX)||!Number.isFinite(myValue))continue;
      pts.push({coord:[markerX,myValue],value:myValue,symbol:'circle',symbolSize:10,itemStyle:{color:mk.c||'#fbbf24'},label:{show:true,formatter:mk.l||'',color:mk.c||'#fbbf24',fontSize:11,position:'top',fontFamily:'Menlo,Consolas,monospace'}});
      if(mk.l){
        // Legend proxy for the marker: same point, same fixed colour,
        // named so the legend can carry it (markPoint has no legend).
        series.push({name:mk.l,type:'scatter',data:[[markerX,myValue]],symbol:'circle',symbolSize:10,z:3,itemStyle:{color:mk.c||'#fbbf24'},label:{show:false},tooltip:{show:false}});
        legendData.push({name:mk.l,icon:'circle',itemStyle:{color:mk.c||'#fbbf24'}});
      }
    }
    if(pts.length)series[1].markPoint={data:pts};
  }
  curveChart.setOption({
    animation:false,
    textStyle:{fontFamily:'Menlo,Consolas,monospace'},
    grid:{left:64,right:24,top:32,bottom:44},
    legend:{data:legendData,top:4,right:16,textStyle:{color:'#dbe7f3',fontSize:11},itemWidth:18,itemHeight:10,backgroundColor:'rgba(10,22,38,.85)',borderColor:'rgba(120,160,220,.35)',borderWidth:1,borderRadius:7,padding:[5,9]},
    tooltip:{trigger:'axis',backgroundColor:'#0a1626',borderColor:'#2b465d',textStyle:{color:'#dbe7f3',fontSize:11},formatter:function(ps){var list=Array.isArray(ps)?ps:[ps];var p=null;for(var i=0;i<list.length;i++){if(list[i]&&list[i].seriesIndex===1){p=list[i];break;}}if(!p)p=list[0];if(!p||!Array.isArray(p.value)||p.value[1]===null||p.value[1]===undefined)return '无有效值';return (g.xL||'x')+'：'+F(p.value[0],3)+'<br/>'+(g.yL||'y')+'：'+F(p.value[1],4);}},
    xAxis:{type:'value',min:g.xR[0],max:g.xR[1],splitNumber:g.xT||8,name:g.xL||'x',nameLocation:'middle',nameGap:30,nameTextStyle:{color:col,fontSize:11.5},axisLabel:{color:'#5a6d87',fontSize:10,formatter:function(v){return F(v,1);}},axisLine:{lineStyle:{color:col,opacity:0.5}},splitLine:{lineStyle:{color:'rgba(120,160,220,.07)'}}},
    yAxis:{type:'value',min:g.yR[0],max:g.yR[1],splitNumber:g.yT||6,name:g.yL||'y',nameTextStyle:{color:col,fontSize:11.5},axisLabel:{color:'#5a6d87',fontSize:10,formatter:function(v){return F(v,1);}},axisLine:{show:false},splitLine:{lineStyle:{color:'rgba(120,160,220,.07)'}}},
    series:series
  },{notMerge:true});
  curveChartSig=sig;
  host.setAttribute('aria-label',cur.name+' 参数曲线');
  return true;
}
function mkCurve(g){
  return {id:g.id,name:g.name,cat:g.cat,tags:g.tags,brief:g.brief,params:g.p,formulas:g.f,curve:typeof g.draw==='function'?null:g,
    challenge:g.ch||null,
    predict:g.pv||null,
    resetOnChange:!!g.rc,init:function(){return{t:0};},step:function(p,dt,st){st.t=(st.t||0)+dt;},
    draw:function(c,W,H,p,st){
      // Curve models may provide a physical diagram (for example, Snell-law rays).
      // Preserve that renderer; otherwise use the shared curve plot.
      if(typeof g.draw==='function')return g.draw(c,W,H,p,st);
      drawCurve(c,W,H,p,st,g);
    },readout:g.ro,tutor:g.tt,video:g.mv||null};
}
function mkMotion(g){
  return {id:g.id,name:g.name,cat:g.cat,tags:g.tags,brief:g.brief,params:g.p,formulas:g.f,resetOnChange:!!g.rc,
    init:function(){return{t:0};},step:function(p,dt,st){st.t=(st.t||0)+dt;},
    draw:function(c,W,H,p,st){
      var t=st.t||0,T=g.dur(p),tc=t%T;
      c.strokeStyle='rgba(120,160,220,.06)';c.lineWidth=1;
      for(var x=40;x<W-20;x+=44){c.beginPath();c.moveTo(x,24);c.lineTo(x,H-40);c.stroke();}
      for(var y=H-40;y>24;y-=44){c.beginPath();c.moveTo(40,y);c.lineTo(W-20,y);c.stroke();}
      if(g.gr!==false){c.strokeStyle='#1f6f66';c.lineWidth=3;c.beginPath();c.moveTo(30,H-40);c.lineTo(W-16,H-40);c.stroke();}
      if(g.tr!==false){c.beginPath();for(var i=0;i<=120;i++){var ti=tc*i/120;var pn=g.pos(p,ti,W,H);i?c.lineTo(pn.x,pn.y):c.moveTo(pn.x,pn.y);}
        c.strokeStyle=(g.col||'#a78bfa')+'60';c.lineWidth=2;c.stroke();}
      var pt=g.pos(p,tc,W,H);
      var gr=c.createRadialGradient(pt.x-3,pt.y-3,1,pt.x,pt.y,20);
      gr.addColorStop(0,'#fff');gr.addColorStop(.45,g.col||'#fbbf24');gr.addColorStop(1,(g.col||'#fbbf24')+'00');
      c.fillStyle=gr;c.beginPath();c.arc(pt.x,pt.y,20,0,7);c.fill();
      c.fillStyle='#fff';c.beginPath();c.arc(pt.x,pt.y,6,0,7);c.fill();
      if(g.ex)g.ex(c,W,H,p,st,pt);
      if(g.bd)for(var b=0;b<g.bd.length;b++){var bd=g.bd[b];pl(c,bd.t(p,st),26,22+b*30,bd.bg,bd.fg);}
    },
    readout:g.ro,tutor:g.tt,video:g.mv||null};
}
function mkPart(g){
  return {id:g.id,name:g.name,cat:g.cat,tags:g.tags,brief:g.brief,params:g.p,formulas:g.f,resetOnChange:!!g.rc,
    init:function(){return{t:0,dt:0.016,ps:null};},
    step:function(p,dt,st){st.t=(st.t||0)+dt;st.dt=Math.min(dt,0.05);},
    draw:function(c,W,H,p,st){
      var n=g.n||60;
      var bx=W*0.14,by=52,bw=W*0.72,bh=H-110;
      c.fillStyle='rgba(12,22,40,.85)';rr(c,bx,by,bw,bh,10);c.fill();
      c.strokeStyle=g.bc||'rgba(34,211,238,.55)';c.lineWidth=2.5;rr(c,bx,by,bw,bh,10);c.stroke();
      if(!st.ps){st.ps=[];for(var i=0;i<n;i++){var a=Math.random()*Math.PI*2;st.ps.push({x:Math.random(),y:Math.random(),vx:Math.cos(a),vy:Math.sin(a),r:(g.rMin||2)+((g.rMax||4)-(g.rMin||2))*Math.random()});}}
      var spd=g.speed?g.speed(p):0.3;var hue=g.hue?g.hue(p):200;
      for(var k=0;k<st.ps.length;k++){var pt=st.ps[k];pt.x+=pt.vx*spd*st.dt;pt.y+=pt.vy*spd*st.dt;
        if(pt.x<0.03){pt.x=0.03;pt.vx*=-1;}if(pt.x>0.97){pt.x=0.97;pt.vx*=-1;}
        if(pt.y<0.03){pt.y=0.03;pt.vy*=-1;}if(pt.y>0.97){pt.y=0.97;pt.vy*=-1;}
        var x=bx+pt.x*bw,y=by+pt.y*bh;var gr=c.createRadialGradient(x,y,0,x,y,pt.r*3.5);
        gr.addColorStop(0,'hsla('+hue+',90%,72%,1)');gr.addColorStop(1,'hsla('+hue+',90%,60%,0)');
        c.fillStyle=gr;c.beginPath();c.arc(x,y,pt.r*3.5,0,7);c.fill();
        c.fillStyle='hsl('+hue+',95%,84%)';c.beginPath();c.arc(x,y,pt.r,0,7);c.fill();}
      if(g.bd)for(var b=0;b<g.bd.length;b++){var bd=g.bd[b];pl(c,bd.t(p,st),20,20+b*30,bd.bg,bd.fg);}
    },
    readout:g.ro,tutor:g.tt,video:g.mv||null};
}

// The catalogue is loaded after this engine file and uses these factories to register models.
window.mkCurve=mkCurve;
window.mkMotion=mkMotion;
window.mkPart=mkPart;

/* ============ 辅助：参数 ============ */
function P(k,l,mn,mx,s,v,u){return{key:k,label:l,min:mn,max:mx,step:s,value:v,unit:u||''};}

/* ============================================================
   引擎
   ============================================================ */
var cv,ctx,sw,resizeObserver=null;
var W=800,H=500;
var cur=null,P={},ST={};
var overviewMode=false;
var paused=false;
/* 测量挑战（当前仅 o4 黑体辐射声明 challenge）：会话状态只存在于这个
 * 内存变量里，切换实验即重置，不写 localStorage、不进实验存档。 */
var challengeSession=null;
/* 预测—验证挑战（当前仅 o5 光电效应声明 pv）：预测与战绩同样只存
 * 这个内存变量，切换实验即重置，不写 localStorage、不进实验存档。 */
var pvSession=null;
/* ---------------- 本地错误事件账（第四波 #4 范式复制） ----------------
 * 档案加载损坏、导入被拒、保存失败等失败路径在此留一条结构化事件
 * （kind + 时间 + 白名单 context 摘要 + 指纹），只存本地独立键，
 * 可经档案抽屉的「导出错误日志」导出、随报障附带。隐私靠结构：
 * context 只走白名单键（阶段、错误类名、条数、字节数等），实验
 * 名称与观察备注等用户文本没有任何键可以借道进入事件。记账尽力
 * 而为：recordErrorEvent 全吞异常、失败返回 false，原失败行为
 * （锁定/拒绝/降级）一字不变。领域模块不可用时走字面量 fallback
 * 构造（与领域层同一事件形状、同一指纹公式），因为「领域模块
 * 加载失败」本身正是要记录的失败之一。
 * 注意：本段刻意放在存档持久化段（SAVE_KEY 起）之外——校验器与
 * 故障测试抽取该段时 recordErrorEvent 不存在，各接入点以 typeof
 * 守卫跳过记账，既有写入计数断言不受污染。 */
var ERROR_EVENT_LOG_KEY='physchem-error-events-v1';
var ERROR_EVENT_LOG_FALLBACK_MAX=200;
var ERROR_EVENT_CONTEXT_KEYS=['stage','errorName','storageKind','rowCount','fileSizeBytes','preserved','fallback'];
function sanitizeErrorEventContextFallback(context){
  var clean={};
  if(!context||typeof context!=='object'||Array.isArray(context))return clean;
  for(var i=0;i<ERROR_EVENT_CONTEXT_KEYS.length;i++){
    var key=ERROR_EVENT_CONTEXT_KEYS[i];
    if(!Object.prototype.hasOwnProperty.call(context,key))continue;
    var value=context[key];
    if(typeof value==='string')clean[key]=value.slice(0,64);
    else if(typeof value==='number'&&isFinite(value))clean[key]=value;
    else if(typeof value==='boolean')clean[key]=value;
  }
  return clean;
}
function buildErrorEventFallback(kind,message,context,at){
  var clean=sanitizeErrorEventContextFallback(context);
  var fingerprint=[kind,clean.errorName||'',clean.stage||''].map(function(part){return String(part).toLowerCase();}).join('|');
  var hash=5381;
  for(var i=0;i<fingerprint.length;i++)hash=((hash<<5)+hash+fingerprint.charCodeAt(i))>>>0;
  return {
    id:'err-'+hash.toString(16)+'-'+String(Date.parse(at)||0),
    at:at,lastAt:at,kind:kind,
    message:String(message||'').slice(0,240),
    fingerprint:fingerprint,
    count:1,
    context:clean
  };
}
function recordErrorEvent(kind,error,context){
  try{
    var at=new Date().toISOString();
    var detail={};
    if(context&&typeof context==='object'){
      for(var key in context)if(Object.prototype.hasOwnProperty.call(context,key))detail[key]=context[key];
    }
    if(error&&error.name&&detail.errorName===undefined)detail.errorName=String(error.name);
    var message=error&&error.message?String(error.message):String(kind);
    var events=[];
    try{
      var raw=localStorage.getItem(ERROR_EVENT_LOG_KEY);
      if(raw!==null){var parsed=JSON.parse(raw);if(Array.isArray(parsed))events=parsed;}
    }catch(_){events=[];}
    var next;
    var domain=(typeof window!=='undefined'&&window)?window.PHYS_DOMAIN:null;
    if(domain&&typeof domain.appendErrorEvent==='function'){
      next=domain.appendErrorEvent(events,{kind:kind,message:message,context:detail},at);
    }else{
      var event=buildErrorEventFallback(kind,message,detail,at);
      var index=-1;
      for(var i=0;i<events.length;i++){
        if(events[i]&&events[i].fingerprint===event.fingerprint){index=i;break;}
      }
      if(index>=0){
        var merged={};
        for(var mk in events[index])if(Object.prototype.hasOwnProperty.call(events[index],mk))merged[mk]=events[index][mk];
        merged.lastAt=at;
        merged.message=event.message||merged.message;
        merged.count=(typeof events[index].count==='number'?events[index].count:1)+1;
        next=events.slice(0,index).concat([merged],events.slice(index+1));
      }else{
        next=events.concat([event]);
      }
      if(next.length>ERROR_EVENT_LOG_FALLBACK_MAX)next=next.slice(next.length-ERROR_EVENT_LOG_FALLBACK_MAX);
    }
    localStorage.setItem(ERROR_EVENT_LOG_KEY,JSON.stringify(next));
    return true;
  }catch(_){
    return false;
  }
}
function exportErrorLog(){
  var events=[];
  try{
    var raw=localStorage.getItem(ERROR_EVENT_LOG_KEY);
    if(raw!==null){var parsed=JSON.parse(raw);if(Array.isArray(parsed))events=parsed;}
  }catch(error){
    toast('错误日志读取失败：'+(error&&error.message?error.message:'浏览器存储不可用'));
    return false;
  }
  if(!events.length){toast('暂无错误记录。');return false;}
  try{
    var exportedAt=new Date().toISOString();
    var domain=(typeof window!=='undefined'&&window)?window.PHYS_DOMAIN:null;
    var payload=domain&&typeof domain.buildErrorLogExport==='function'
      ?domain.buildErrorLogExport(events,exportedAt)
      :{
        schemaVersion:1,
        exportedAt:exportedAt,
        storage:'local-browser-error-log',
        eventCount:events.length,
        totalOccurrences:events.reduce(function(sum,entry){return sum+(entry&&Number.isInteger(entry.count)?entry.count:1);},0),
        groups:[],
        events:events
      };
    var blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json;charset=utf-8'});
    var url=URL.createObjectURL(blob);
    var link=document.createElement('a');
    link.href=url;
    link.download='physchem-error-log-'+exportedAt.slice(0,10)+'.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    deferArchiveObjectUrlRelease(url);
    toast('错误日志已导出，可随问题反馈一并发送');
    return true;
  }catch(error){
    recordErrorEvent('export_failed',error,{stage:'error-log-export'});
    toast('错误日志导出失败：'+(error&&error.message?error.message:'浏览器存储不可用'));
    return false;
  }
}
var SAVE_KEY='physchem_lab_saved_experiments_v1';

// Synchronous mirror: startup validation runs before the domain module can load.
function isValidParameterUnitReviewSnapshot(experimentId,snapshot){
  var expected=experimentId==='k13'?['k']:(experimentId==='k27'?['A']:null);
  if(!expected||!snapshot||typeof snapshot!=='object'||Array.isArray(snapshot))return false;
  var fields=Object.keys(snapshot).sort();
  if(fields.length!==2||fields[0]!=='schemaVersion'||fields[1]!=='unresolvedKeys'||snapshot.schemaVersion!==1)return false;
  var keys=denseExperimentArchiveArrayValues(snapshot.unresolvedKeys,4);
  return !!keys&&keys.length===expected.length&&keys.every(function(key,index){return typeof key==='string'&&key===expected[index];});
}
var ARCHIVE_MODEL_VERSION='physchem-engine-v2';
var saves=[];
var archiveCompareSelection=[];
var archiveCompareVisible=false;
var storageRecoveryRequired=false;
var archiveRawValue=null;
var archiveReadFailed=false;
// Load trace (migration registry spec: every read reports what it
// loaded). migratedFrom stays null — the registered chain has no
// transformation steps, generations coexist by validation. The
// domain layer (src/domain/index.js) owns the registry and the
// inspection pipeline; this segment runs synchronously before the
// domain module can load, so startup keeps the validators below
// (cross-checked against the registry in tests) and only the
// generation reporting lives here.
var archiveLoadTrace=null;
function experimentArchiveLoadedVersion(rows){
  if(!rows.length)return 1;
  return rows.some(function(item){return item.experimentSnapshotVersion===1;})?1:0;
}
function denseExperimentArchiveArrayValues(value,maxLength){
  try{
    if(!Array.isArray(value)||value.length>maxLength)return null;
    var keys=Reflect.ownKeys(value);
    if(keys.length!==value.length+1)return null;
    var values=[];
    for(var index=0;index<value.length;index++){
      var descriptor=Object.getOwnPropertyDescriptor(value,String(index));
      if(!descriptor||!descriptor.enumerable||!Object.prototype.hasOwnProperty.call(descriptor,'value'))return null;
      values.push(descriptor.value);
    }
    return values;
  }catch(error){
    // Revoked proxies and throwing reflection traps are invalid archive input.
    return null;
  }
}
function isValidExperimentSave(item){
  if(!item||typeof item!=='object'||Array.isArray(item))return false;
  var allowedFields=['name','time','params','note','readouts','formulaSnapshot','tutorSnapshot','experimentId','modelVersion','experimentSnapshotVersion','snapshotAt','parameterUnitReview'];
  if(Object.keys(item).some(function(key){return allowedFields.indexOf(key)===-1;}))return false;
  if(typeof item.name!=='string'||!item.name.trim()||item.name.length>160)return false;
  if(typeof item.time!=='string'||!item.time.trim()||item.time.length>80)return false;
  if(item.experimentId!==undefined && (typeof item.experimentId!=='string'||!item.experimentId.trim()||item.experimentId.length>80))return false;
  if(item.modelVersion!==undefined && (typeof item.modelVersion!=='string'||!item.modelVersion.trim()||item.modelVersion.length>80))return false;
  if(item.experimentSnapshotVersion!==undefined && item.experimentSnapshotVersion!==1)return false;
  if(item.parameterUnitReview!==undefined &&
     (item.experimentSnapshotVersion!==1 || !isValidParameterUnitReviewSnapshot(item.experimentId,item.parameterUnitReview)))return false;
  if(item.experimentSnapshotVersion===1 && (!item.experimentId || item.snapshotAt===undefined))return false;
  if(item.snapshotAt!==undefined && item.experimentSnapshotVersion!==1)return false;
  if(item.snapshotAt!==undefined && (typeof item.snapshotAt!=='string'||
     !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(item.snapshotAt)||
     !Number.isFinite(Date.parse(item.snapshotAt))||
     new Date(Date.parse(item.snapshotAt)).toISOString()!==item.snapshotAt))return false;
  if(item.note!==undefined && (typeof item.note!=='string'||item.note.length>1200||
     /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/.test(item.note)))return false;
  if(item.readouts!==undefined){
    var readouts=denseExperimentArchiveArrayValues(item.readouts,30);
    if(!readouts||!readouts.every(function(row){
      return !!row&&typeof row==='object'&&!Array.isArray(row)&&
        typeof row.label==='string'&&row.label.trim().length>0&&row.label.length<=120&&
        typeof row.value==='string'&&row.value.length<=180;
    }))return false;
  }
  if(item.formulaSnapshot!==undefined){
    var formulas=denseExperimentArchiveArrayValues(item.formulaSnapshot,20);
    if(!formulas||!formulas.every(function(row){
      return typeof row==='string'&&row.length>0&&row.length<=300;
    }))return false;
  }
  if(item.tutorSnapshot!==undefined && (typeof item.tutorSnapshot!=='string'||item.tutorSnapshot.length>2400))return false;
  if(!item.params||typeof item.params!=='object'||Array.isArray(item.params))return false;
  var keys=Object.keys(item.params);
  if(keys.length<1||keys.length>30)return false;
  return keys.every(function(key){
    return /^[A-Za-z][A-Za-z0-9_]*$/.test(key)&&Number.isFinite(item.params[key]);
  });
}
function isValidExperimentSaveList(value){
  if(!Array.isArray(value)||value.length>30||!value.every(isValidExperimentSave))return false;
  var identities=Object.create(null);
  return value.every(function(item){
    if(item.experimentSnapshotVersion!==1||!item.experimentId||!item.snapshotAt)return true;
    var parameters=Object.keys(item.params).sort().map(function(key){
      return [key,item.params[key]];
    });
    var identity=JSON.stringify([item.experimentId,item.snapshotAt,parameters]);
    if(identities[identity])return false;
    identities[identity]=true;
    return true;
  });
}
var rawSaved=null;
try{
  rawSaved=localStorage.getItem(SAVE_KEY);
  archiveRawValue=rawSaved;
}catch(readError){
  archiveReadFailed=true;
  storageRecoveryRequired=true;
  if(typeof recordErrorEvent==='function')recordErrorEvent('recovery_locked',readError,{stage:'archive-read',preserved:false});
  console.warn('无法读取实验档案缓存，已暂停覆盖写入；请导出恢复记录或导入有效备份',readError);
}
if(!archiveReadFailed){
  try{
    var restored=JSON.parse(rawSaved||'[]');
    if(!isValidExperimentSaveList(restored))throw new TypeError('实验存档内容或结构无效');
    saves=restored;
    archiveLoadTrace={loadedVersion:experimentArchiveLoadedVersion(restored),migratedFrom:null,source:'stored'};
  }catch(e){
    storageRecoveryRequired=true;
    // Privacy: a JSON.parse SyntaxError message can embed a snippet of
    // the raw archive bytes, so this path records only the error class
    // name with a static message — never the caught error's own text.
    if(typeof recordErrorEvent==='function')recordErrorEvent('recovery_locked',{name:e&&e.name?String(e.name):'Error',message:'实验存档读取失败，已启用恢复保护'},{stage:'archive-load',preserved:archiveRawValue!==null,fileSizeBytes:typeof rawSaved==='string'?rawSaved.length:0});
    console.warn('实验存档读取失败，已暂停覆盖写入；请导出原始存档或导入有效备份',e);
  }
}
function persistExperimentSaves(nextSaves){
  if(storageRecoveryRequired)return false;
  if(!isValidExperimentSaveList(nextSaves)){
    if(typeof recordErrorEvent==='function')recordErrorEvent('save_failed',null,{stage:'archive-validate',errorName:'ValidationError',rowCount:Array.isArray(nextSaves)?nextSaves.length:0});
    console.warn('拒绝写入结构无效的实验存档；原有存档保持不变');
    return false;
  }
  try{
    var serialized=JSON.stringify(nextSaves);
    localStorage.setItem(SAVE_KEY,serialized);
    saves=JSON.parse(serialized);
    archiveRawValue=serialized;
    archiveReadFailed=false;
    return true;
  }catch(e){
    storageRecoveryRequired=true;
    if(typeof recordErrorEvent==='function')recordErrorEvent('save_failed',e,{stage:'archive-write',rowCount:nextSaves.length});
    console.warn('实验存档写入失败，已启用恢复保护',e);
    return false;
  }
}
function buildExperimentArchiveBackup(){
  if(storageRecoveryRequired){
    return {
      format:'physchem-lab-archive-recovery',
      version:1,
      storageKey:SAVE_KEY,
      exportedAt:new Date().toISOString(),
      readFailed:archiveReadFailed,
      rawValue:archiveRawValue
    };
  }
  return JSON.parse(JSON.stringify(saves));
}
function restoreExperimentArchive(input){
  var candidate=input;
  // Restore runs after boot, so it goes through the domain-layer
  // inspection pipeline (migration registry) whenever the domain
  // module is loaded; the segment-local checks below are the
  // fallback for when it is not (same verdicts, cross-checked).
  var domainApi=(typeof window!=='undefined'&&window.PHYS_DOMAIN)||null;
  var pendingTrace=null;
  if(domainApi&&typeof domainApi.inspectExperimentArchive==='function'){
    var inspected=domainApi.inspectExperimentArchive(input,{storageKey:SAVE_KEY});
    if(!inspected||!inspected.ok)return false;
    candidate=inspected.rows;
    pendingTrace={loadedVersion:inspected.loadedVersion,migratedFrom:inspected.migratedFrom,source:inspected.source};
  }else{
    var traceSource='list';
    if(candidate&&!Array.isArray(candidate)&&candidate.format==='physchem-lab-archive-recovery'){
      if(candidate.version!==1||candidate.storageKey!==SAVE_KEY||typeof candidate.rawValue!=='string')return false;
      try{candidate=JSON.parse(candidate.rawValue);}catch(e){return false;}
      traceSource='envelope';
    }
    if(!isValidExperimentSaveList(candidate))return false;
    pendingTrace={loadedVersion:experimentArchiveLoadedVersion(candidate),migratedFrom:null,source:traceSource};
  }
  try{
    var serialized=JSON.stringify(candidate);
    localStorage.setItem(SAVE_KEY,serialized);
    saves=JSON.parse(serialized);
    archiveRawValue=serialized;
    archiveReadFailed=false;
    storageRecoveryRequired=false;
    archiveLoadTrace=pendingTrace;
    return true;
  }catch(e){
    storageRecoveryRequired=true;
    if(typeof recordErrorEvent==='function')recordErrorEvent('storage_fault',e,{stage:'archive-restore-write',rowCount:Array.isArray(candidate)?candidate.length:0});
    console.warn('实验档案恢复写入失败，恢复保护仍保持启用',e);
    return false;
  }
}
function deferArchiveObjectUrlRelease(url){
  // Safari and iOS may begin consuming the download after click() returns.
  // Keep the object URL alive briefly so the browser can finish reading it.
  setTimeout(function(){URL.revokeObjectURL(url);},1000);
}
function exportExperimentArchive(){
  try{
    var payload=buildExperimentArchiveBackup();
    var blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});
    var url=URL.createObjectURL(blob);
    var link=document.createElement('a');
    link.href=url;
    link.download=storageRecoveryRequired
      ? 'PhysChem_原始存档恢复包_'+new Date().toISOString().slice(0,10)+'.json'
      : 'PhysChem_实验档案备份_'+new Date().toISOString().slice(0,10)+'.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    deferArchiveObjectUrlRelease(url);
    toast(storageRecoveryRequired?'已导出原始存档恢复包；请妥善保管并检查内容。':'实验档案备份已导出');
  }catch(error){
    // Record-and-rethrow: the failure surfaces exactly as before,
    // only now it also lands in the local error event log.
    if(typeof recordErrorEvent==='function')recordErrorEvent('export_failed',error,{stage:'archive-export'});
    throw error;
  }
}
/* -------- 口令加密备份（第六波 #3 推广：统一信封 + age） --------
 * The encrypted export wraps the domain layer's unified backup
 * envelope (the archive record array as its single dataset) in the
 * age file format (passphrase / scrypt mode), using the vendored
 * age-encryption bundle (FiloSottile/typage, BSD-3,
 * assets/js/vendor/). The bundle is a classic script loaded on
 * demand only when the user actually encrypts or decrypts — it is
 * not part of the first screen and not in the service-worker
 * precache. The resulting .age file is a standard age file: it can
 * be decrypted with the official age CLI on any machine, without
 * this application.
 * Plaintext behavior is unchanged: the healthy plaintext export is
 * still the bare record array, the recovery packet still carries
 * the raw stored bytes, and both keep importing through
 * restoreExperimentArchive exactly as before. The encrypted export
 * is refused while recovery protection is active — the raw
 * recovery packet is the channel for unreadable bytes, and data
 * that cannot be read is never sealed into an envelope.
 * Passphrase discipline: the passphrase exists only in a local
 * variable for the duration of the call. It is never written to
 * localStorage, never put into an error event, and never sent
 * anywhere; the error paths below record only stage and error
 * class, with static messages. */
var physchemAgeEncryptionLoadPromise=null;
function loadPhyschemAgeEncryption(){
  if(window.age&&typeof window.age.Encrypter==='function')return Promise.resolve(window.age);
  if(physchemAgeEncryptionLoadPromise)return physchemAgeEncryptionLoadPromise;
  physchemAgeEncryptionLoadPromise=new Promise(function(resolve,reject){
    var script=document.createElement('script');
    script.src='assets/js/vendor/age-encryption.js';
    script.onload=function(){
      if(window.age&&typeof window.age.Encrypter==='function')resolve(window.age);
      else reject(new Error('age 加密组件加载后不可用'));
    };
    script.onerror=function(){reject(new Error('age 加密组件加载失败'));};
    document.head.appendChild(script);
  });
  return physchemAgeEncryptionLoadPromise;
}
function exportEncryptedArchive(){
  if(storageRecoveryRequired){
    toast('存档处于恢复保护状态，已阻止加密导出；请先导出原始恢复包，或导入有效备份解除锁定后再导出');
    return;
  }
  var domainApi=(typeof window!=='undefined'&&window.PHYS_DOMAIN)||null;
  if(!domainApi||typeof domainApi.buildUnifiedBackupEnvelope!=='function'){
    toast('备份信封模块尚未加载完成，请稍候再试');
    return;
  }
  if(!window.confirm('口令加密导出使用 age 标准格式（口令模式）。\n\n请注意：口令一旦丢失，备份将永久无法恢复，任何人都无法帮你解密。导出的 .age 文件也可以用标准 age 命令行工具独立解密，不依赖本应用。\n\n继续吗？'))return;
  var passphrase=window.prompt('请设置备份口令（至少 8 个字符，请牢记，丢失无法恢复）：');
  if(!passphrase)return;
  if(passphrase.length<8){passphrase=null;toast('口令至少需要 8 个字符，已取消加密导出');return;}
  var confirmation=window.prompt('请再次输入相同口令以确认：');
  if(confirmation!==passphrase){passphrase=null;toast('两次输入的口令不一致，已取消加密导出');return;}
  var rows=buildExperimentArchiveBackup();
  var envelope;
  try{
    envelope=domainApi.buildUnifiedBackupEnvelope(rows,new Date().toISOString());
  }catch(error){
    passphrase=null;
    if(typeof recordErrorEvent==='function')recordErrorEvent('export_failed',error,{stage:'encrypted-export-envelope'});
    toast('加密导出失败：'+(error&&error.message?error.message:'未知错误'));
    return;
  }
  loadPhyschemAgeEncryption().then(function(age){
    var encrypter=new age.Encrypter();
    encrypter.setPassphrase(passphrase);
    passphrase=null;
    return encrypter.encrypt(JSON.stringify(envelope));
  }).then(function(ciphertext){
    var blob=new Blob([ciphertext],{type:'application/octet-stream'});
    var url=URL.createObjectURL(blob);
    var link=document.createElement('a');
    link.href=url;
    link.download='physchem-archive-backup-'+new Date().toISOString().slice(0,10)+'.age';
    document.body.appendChild(link);
    link.click();
    link.remove();
    deferArchiveObjectUrlRelease(url);
    toast('已导出 '+rows.length+' 份实验档案的口令加密备份（.age）。请牢记口令；口令丢失将无法恢复数据。');
  }).catch(function(error){
    passphrase=null;
    if(typeof recordErrorEvent==='function')recordErrorEvent('export_failed',error,{stage:'encrypted-export'});
    toast('加密导出失败：'+(error&&error.message?error.message:'未知错误'));
  });
}
// Decrypt-then-restore continuation for .age imports. Runs only
// after the synchronous import path has recognized age ciphertext;
// a wrong passphrase rejects here, before anything is parsed,
// inspected or written.
async function importEncryptedArchiveBytes(input,file,fileBytes){
  try{
    var passphrase=window.prompt('该文件是口令加密备份（.age），请输入导出时设置的口令：');
    if(!passphrase){toast('已取消导入；原有存档保持不变');return;}
    var text;
    try{
      var age=await loadPhyschemAgeEncryption();
      var decrypter=new age.Decrypter();
      decrypter.addPassphrase(passphrase);
      passphrase=null;
      text=await decrypter.decrypt(fileBytes,'text');
    }catch(decryptError){
      passphrase=null;
      if(typeof recordErrorEvent==='function')recordErrorEvent('import_rejected',null,{stage:'import-decrypt',errorName:'DecryptionError',fileSizeBytes:file.size});
      toast('导入失败：口令错误或加密备份已损坏；原有存档保持不变');
      return;
    }
    var parsed=JSON.parse(text);
    var domainApi=(typeof window!=='undefined'&&window.PHYS_DOMAIN)||null;
    if(domainApi&&typeof domainApi.isUnifiedBackupEnvelope==='function'&&domainApi.isUnifiedBackupEnvelope(parsed)){
      parsed=domainApi.parseUnifiedBackupEnvelope(parsed);
    }
    if(!restoreExperimentArchive(parsed))throw new Error('档案结构无效或浏览器存储仍不可写');
    syncArchiveRecoveryUI();
    updateSI();
    renderD();
    toast('实验档案已验证并恢复 ✓');
  }catch(error){
    if(typeof recordErrorEvent==='function')recordErrorEvent('import_rejected',{name:error&&error.name?String(error.name):'Error',message:'档案恢复失败；原有存档保持不变'},{stage:error&&error.name==='SyntaxError'?'import-parse':'import-restore',fileSizeBytes:file.size});
    toast('档案恢复失败：'+error.message+'；原有存档保持不变');
  }finally{input.value='';}
}
function syncArchiveRecoveryUI(){
  var status=E('archiveRecoveryStatus');
  if(status){
    status.hidden=!storageRecoveryRequired;
    status.textContent=storageRecoveryRequired
      ? '存档缓存异常或不可读取：自动写入已锁定。可先导出原始恢复包，再导入有效备份。'
      : '';
  }
  var exportButton=E('archiveExport');
  if(exportButton)exportButton.textContent=storageRecoveryRequired?'导出原始恢复包':'导出档案备份';
}
function importExperimentArchiveFile(input){
  var file=input&&input.files&&input.files[0];
  if(!file)return;
  if(file.size>1024*1024){
    if(typeof recordErrorEvent==='function')recordErrorEvent('import_rejected',null,{stage:'import-size',errorName:'FileTooLarge',fileSizeBytes:file.size});
    toast('档案备份超过 1 MB，已拒绝导入');
    input.value='';
    return;
  }
  var reader=new FileReader();
  reader.onload=function(event){
    var result=(event&&event.target&&event.target.result)||reader.result;
    var fileBytes=new Uint8Array(result);
    // age ciphertext routes to the async decrypt continuation
    // before any JSON parsing is attempted; everything else keeps
    // the established synchronous parse-and-restore path below.
    var domainApi=(typeof window!=='undefined'&&window.PHYS_DOMAIN)||null;
    var isAgeFile=domainApi&&typeof domainApi.looksLikeAgeCiphertext==='function'
      ? domainApi.looksLikeAgeCiphertext(fileBytes)
      : (function(){
          var head=String.fromCharCode.apply(null,[].slice.call(fileBytes.subarray(0,36)));
          return head.indexOf('age-encryption.org/v1')===0||head.indexOf('-----BEGIN AGE ENCRYPTED FILE-----')===0;
        })();
    if(isAgeFile){
      importEncryptedArchiveBytes(input,file,fileBytes);
      return;
    }
    try{
      var parsed=JSON.parse(new TextDecoder().decode(fileBytes));
      // Unified backup envelope (wave 6): the domain pre-checks the
      // manifest (version gate + dataset counts) and hands back the
      // bare record array, which then faces the exact same restore
      // pipeline as a plaintext backup. Bare arrays and the raw
      // recovery packet are not envelopes and pass through as-is.
      if(domainApi&&typeof domainApi.isUnifiedBackupEnvelope==='function'&&domainApi.isUnifiedBackupEnvelope(parsed)){
        parsed=domainApi.parseUnifiedBackupEnvelope(parsed);
      }
      if(!restoreExperimentArchive(parsed))throw new Error('档案结构无效或浏览器存储仍不可写');
      syncArchiveRecoveryUI();
      updateSI();
      renderD();
      toast('实验档案已验证并恢复 ✓');
    }catch(error){
      // Privacy: same JSON.parse snippet concern as the load path —
      // record the error class name with a static message only.
      if(typeof recordErrorEvent==='function')recordErrorEvent('import_rejected',{name:error&&error.name?String(error.name):'Error',message:'档案恢复失败；原有存档保持不变'},{stage:error&&error.name==='SyntaxError'?'import-parse':'import-restore',fileSizeBytes:file.size});
      toast('档案恢复失败：'+error.message+'；原有存档保持不变');
    }finally{input.value='';}
  };
  reader.onerror=function(){
    if(typeof recordErrorEvent==='function')recordErrorEvent('import_rejected',null,{stage:'import-read',errorName:'FileReadError',fileSizeBytes:file.size});
    toast('无法读取档案文件；原有存档保持不变');
    input.value='';
  };
  reader.readAsArrayBuffer(file);
}
var typer=null;
var started=false;
var last=0,lastRO=0;
var animationFrameId=0;
var motionPreference=window.matchMedia?window.matchMedia('(prefers-reduced-motion: reduce)'):null;
var reducedMotion=!!(motionPreference&&motionPreference.matches);
var fCat='全部',sQ='';

function resize(){
  if(!sw||!cv||!ctx)return false;
  var r=sw.getBoundingClientRect();
  if(r.width<20||r.height<20)return false;
  var dpr=Math.min(window.devicePixelRatio||1,2);
  W=Math.floor(r.width);H=Math.floor(r.height);
  cv.width=Math.floor(W*dpr);cv.height=Math.floor(H*dpr);
  cv.style.width=W+'px';cv.style.height=H+'px';
  ctx.setTransform(dpr,0,0,dpr,0,0);
  // Assigning canvas.width/height clears its bitmap. Repaint immediately after every container resize,
  // including animated mode, so a throttled or paused animation frame cannot leave a blank instrument.
  if(started)renderCurrentFrame();
  if(curveChart){var curveHost=curveOverlayEl();if(curveHost&&curveHost.style.display!=='none')curveChart.resize();}
  return true;
}

function renderList(){
  var box=E('lst');if(!box)return;box.innerHTML='';
  var total=E('catalogueTotal');if(total)total.textContent=String(EXP.length);
  var totalInline=E('catalogueTotalInline');if(totalInline)totalInline.textContent=String(EXP.length);
  box.setAttribute('role','list');
  box.setAttribute('aria-label','完整物理化学实验目录');
  var list=[];
  for(var i=0;i<EXP.length;i++){
    var e=EXP[i];var ok=true;
    if(fCat!=='全部'&&e.cat!==fCat)ok=false;
    if(ok&&sQ){var s=(e.name+e.brief+e.tags.join('')+e.formulas.join('')).toLowerCase();if(s.indexOf(sQ.toLowerCase())===-1)ok=false;}
    if(ok)list.push(e);
  }
  E('cnt').textContent=String(list.length);
  if(!list.length){
    box.innerHTML='<div class="pc-empty" style="color:#9fb0bf;font-size:13px;padding:18px 14px;text-align:center;line-height:1.7">未找到匹配的实验<br><span style="color:#5a6d87;font-size:12px">换个关键词，或清除检索与分类筛选后从全部 '+EXP.length+' 个实验里选。</span><br><button type="button" id="pcClearSearch" style="margin-top:10px;padding:8px 14px;border:1px solid rgba(57,213,232,.55);border-radius:8px;background:#16202e;color:#bfe9f2;font:inherit;font-size:13px;font-weight:700;cursor:pointer">清除检索与筛选</button></div>';
    var clearBtn=E('pcClearSearch');
    if(clearBtn)clearBtn.onclick=function(){
      sQ='';fCat='全部';
      var searchInput=E('search');if(searchInput)searchInput.value='';
      var filterBtns=document.querySelectorAll('.fl button');
      for(var fi=0;fi<filterBtns.length;fi++)filterBtns[fi].className=filterBtns[fi].getAttribute('data-c')==='全部'?'on':'';
      renderList();
      if(searchInput)searchInput.focus();
    };
    return;
  }
  for(var j=0;j<list.length;j++){
    var ex=list[j];var item=document.createElement('div');
    item.setAttribute('role','listitem');
    var d=document.createElement('button');
    d.type='button';
    d.className='it'+(cur&&cur.id===ex.id?' on':'');
    d.setAttribute('aria-pressed',cur&&cur.id===ex.id?'true':'false');
    d.setAttribute('aria-label',ex.name+'，'+ex.cat+'实验');
    d.innerHTML='<div class="t"><span class="tg '+(ex.cat==='物理'?'p':'c')+'">'+esc(ex.cat)+'</span>'+esc(ex.name)+'</div><div class="d">'+esc(ex.brief)+'</div>';
    (function(id,node){node.onclick=function(){selectExp(id);};})(ex.id,d);
    item.appendChild(d);
    box.appendChild(item);
  }
}

function syncSimulationStatus(){
  var status=E('simulationStatus');
  var panel=E('sw');
  var button=E('bp');
  if(status)status.textContent=reducedMotion?'静态预览（已启用减少动态效果）':paused?'已暂停':'运行中';
  if(panel)panel.classList.toggle('is-paused',!!paused||reducedMotion);
  if(button){
    button.disabled=!!reducedMotion;
    button.textContent=reducedMotion?'静态预览':paused?'▶ 继续':'⏸ 暂停';
    button.title=reducedMotion?'已尊重系统减少动态效果设置':'暂停或继续当前实验动画';
  }
}
function setExperimentSidebarOpen(open){
  var isOpen=!!open;
  var sidebar=E('experimentSidebar');
  var backdrop=E('sidebarBackdrop');
  var button=E('mobileMenu');
  if(sidebar)sidebar.classList.toggle('open',isOpen);
  if(backdrop)backdrop.classList.toggle('show',isOpen);
  if(button)button.setAttribute('aria-expanded',isOpen?'true':'false');

  // The instrument-rail shell has its own rack visibility state. Keep it in
  // lockstep with the legacy mobile drawer control; otherwise aria-expanded
  // can report "open" while pc-rack-collapsed still translates the drawer
  // completely below the viewport.
  var body=document.body;
  var narrow=typeof window.matchMedia==='function'&&window.matchMedia('(max-width: 760px)').matches;
  if(body&&body.classList.contains('pc-bench')&&narrow){
    body.classList.toggle('pc-rack-collapsed',!isOpen);
    var rackButton=E('pcRail-rack');
    if(rackButton)rackButton.setAttribute('aria-pressed',isOpen?'true':'false');
  }
}
/* 实验室总览 / 单实验视图的作用域开关（2026-12-11 修正）。
 * 根因：四通道面板与黑体曲面是 <main> 滚动列里的静态区块，与全部 108 个
 * 实验共用同一视图；selectExp 只换实验内容，从不隐藏它们，所以每个实验
 * 视图都显示它们；且此前根本不存在“总览”视图（启动即默认进 p1）。
 * 规则：总览（overviewMode 为真、无当前实验）显示两者；单实验视图一律
 * 隐藏四通道面板；黑体曲面例外——它是 o4 自身的数据，在 o4 自己的实验
 * 视图里也显示。总览里同时隐藏实验专属区块（动态图示、参数/公式面板、
 * 观察记录），否则总览仍会残留上一个实验的 stale 内容。
 * 用 style.display 切换视图；.bt2 的网格声明不得使用 !important，
 * 否则内联 display:none 会失效，导致总览残留实验参数/公式控制区。 */
function syncHomeSections(){
  var mc=E('multichannel');if(mc)mc.style.display=overviewMode?'':'none';
  var bb=E('blackbody3d');if(bb)bb.style.display=(overviewMode||(cur&&cur.id==='o4'))?'':'none';
  var sim=E('sw');if(sim)sim.style.display=overviewMode?'none':'';
  var panels=E('experimentPanels');if(panels)panels.style.display=overviewMode?'none':'';
  var notebook=E('labNotebook');if(notebook)notebook.style.display=overviewMode?'none':'';
  if(overviewMode||(cur&&cur.id==='o4')){
    // 从 display:none 恢复后，ECharts 需一次尺寸重算、黑体曲面需重绘；
    // 隐藏期间的窗口 resize 已被面板模块跳过，这里只补恢复后的这一次。
    setTimeout(function(){try{if(typeof Event==='function')window.dispatchEvent(new Event('resize'));}catch(e){}},30);
  }
}
function showOverview(){
  setExperimentSidebarOpen(false);
  overviewMode=true;cur=null;P={};ST={};
  window.__physchemDrawError=null;window.__physchemStepError=null;
  challengeSession=null;pvSession=null;
  var noteField=E('experimentNote');if(noteField)noteField.value='';
  updateExperimentNoteCount();
  var banner=E('demoBanner');if(banner)banner.hidden=true;
  paused=false;
  E('et').textContent='实验室总览';E('eb2').textContent='四通道曲线对照与黑体辐射曲面 · 从左侧目录选一个实验进入单实验视图';
  hideCurveChart();
  renderList();syncSimulationStatus();syncHomeSections();
}
window.__physchemShowOverview=showOverview;
window.__physchemSyncHomeSections=syncHomeSections;
function selectExp(id){
  var f=null;
  for(var i=0;i<EXP.length;i++)if(EXP[i].id===id){f=EXP[i];break;}
  if(!f){SE('未找到实验: '+id);return;}
  setExperimentSidebarOpen(false);
  overviewMode=false;
  cur=f;window.__physchemDrawError=null;window.__physchemStepError=null;P={};
  challengeSession=null;
  pvSession=null;
  var noteField=E('experimentNote');if(noteField)noteField.value='';
  updateExperimentNoteCount();
  for(var j=0;j<cur.params.length;j++)P[cur.params[j].key]=cur.params[j].value;
  ST=cur.init?cur.init(P):{};
  paused=false;
  E('et').textContent=cur.name;E('eb2').textContent=cur.brief;
  updateDemoBanner();
  buildParams();buildPanel();renderList();refreshTutor(true);syncSimulationStatus();syncHomeSections();
  if(reducedMotion&&started)renderCurrentFrame();
  setTimeout(resize,30);setTimeout(resize,200);
}

/* 小学演示专区：当前实验若有降阶演示版，显示横幅链到专区对应条目。 */
function updateDemoBanner(){
  var banner=E('demoBanner');if(!banner||!cur)return;
  var has=false;
  if(window.PRIMARY_DEMOS){for(var i=0;i<window.PRIMARY_DEMOS.length;i++)if(window.PRIMARY_DEMOS[i].id===cur.id){has=true;break;}}
  banner.hidden=!has;
  if(has){var link=E('demoBannerLink');if(link)link.href='./primary-zone.html#demo-'+cur.id;}
}

/* 支持从演示专区深链打开原实验：index.html#exp=<id>，无深链时进实验室总览。 */
function initialExperimentId(){
  var m=/[#&]exp=([A-Za-z0-9]+)/.exec(location.hash||'');
  if(m){for(var i=0;i<EXP.length;i++)if(EXP[i].id===m[1])return m[1];}
  return null;
}

function buildParams(){
  var box=E('pb');if(!box)return;box.innerHTML='';
  var unitReviewApi=window.PHYS_DOMAIN;
  var unresolved=unitReviewApi&&typeof unitReviewApi.listParameterUnitReview==='function'
    ?unitReviewApi.listParameterUnitReview(cur.id):[];
  if(unresolved.length){
    box.innerHTML='<div class="parameter-unit-review-note" role="note"><strong>参数单位待核验</strong><span>'
      +esc(unresolved.map(function(item){return item.label;}).join('、'))
      +'：目录未提供单位，不按无量纲或其他单位推断。</span></div>';
  }
  for(var i=0;i<cur.params.length;i++){
    var pr=cur.params[i];var w=document.createElement('div');w.className='pm';
    var review=unitReviewApi&&typeof unitReviewApi.getParameterUnitReview==='function'
      ?unitReviewApi.getParameterUnitReview(cur.id,pr.key):null;
    var displayUnit=pr.unit||(review?'单位待核验':'');
    var inputId='physchem-param-'+pr.key;
    var ariaLabel=pr.label+(review?'，单位未提供，待核验':(pr.unit?'，单位 '+pr.unit:''));
    var badge=review?'<small class="param-unit-review-badge" title="'+esc(review.reason)+'">单位待核验</small>':'';
    var vt=pr.fmt?pr.fmt(P[pr.key]):(P[pr.key]+(displayUnit?' '+displayUnit:''));
    w.innerHTML='<div class="r"><label class="param-label" for="'+esc(inputId)+'"><span>'+esc(pr.label)+'</span>'+badge+'</label><span class="v" id="v_'+esc(pr.key)+'">'+esc(vt)+'</span></div><input id="'+esc(inputId)+'" type="range" min="'+pr.min+'" max="'+pr.max+'" step="'+pr.step+'" value="'+P[pr.key]+'" aria-label="'+esc(ariaLabel)+'">';
    box.appendChild(w);
    var inp=w.querySelector('input');
    (function(p2,el2,unitText){el2.oninput=function(ev){P[p2.key]=parseFloat(ev.target.value);
      var vv=E('v_'+p2.key);if(vv)vv.textContent=p2.fmt?p2.fmt(P[p2.key]):(P[p2.key]+(unitText?' '+unitText:''));
      onPC();};})(pr,inp,displayUnit);
  }
}

var pTimer=null;
function onPC(){
  if(cur.resetOnChange)ST=cur.init?cur.init(P):{};
  updateRO();
  if(reducedMotion&&started)renderCurrentFrame();
  clearTimeout(pTimer);pTimer=setTimeout(function(){refreshTutor(false);},260);
}

function buildPanel(){
  var fb=E('fb');if(!fb)return;var h='';
  var fs=cur.formulas||[];
  for(var i=0;i<fs.length;i++)h+='<div class="fi">'+fs[i]+'</div>';
  var ro=cur.readout?cur.readout(P,ST):[];
  if(ro.length){h+='<div class="ro">';
    for(var j=0;j<ro.length;j++)h+='<div class="r"><div class="k">'+ro[j].k+'</div><div class="v" id="ro_'+j+'">'+ro[j].v+'</div></div>';
    h+='</div>';}
  if(cur.video){h+='<div class="mvwrap"><div class="fi">\U0001F3AC 讲解动画(按默认参数渲染)</div><video controls preload="metadata" src="'+cur.video+'" onerror="this.parentNode.remove()" style="width:100%;border-radius:10px;background:#000;margin-top:6px"></video></div>';}
  if(cur.challenge&&window.PHYS_BLACKBODY_CHALLENGE){
    challengeSession=window.PHYS_BLACKBODY_CHALLENGE.createSession();
    var tol=window.PHYS_BLACKBODY_CHALLENGE.toleranceNm(challengeSession.targetNm);
    h+='<div class="ch" id="challengeBox">'
      +'<div class="fi">\U0001F3AF 测量挑战：拖动温度滑杆，把峰值波长 λ_max 调到 <b id="chTarget">'+F(challengeSession.targetNm,0)+'</b> nm（容差 ±<span id="chTol">'+F(tol,0)+'</span> nm）</div>'
      +'<div class="ro">'
      +'<div class="r"><div class="k">当前峰值 λ_max</div><div class="v" id="chPeak">—</div></div>'
      +'<div class="r"><div class="k">与目标差</div><div class="v" id="chErr">—</div></div>'
      +'<div class="r"><div class="k">调节提示</div><div class="v" id="chHint">拖动温度滑杆</div></div>'
      +'<div class="r"><div class="k">战绩（本会话）</div><div class="v" id="chScore">命中 0 / 0 轮</div></div>'
      +'</div>'
      +'<div class="ch-status" id="chStatus" aria-live="polite"></div>'
      +'<button type="button" class="ch-btn" id="chNext">换一个目标</button>'
      +'<div class="ch-note">峰值波长按本实验既有维恩位移实现计算（λ_max·T = 2.897771955×10⁻³ m·K），与上方普朗克谱曲线同一模型；挑战结果只记在当前页面会话内，不写入实验存档。</div>'
      +'</div>';
  }
  if(cur.predict&&window.PHYS_PHOTOELECTRIC_CHALLENGE){
    pvSession=window.PHYS_PHOTOELECTRIC_CHALLENGE.createSession();
    h+='<div class="ch" id="pvBox">'
      +'<div class="fi">\U0001F52E 预测—验证：先按当前 λ 与 W 写下预测，锁定后一键按模型验证，对照上方曲线与读数看你猜得准不准</div>'
      +'<div class="ro">'
      +'<div class="r"><div class="k">当前波长 λ</div><div class="v" id="pvLam">—</div></div>'
      +'<div class="r"><div class="k">当前逸出功 W</div><div class="v" id="pvW">—</div></div>'
      +'<div class="r"><div class="k">红限波长 λ₀（模型计算）</div><div class="v" id="pvThreshold">—</div></div>'
      +'<div class="r"><div class="k">战绩（本会话）</div><div class="v" id="pvScore">预测 0 轮</div></div>'
      +'</div>'
      +'<div class="pv-row">'
      +'<label class="pv-opt"><input type="radio" name="pvEmit" id="pvEmitYes" value="yes"> 能打出光电子</label>'
      +'<label class="pv-opt"><input type="radio" name="pvEmit" id="pvEmitNo" value="no"> 不能打出光电子</label>'
      +'</div>'
      +'<div class="pv-row"><label for="pvVolt">预测遏止电压 U₀（预测「能」时填，单位 V）</label> '
      +'<input type="number" id="pvVolt" min="0" step="0.05" inputmode="decimal" placeholder="如 0.80"></div>'
      +'<div class="pv-row">'
      +'<button type="button" class="ch-btn" id="pvLock">锁定预测</button> '
      +'<button type="button" class="ch-btn" id="pvVerify" disabled>一键验证</button> '
      +'<button type="button" class="ch-btn" id="pvNext">下一题</button>'
      +'</div>'
      +'<div class="ch-status" id="pvStatus" aria-live="polite"></div>'
      +'<div class="pv-result" id="pvResult"></div>'
      +'<div class="ch-note">按本实验既有光电方程计算：E=hc/λ（hc=1240 eV·nm）、Ek=max(0, E−W)、红限 λ₀=hc/W、遏止电压 U₀=Ek/e；曲线上的红限标记位置即由 λ₀=hc/W 实时算出（不再写死）。预测基于锁定时的 λ 与 W，锁定后再拖滑杆不影响本题。预测与战绩只记在当前页面会话内，不写入实验存档。</div>'
      +'</div>';
  }
  fb.innerHTML=h;
  var chNext=E('chNext');
  if(chNext)chNext.onclick=function(){
    if(!challengeSession||!window.PHYS_BLACKBODY_CHALLENGE)return;
    window.PHYS_BLACKBODY_CHALLENGE.advanceSession(challengeSession);
    var target=E('chTarget');if(target)target.textContent=F(challengeSession.targetNm,0);
    var status=E('chStatus');if(status)status.textContent='';
    updateChallenge();
  };
  var pvLock=E('pvLock');
  if(pvLock)pvLock.onclick=function(){
    var api=window.PHYS_PHOTOELECTRIC_CHALLENGE;
    if(!pvSession||!api||!cur.predict)return;
    var yesEl=E('pvEmitYes'),noEl=E('pvEmitNo'),status=E('pvStatus');
    if(!yesEl||!noEl||(!yesEl.checked&&!noEl.checked)){
      if(status)status.textContent='先选一下：能还是不能打出光电子？';
      return;
    }
    var emit=yesEl.checked;
    var voltEl=E('pvVolt');
    var stoppingV=emit?(voltEl?Number(voltEl.value):NaN):null;
    if(!api.lockPrediction(pvSession,{emit:emit,stoppingV:stoppingV},P[cur.predict.lamKey],P[cur.predict.wKey])){
      if(status)status.textContent='预测「能」时请填一个不小于 0 的遏止电压（V）。';
      return;
    }
    var result=E('pvResult');if(result)result.textContent='';
    updatePV();
  };
  var pvVerify=E('pvVerify');
  if(pvVerify)pvVerify.onclick=function(){
    var api=window.PHYS_PHOTOELECTRIC_CHALLENGE;
    if(!pvSession||!api)return;
    var res=api.verifyPrediction(pvSession);
    if(!res)return;
    var result=E('pvResult');
    if(result){
      var lines=[];
      lines.push('验证参数：λ='+F(res.lambdaNm,0)+' nm，W='+F(res.workFunctionEv,2)+' eV（锁定预测时的取值）');
      lines.push('实际：光子能量 E='+F(res.photonEnergyEv,2)+' eV，红限 λ₀='+F(res.thresholdNm,0)+' nm → '+(res.actualEmit?('能打出光电子，最大动能 Ek='+F(res.actualKineticEv,2)+' eV，遏止电压 U₀='+F(res.actualStoppingV,2)+' V'):'不能打出光电子（E ≤ W）'));
      lines.push('发射判定：你预测「'+(res.predictedEmit?'能':'不能')+'」——'+(res.emissionHit?'✔ 猜对了':'✘ 猜错了'));
      if(res.voltageHit===null)lines.push('电压判定：实际未发射，本题无遏止电压可比，不计入电压战绩');
      else if(res.predictedEmit)lines.push('电压判定：你预测 U₀='+F(res.predictedStoppingV,2)+' V，实际 '+F(res.actualStoppingV,2)+' V（容差 ±'+F(res.toleranceV,2)+' V）——'+(res.voltageHit?'✔ 在容差内':'✘ 超出容差'));
      else lines.push('电压判定：实际能发射但你预测「不能」，电压无从作答——✘ 记错');
      result.textContent=lines.join('\n');
    }
    var status=E('pvStatus');
    if(status)status.textContent=res.emissionHit?'🎉 发射判定猜对了！调一调 λ 或 W，点「下一题」再来一轮。':'发射判定没猜对——看看上方红限标记与读数，点「下一题」再试。';
    updatePV();
  };
  var pvNext=E('pvNext');
  if(pvNext)pvNext.onclick=function(){
    var api=window.PHYS_PHOTOELECTRIC_CHALLENGE;
    if(!pvSession||!api)return;
    api.resetRound(pvSession);
    var yesEl=E('pvEmitYes'),noEl=E('pvEmitNo'),voltEl=E('pvVolt');
    if(yesEl)yesEl.checked=false;
    if(noEl)noEl.checked=false;
    if(voltEl)voltEl.value='';
    var result=E('pvResult');if(result)result.textContent='';
    var status=E('pvStatus');if(status)status.textContent='';
    updatePV();
  };
  updateChallenge();
  updatePV();
}

/* 预测—验证面板：随滑杆输入经 updateRO 刷新当前情境读数与战绩。 */
function updatePV(){
  var api=window.PHYS_PHOTOELECTRIC_CHALLENGE;
  if(!cur||!cur.predict||!api||!pvSession)return;
  var lamEl=E('pvLam');if(!lamEl)return;
  var lam=P[cur.predict.lamKey],w=P[cur.predict.wKey];
  lamEl.textContent=F(lam,0)+' nm';
  var wEl=E('pvW');if(wEl)wEl.textContent=F(w,2)+' eV';
  var thEl=E('pvThreshold');
  if(thEl){var th=api.thresholdWavelengthNm(w);thEl.textContent=th===null?'—':(F(th,0)+' nm');}
  var scoreEl=E('pvScore');
  if(scoreEl)scoreEl.textContent='预测 '+pvSession.rounds+' 轮 · 发射对 '+pvSession.emissionCorrect+' · 电压对 '+pvSession.voltageCorrect+'/'+pvSession.voltageRounds;
  var verifyBtn=E('pvVerify');
  if(verifyBtn)verifyBtn.disabled=!pvSession.pending;
  var status=E('pvStatus');
  if(status&&pvSession.pending){
    var p=pvSession.pending;
    status.textContent='已锁定：在 λ='+F(p.lambdaNm,0)+' nm、W='+F(p.workFunctionEv,2)+' eV 下预测「'+(p.emit?('能，U₀≈'+F(p.stoppingV,2)+' V'):'不能')+'」，点「一键验证」。';
  }
}

/* 挑战面板实时读数：随滑杆输入与动画节拍经 updateRO 调用。 */
function updateChallenge(){
  var api=window.PHYS_BLACKBODY_CHALLENGE;
  if(!cur||!cur.challenge||!api||!challengeSession)return;
  var peakEl=E('chPeak');if(!peakEl)return;
  var res=api.evaluateSession(challengeSession,P[cur.challenge.paramKey]);
  peakEl.textContent=res.peakNm===null?'—':F(res.peakNm,0)+' nm';
  var errEl=E('chErr');
  if(errEl)errEl.textContent=res.errorNm===null?'—':((res.errorNm>0?'+':'')+F(res.errorNm,0)+' nm');
  var hintEl=E('chHint');
  if(hintEl)hintEl.textContent=res.hit?'🎉 命中目标！':(res.hint==='hotter'?'峰值偏长 → 升高温度':(res.hint==='colder'?'峰值偏短 → 降低温度':'拖动温度滑杆'));
  var tolEl=E('chTol');
  if(tolEl&&res.toleranceNm!==null)tolEl.textContent=F(res.toleranceNm,0);
  var scoreEl=E('chScore');
  if(scoreEl)scoreEl.textContent='命中 '+challengeSession.hits+' / '+challengeSession.rounds+' 轮';
  var statusEl=E('chStatus');
  if(statusEl)statusEl.textContent=res.hit?'🎉 命中！峰值波长已进入目标容差带，点「换一个目标」继续下一轮。':'';
}
function updateRO(){
  if(!cur||!cur.readout)return;
  var ro=cur.readout(P,ST);
  for(var i=0;i<ro.length;i++){var el=E('ro_'+i);if(el)el.textContent=ro[i].v;}
  updateChallenge();
  updatePV();
}

function typeTxt(el2,txt){
  clearInterval(typer);el2.textContent='';var i=0;var st=Math.max(2,Math.ceil(txt.length/240));
  typer=setInterval(function(){i+=st;if(i>=txt.length){el2.textContent=txt;clearInterval(typer);}else el2.textContent=txt.slice(0,i);},14);
}
function refreshTutor(imm){
  if(!cur)return;var el2=E('tb2');if(!el2)return;
  var txt;try{txt=cur.tutor?cur.tutor(P,ST):'暂无解析。';}catch(e){txt='解析生成中……';}
  if(imm){clearInterval(typer);el2.textContent=txt;}else typeTxt(el2,txt);
}

function drawCurrentFrame(ts,dt,advance){
  if(!cur||!ctx)return;
  if(advance&&!paused&&!reducedMotion&&cur.step){
    try{cur.step(P,dt,ST);}catch(e){window.__physchemStepError={experimentId:cur.id,message:String(e&&e.message||e)};}
  }
  if(cur.curve&&window.echarts&&renderCurveChart()){
    if(!advance||ts-lastRO>110){lastRO=ts;updateRO();}
    return;
  }
  hideCurveChart();
  ctx.clearRect(0,0,W,H);
  try{cur.draw(ctx,W,H,P,ST);window.__physchemDrawError=null;}
  catch(e){window.__physchemDrawError={experimentId:cur.id,message:String(e&&e.message||e)};}
  ctx.save();ctx.font='11px Menlo,Consolas,monospace';ctx.fillStyle='rgba(125,143,171,.55)';ctx.textAlign='right';ctx.textBaseline='bottom';
  ctx.fillText('PhysChem Lab · 戴煜',W-16,H-12);ctx.restore();
  if(!advance||ts-lastRO>110){lastRO=ts;updateRO();}
}
function renderCurrentFrame(){
  if(!cur||!ctx)return;
  drawCurrentFrame(0,0,false);
}
function scheduleAnimationFrame(){
  if(started&&!reducedMotion&&!animationFrameId)animationFrameId=requestAnimationFrame(loop);
}
function loop(ts){
  animationFrameId=0;
  if(!started||reducedMotion)return;
  if(!last)last=ts;var dt=(ts-last)/1000;last=ts;dt=C(dt,0,0.05);
  drawCurrentFrame(ts,dt,true);
  scheduleAnimationFrame();
}
function handleMotionPreferenceChange(event){
  reducedMotion=!!event.matches;
  if(reducedMotion){
    if(animationFrameId)cancelAnimationFrame(animationFrameId);
    animationFrameId=0;
    renderCurrentFrame();
  }else{
    last=0;
    scheduleAnimationFrame();
  }
  syncSimulationStatus();
}

function boot(){
  cv=E('cv');sw=E('sw');
  if(cv&&!ctx){try{ctx=cv.getContext('2d');}catch(e){ctx=null;}}
  if(!cv||!sw||!ctx){requestAnimationFrame(boot);return;}
  // bindUI runs before boot, when sw has not yet been resolved. Install the
  // observer here, after the real workspace node exists, so container-only
  // layout changes (sidebar, viewport, responsive breakpoints) resize canvas
  // backing storage even when no window resize event is emitted.
  if(typeof ResizeObserver==='function'&&!resizeObserver){
    resizeObserver=new ResizeObserver(function(){
      if(started)resize();
    });
    resizeObserver.observe(sw);
  }
  if(!resize()){requestAnimationFrame(boot);return;}
  try{renderList();updateSI();renderD();var initialId=initialExperimentId();if(initialId)selectExp(initialId);else showOverview();}catch(e){SE('初始化失败: '+e.message);console.error(e);return;}
  setTimeout(resize,50);setTimeout(resize,250);setTimeout(resize,600);setTimeout(resize,1200);
  started=true;syncSimulationStatus();
  if(reducedMotion)renderCurrentFrame();else scheduleAnimationFrame();
}

function bindUI(){
  if(motionPreference){
    if(typeof motionPreference.addEventListener==='function')motionPreference.addEventListener('change',handleMotionPreferenceChange);
    else if(typeof motionPreference.addListener==='function')motionPreference.addListener(handleMotionPreferenceChange);
  }
  var noteField=E('experimentNote');
  if(noteField)noteField.addEventListener('input',updateExperimentNoteCount);
  updateExperimentNoteCount();
  var mobileMenu=E('mobileMenu');
  if(mobileMenu)mobileMenu.onclick=function(){
    var sidebar=E('experimentSidebar');
    setExperimentSidebarOpen(!(sidebar&&sidebar.classList.contains('open')));
  };
  var homeButton=E('homeButton');
  if(homeButton)homeButton.onclick=function(){showOverview();};
  var sidebarBackdrop=E('sidebarBackdrop');
  if(sidebarBackdrop)sidebarBackdrop.onclick=function(){setExperimentSidebarOpen(false);};
  var archiveComparePanel=E('archiveComparisonPanel');
  if(archiveComparePanel&&archiveComparePanel.dataset.compareActionsBound!=='true'){
    archiveComparePanel.dataset.compareActionsBound='true';
    archiveComparePanel.addEventListener('click',function(event){
      var action=event.target.closest('[data-archive-compare-action]');
      if(!action)return;
      var command=action.getAttribute('data-archive-compare-action');
      if(command==='clear'){
        archiveCompareSelection=[];
        archiveCompareVisible=false;
        renderD();
      }else if(command==='run'){
        if(archiveCompareSelection.length!==2)return;
        archiveCompareVisible=true;
        renderArchiveComparison();
      }
    });
  }
  var archiveExport=E('archiveExport');
  if(archiveExport)archiveExport.onclick=exportExperimentArchive;
  var archiveExportAge=E('archiveExportAge');
  if(archiveExportAge)archiveExportAge.onclick=exportEncryptedArchive;
  var errorLogExport=E('archiveErrorLogExport');
  if(errorLogExport)errorLogExport.onclick=exportErrorLog;
  var archiveImport=E('archiveImport');
  if(archiveImport)archiveImport.onchange=function(){importExperimentArchiveFile(this);};
  syncArchiveRecoveryUI();
  var bp=E('bp');if(bp)bp.onclick=function(){paused=!paused;this.textContent=paused?'▶ 继续':'⏸ 暂停';this.className=paused?'bt on':'bt';syncSimulationStatus();};
  var br=E('br2');if(br)br.onclick=function(){ST=cur&&cur.init?cur.init(P):{};paused=false;
    syncSimulationStatus();if(reducedMotion)renderCurrentFrame();refreshTutor(true);toast('实验已重置 ↺');};
  var bs=E('bs');if(bs)bs.onclick=function(){if(!cur)return;
    if(storageRecoveryRequired){toast('存档恢复保护已启用：为避免覆盖旧数据，本次保存已暂停');return;}
    if(saves.length>=30){
      toast('实验档案已达到 30 份上限。请先导出备份，或在档案列表明确删除旧记录；系统不会自动覆盖。');
      setExperimentSidebarOpen(false);
      var archiveDrawer=E('dr');if(archiveDrawer)archiveDrawer.className='dr on';
      return;
    }
    var snapshot=buildExperimentRecordSnapshot();
    var record={
      name:cur.name,
      experimentId:String(cur.id||''),
      modelVersion:ARCHIVE_MODEL_VERSION,
      time:new Date().toLocaleString('zh-CN',{hour12:false}),
      params:JSON.parse(JSON.stringify(P)),
      experimentSnapshotVersion:snapshot.experimentSnapshotVersion,
      snapshotAt:snapshot.snapshotAt,
      note:snapshot.note,
      readouts:snapshot.readouts,
      formulaSnapshot:snapshot.formulaSnapshot,
      tutorSnapshot:snapshot.tutorSnapshot,
      parameterUnitReview:snapshot.parameterUnitReview
    };
    var nextSaves=[record].concat(saves);
    if(persistExperimentSaves(nextSaves))toast('实验档案已保存：参数、计算读数、公式、助教说明与观察备注 ✓');
    else toast('存档写入失败或恢复保护已启用；原有档案未被覆盖');
    updateSI();renderD();syncArchiveRecoveryUI();};
  var bd=E('bd');if(bd)bd.onclick=function(){var d=E('dr');if(d)d.className=d.className.indexOf('on')>=0?'dr':'dr on';renderD();};
  var dc=E('dx');if(dc)dc.onclick=function(){var d=E('dr');if(d)d.className='dr';};
  var sE=E('search');if(sE)sE.oninput=function(e){sQ=e.target.value.trim();renderList();};
  var bts=document.querySelectorAll('.fl button');
  for(var i=0;i<bts.length;i++)(function(b){b.onclick=function(){
    var all=document.querySelectorAll('.fl button');for(var k=0;k<all.length;k++)all[k].className='';
    b.className='on';fCat=b.getAttribute('data-c');renderList();};})(bts[i]);
  document.addEventListener('keydown',function(e){
    if(e.code==='Space'&&e.target.tagName!=='INPUT'){e.preventDefault();var b=E('bp');if(b)b.click();}
    if(e.code==='Escape'){
      var d=E('dr');if(d)d.className='dr';
      setExperimentSidebarOpen(false);
    }});
  var rT=null;window.addEventListener('resize',function(){clearTimeout(rT);rT=setTimeout(resize,60);});
}

function updateSI(){
  var x=E('si');
  if(x){
    x.textContent='📁 存档：'+saves.length+' / 30 条';
    x.title='最多保留 30 份；满额时不会自动覆盖旧档案。';
  }
}
function deleteSavedExperiment(index){
  if(storageRecoveryRequired){toast('存档恢复保护已启用，当前禁止删除；请先恢复或导出原始数据');return false;}
  if(!Number.isSafeInteger(index)||index<0||index>=saves.length){
    toast('未找到要删除的实验档案');return false;
  }
  var target=saves[index];
  var label=String(target&&target.name||'未命名实验');
  if(!confirm('确定删除“'+label+'”这份实验档案吗？此操作不可撤销。建议先导出档案备份。'))return false;
  var nextSaves=saves.slice();
  nextSaves.splice(index,1);
  if(!persistExperimentSaves(nextSaves)){
    syncArchiveRecoveryUI();
    toast('档案删除未完成：存储写入失败，原有档案保持不变');
    return false;
  }
  updateSI();
  renderD();
  syncArchiveRecoveryUI();
  toast('已删除所选实验档案；其他档案保持不变');
  return true;
}
function restoreSavedExperiment(index){
  if(!Number.isSafeInteger(index)||index<0||index>=saves.length){
    toast('未找到对应的实验档案记录');return false;
  }
  var saved=saves[index];
  var target=null;
  for(var i=0;i<EXP.length;i++){
    if(saved.experimentId!==undefined && String(EXP[i].id)===String(saved.experimentId)){
      target=EXP[i];break;
    }
  }
  if(!target && saved.experimentId===undefined){
    var legacyMatches=EXP.filter(function(experiment){return experiment.name===saved.name;});
    if(legacyMatches.length===1)target=legacyMatches[0];
    else if(legacyMatches.length>1){
      toast('旧版档案名称对应多个实验模型，已阻止自动载入以避免套用错误参数');
      return false;
    }
  }
  if(!target){
    toast('该档案对应的实验模型不存在；原档案保持不变');return false;
  }
  if(saved.modelVersion && saved.modelVersion!==ARCHIVE_MODEL_VERSION){
    toast('该档案使用不同版本的实验模型，已阻止自动套用');return false;
  }
  var definitions=Array.isArray(target.params)?target.params:[];
  var keys=Object.keys(saved.params||{});
  if(!definitions.length||keys.length!==definitions.length){
    toast('档案参数结构与当前实验不一致；请保留档案并人工核对');return false;
  }
  var nextParams={};
  for(var k=0;k<definitions.length;k++){
    var definition=definitions[k];
    var value=saved.params[definition.key];
    if(!Object.prototype.hasOwnProperty.call(saved.params,definition.key)||
       !Number.isFinite(value)||value<definition.min||value>definition.max||
       !Number.isFinite(definition.min)||!Number.isFinite(definition.max)){
      toast('档案参数 '+definition.key+' 超出当前实验允许范围，未应用任何参数');return false;
    }
    nextParams[definition.key]=value;
  }
  var nextState;
  try{nextState=target.init?target.init(nextParams):{};}
  catch(error){toast('实验模型无法使用这组参数：'+error.message);return false;}

  setExperimentSidebarOpen(false);
  overviewMode=false;
  cur=target;
  P=nextParams;
  ST=nextState||{};
  paused=false;
  var pauseButton=E('bp');
  if(pauseButton){pauseButton.textContent='⏸ 暂停';pauseButton.className='bt';}
  E('et').textContent=cur.name;
  E('eb2').textContent=cur.brief;
  buildParams();
  buildPanel();
  renderList();
  refreshTutor(true);
  var noteField=E('experimentNote');
  if(noteField)noteField.value=typeof saved.note==='string'?saved.note:'';
  updateExperimentNoteCount();
  setTimeout(resize,30);
  setTimeout(resize,200);
  syncHomeSections();
  toast('已载入实验参数与观察备注；原始档案仍保留在列表中');
  return true;
}
function updateExperimentNoteCount(){
  var field=E('experimentNote');
  var counter=E('experimentNoteCount');
  if(counter)counter.textContent=(field?field.value.length:0)+' / 1200';
}
function buildExperimentRecordSnapshot(){
  var readouts=[];
  try{
    var rows=cur&&cur.readout?cur.readout(P,ST):[];
    if(Array.isArray(rows))readouts=rows.slice(0,30).map(function(row){
      return {
        label:String(row&&row.k!==undefined?row.k:'结果').slice(0,120),
        value:String(row&&row.v!==undefined?row.v:'—').slice(0,180)
      };
    });
  }catch(error){console.warn('当前模型读数快照未能生成',error);}
  var formulaSnapshot=Array.isArray(cur&&cur.formulas)
    ?cur.formulas.slice(0,20).map(function(formula){return String(formula).slice(0,300);})
    :[];
  var tutorSnapshot='';
  try{tutorSnapshot=cur&&cur.tutor?String(cur.tutor(P,ST)).slice(0,2400):'';}
  catch(error){tutorSnapshot='当前助教说明未能生成：'+String(error&&error.message||error).slice(0,300);}
  var noteField=E('experimentNote');
  var snapshot={
    experimentSnapshotVersion:1,
    snapshotAt:new Date().toISOString(),
    note:noteField?String(noteField.value||'').trim():'',
    readouts:readouts,
    formulaSnapshot:formulaSnapshot,
    tutorSnapshot:tutorSnapshot
  };
  var unitReview=window.PHYS_DOMAIN&&typeof window.PHYS_DOMAIN.createParameterUnitReviewSnapshot==='function'
    ?window.PHYS_DOMAIN.createParameterUnitReviewSnapshot(cur&&cur.id):null;
  if(unitReview)snapshot.parameterUnitReview=unitReview;
  return snapshot;
}

function archiveSnapshotIdentity(snapshot){
  return JSON.stringify([
    String(snapshot.experimentId||''),String(snapshot.modelVersion||''),
    String(snapshot.experimentSnapshotVersion||''),String(snapshot.snapshotAt||''),
    String(snapshot.time||''),String(snapshot.name||'')
  ]);
}
function selectedArchiveSnapshots(){
  var selected=[];
  for(var i=0;i<archiveCompareSelection.length;i++){
    var identity=archiveCompareSelection[i];
    var snapshot=saves.find(function(item){return archiveSnapshotIdentity(item)===identity;});
    if(snapshot)selected.push(snapshot);
  }
  archiveCompareSelection=archiveCompareSelection.filter(function(identity){
    return saves.some(function(item){return archiveSnapshotIdentity(item)===identity;});
  });
  return selected;
}
function archiveDateLabel(snapshot){
  var value=snapshot.snapshotAt||snapshot.time||'时间未知';
  if(snapshot.snapshotAt){
    var date=new Date(snapshot.snapshotAt);
    if(Number.isFinite(date.getTime()))return date.toLocaleString('zh-CN',{hour12:false});
  }
  return String(value);
}
function archiveComparisonValue(value){
  return value===null||value===undefined?'—':String(value);
}
function archiveComparisonDelta(value,unit){
  if(typeof value!=='number'||!Number.isFinite(value))return '—';
  var stable=Number(value.toPrecision(7));
  var sign=stable>0?'+':'';
  return sign+String(stable)+(unit?' '+unit:'');
}
function renderArchiveComparison(){
  var panel=E('archiveComparisonPanel');
  if(!panel)return;
  var selected=selectedArchiveSnapshots();
  var status=E('archiveCompareSelectionStatus');
  var run=E('archiveCompareRun');
  var clear=E('archiveCompareClear');
  var output=E('archiveCompareResult');
  if(status)status.textContent='已选 '+selected.length+' / 2 份档案';
  if(run)run.disabled=selected.length!==2;
  if(clear)clear.disabled=selected.length===0;
  var picks=document.querySelectorAll('[data-compare-save]');
  for(var i=0;i<picks.length;i++){
    var identity=picks[i].getAttribute('data-compare-save');
    var isSelected=archiveCompareSelection.indexOf(identity)>=0;
    picks[i].textContent=isSelected?'已选 · 取消':'加入对照';
    picks[i].setAttribute('aria-pressed',isSelected?'true':'false');
    picks[i].disabled=!isSelected&&archiveCompareSelection.length>=2;
  }
  if(!output)return;
  if(!archiveCompareVisible||selected.length!==2){
    output.innerHTML='<div class="w9-archive-compare__empty">在下方任意两份档案中点击“加入对照”，即可查看参数变更与结果差值。</div>';
    return;
  }
  if(!window.PHYS_DOMAIN||typeof window.PHYS_DOMAIN.compareExperimentArchiveSnapshots!=='function'){
    output.innerHTML='<div class="w9-archive-compare__blocked">对照计算模块尚未加载；历史档案保持不变，请刷新后重试。</div>';
    return;
  }
  var comparison=window.PHYS_DOMAIN.compareExperimentArchiveSnapshots(selected[0],selected[1]);
  if(!comparison.compatible){
    output.innerHTML='<div class="w9-archive-compare__blocked"><strong>无法自动对照</strong><p>'+esc(comparison.reason)+'</p></div>';
    return;
  }
  var parameters=comparison.parameters.filter(function(row){return row.changed;});
  var parameterRows=parameters.map(function(row){
    return '<tr><th scope="row">'+esc(row.key)+'</th><td>'+esc(archiveComparisonValue(row.leftValue))+
      '</td><td>'+esc(archiveComparisonValue(row.rightValue))+'</td></tr>';
  }).join('');
  var readoutRows=comparison.readouts.map(function(row){
    var delta=row.comparable?archiveComparisonDelta(row.delta,row.unit):'—';
    var note=row.comparable?'':row.reason;
    return '<tr><th scope="row">'+esc(row.label)+'</th><td>'+esc(archiveComparisonValue(row.leftValue))+
      '</td><td>'+esc(archiveComparisonValue(row.rightValue))+
      '</td><td class="'+(row.comparable?'is-comparable':'is-not-comparable')+'">'+
      esc(delta)+(note?'<small>'+esc(note)+'</small>':'')+'</td></tr>';
  }).join('');
  var leftTitle=esc(selected[0].name)+' · '+esc(archiveDateLabel(selected[0]));
  var rightTitle=esc(selected[1].name)+' · '+esc(archiveDateLabel(selected[1]));
  output.innerHTML=
    '<div class="w9-archive-compare__identity"><div><span>实验模型</span><strong>'+
      esc(comparison.experimentId)+'</strong></div><div><span>计算版本</span><strong>'+
      esc(comparison.modelVersion)+'</strong></div></div>'+
    '<section class="w9-archive-compare__table-section"><h5>输入参数变化</h5>'+
      '<div class="w9-archive-compare__table-wrap" tabindex="0" role="region" aria-label="输入参数对照表，可横向滚动查看完整列"><table><thead><tr><th>参数键</th><th>'+leftTitle+
      '</th><th>'+rightTitle+'</th></tr></thead><tbody>'+
      (parameterRows||'<tr><td colspan="3">两份快照中的输入参数相同。</td></tr>')+
      '</tbody></table></div><p class="w9-archive-compare__scroll-hint">左右滑动查看完整列；使用键盘时先聚焦表格区域，再按方向键滚动。</p><p>参数只展示保存值，不补写未随档案保存的单位，也不推测单位换算。</p></section>'+
    '<section class="w9-archive-compare__table-section"><h5>计算结果对照</h5>'+
      '<div class="w9-archive-compare__table-wrap" tabindex="0" role="region" aria-label="计算结果对照表，可横向滚动查看完整列"><table><thead><tr><th>结果项</th><th>'+leftTitle+
      '</th><th>'+rightTitle+'</th><th>差值（右 − 左）</th></tr></thead><tbody>'+
      (readoutRows||'<tr><td colspan="4">两份档案没有可对应的结果项。</td></tr>')+
      '</tbody></table></div><p class="w9-archive-compare__scroll-hint">左右滑动查看完整列；使用键盘时先聚焦表格区域，再按方向键滚动。</p><p>差值仅在结果标签相同且单位完全一致时计算；其余保留原始文本并说明未比较原因。</p></section>';
}

function renderD(){
  var b=E('db');if(!b)return;
  if(b.dataset.archiveActionsBound!=='true'){
    b.dataset.archiveActionsBound='true';
    b.addEventListener('click',function(event){
      var compareButton=event.target.closest('[data-compare-save]');
      if(compareButton){
        var identity=compareButton.getAttribute('data-compare-save');
        var position=archiveCompareSelection.indexOf(identity);
        if(position>=0)archiveCompareSelection.splice(position,1);
        else if(archiveCompareSelection.length>=2){toast('每次最多选择两份档案对照');return;}
        else archiveCompareSelection.push(identity);
        archiveCompareVisible=false;
        renderD();
        return;
      }
      var deleteButton=event.target.closest('[data-delete-save]');
      if(deleteButton){
        deleteSavedExperiment(Number(deleteButton.getAttribute('data-delete-save')));
        return;
      }
      var button=event.target.closest('[data-load-save]');
      if(!button)return;
      restoreSavedExperiment(Number(button.getAttribute('data-load-save')));
    });
  }
  if(!saves.length){
    b.innerHTML='<div class="ep">暂无存档记录<br>'+(cur
      ?'把当前实验的参数、读数与观察备注存成第一份档案。<br><button type="button" id="pcArchiveFirstSave" style="margin-top:10px;padding:8px 14px;border:1px solid rgba(245,185,66,.6);border-radius:8px;background:#2a2110;color:#ffd98a;font:inherit;font-size:13px;font-weight:700;cursor:pointer">💾 保存当前实验</button>'
      :'先从实验架选一个实验，调好变量后再存档。')+'</div>';
    var firstSave=E('pcArchiveFirstSave');
    if(firstSave)firstSave.onclick=function(){var bs=E('bs');if(bs)bs.click();};
    renderArchiveComparison();return;
  }
  b.innerHTML='';for(var i=0;i<saves.length;i++){var s=saves[i];
    var d=document.createElement('div');d.className='rc';
    var parts=[];for(var k in s.params)if(s.params.hasOwnProperty(k))parts.push(esc(k)+'='+esc(typeof s.params[k]==='number'?+s.params[k].toFixed(3):s.params[k]));
    var meta=(s.experimentId?'实验ID '+esc(s.experimentId):'旧版存档 · 未记录实验ID')+' · '+(s.modelVersion?esc(s.modelVersion):'旧版模型');
    var unitReviewMeta='';
    if(s.parameterUnitReview){
      var savedReview=window.PHYS_DOMAIN&&typeof window.PHYS_DOMAIN.listParameterUnitReview==='function'
        ?window.PHYS_DOMAIN.listParameterUnitReview(s.experimentId):[];
      var savedLabels=s.parameterUnitReview.unresolvedKeys.map(function(key){
        var entry=savedReview.find(function(item){return item.key===key;});
        return entry?entry.label:key;
      });
      unitReviewMeta='<div class="w9-archive-unit-review" role="note"><strong>单位状态快照（保存时）</strong><span>'
        +esc(savedLabels.join('、'))+'：单位未提供 / 待核验；未按无量纲推断。</span></div>';
    }else if(s.experimentId&&window.PHYS_DOMAIN&&typeof window.PHYS_DOMAIN.listParameterUnitReview==='function'){
      var currentReview=window.PHYS_DOMAIN.listParameterUnitReview(s.experimentId);
      if(currentReview.length){
        unitReviewMeta='<div class="w9-archive-unit-review is-legacy" role="note"><strong>旧档案未记录单位状态快照</strong><span>当前目录仍将 '
          +esc(currentReview.map(function(item){return item.label;}).join('、'))
          +' 标记为单位待核验；这不是对历史保存状态的追溯。</span></div>';
      }
    }
    var outputs=Array.isArray(s.readouts)&&s.readouts.length
      ?'<div class="w9-archive-results">'+s.readouts.map(function(row){return '<div><span>'+esc(row.label)+'</span><b>'+esc(row.value)+'</b></div>';}).join('')+'</div>':'';
    var note=s.note?'<div class="w9-archive-note"><strong>观察备注</strong><p>'+esc(s.note)+'</p></div>':'';
    var formulas=Array.isArray(s.formulaSnapshot)&&s.formulaSnapshot.length
      ?'<details class="w9-archive-formulas"><summary>公式快照 · '+s.formulaSnapshot.length+' 条</summary>'+s.formulaSnapshot.map(function(formula){return '<div>'+esc(formula)+'</div>';}).join('')+'</details>':'';
    var snapshotMeta=s.snapshotAt?' · 结果快照 '+esc(new Date(s.snapshotAt).toLocaleString()):'';
    d.innerHTML='<div class="rh"><span class="rn">'+(i+1)+'. '+esc(s.name)+'</span><span class="rt">'+esc(s.time)+'</span></div><div class="rp">'+meta+snapshotMeta+'<br>'+parts.join('  ')+unitReviewMeta+outputs+note+formulas+
      (s.tutorSnapshot?'<details class="w9-archive-tutor"><summary>当时的公式助教说明</summary><p>'+esc(s.tutorSnapshot)+'</p></details>':'')+
      '<div class="archive-action-row"><button type="button" class="w9-archive-load" data-load-save="'+i+'">载入本组参数与备注</button><button type="button" class="w9-archive-compare-pick" data-compare-save="'+esc(archiveSnapshotIdentity(s))+'" aria-pressed="false">加入对照</button><button type="button" class="w9-archive-delete" data-delete-save="'+i+'" aria-label="删除第 '+(i+1)+' 份实验档案">删除档案</button></div></div>';
    b.appendChild(d);}
  renderArchiveComparison();
}

var tT=null;
function toast(m){var t=E('ts');if(!t)return;t.textContent=m;t.className='ts on';clearTimeout(tT);tT=setTimeout(function(){t.className='ts';},1800);}

async function main(){try{window.PHYS_DOMAIN=await import('../../src/domain/index.js');}catch(e){console.error('科学计算核心加载失败',e);if(typeof recordErrorEvent==='function')recordErrorEvent('domain_unavailable',e,{stage:'domain-load'});toast('科学计算核心加载失败，请刷新或检查部署');return;}bindUI();boot();}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',main);else main();
})();
