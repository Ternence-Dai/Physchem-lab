const R=8.31446261815324;
const F=96485.33212;
function finite(v,n){if(!Number.isFinite(v))throw new Error(n+" 必须是有限数值");return v}
function positive(v,n){finite(v,n);if(v<=0)throw new Error(n+" 必须大于 0");return v}
function projectile({v0,angle,g}){positive(v0,"初速度");positive(g,"重力加速度");finite(angle,"发射角");if(angle<0||angle>90)throw new Error("发射角范围为 0°–90°");const a=angle*Math.PI/180,vx=angle===90?0:angle===0?v0:v0*Math.cos(a),vy=angle===0?0:angle===90?v0:v0*Math.sin(a),time=vy===0?0:2*vy/g;return{vx,vy,time,range:vx*time,height:vy===0?0:vy*vy/(2*g)}}
function pendulum({length,g}){positive(length,"摆长");positive(g,"重力加速度");return 2*Math.PI*Math.sqrt(length/g)}
function spring({mass,k,x,v}){positive(mass,"质量");positive(k,"劲度系数");finite(x,"位移");finite(v,"速度");const omega=Math.sqrt(k/mass),kinetic=.5*mass*v*v,elastic=.5*k*x*x;return{omega,period:2*Math.PI/omega,kinetic,elastic,total:kinetic+elastic}}
function ohms({voltage,resistance}){positive(voltage,"电压");positive(resistance,"电阻");const current=voltage/resistance,power=voltage*current;return{current,power,heat60:power*60}}
function nernstPotentialFromLog10Quotient({standardPotentialV,electronCount,log10ReactionQuotient,temperatureK=298.15}){
  finite(standardPotentialV,"标准电势");
  finite(electronCount,"电子转移数");
  finite(log10ReactionQuotient,"反应商对数");
  positive(temperatureK,"温度");
  if(!Number.isInteger(electronCount))throw new Error("电子转移数必须是正整数");
  if(electronCount<=0)throw new Error("电子转移数必须大于 0");
  const slope=R*Math.LN10*temperatureK/(electronCount*F);
  const potential=standardPotentialV-slope*log10ReactionQuotient;
  if(!Number.isFinite(potential))throw new Error("能斯特电势超出有限数值范围");
  return potential;
}
function faradayElectrolysis({currentA,timeSeconds,molarMassGPerMol,electronCountZ,faradaicEfficiencyPercent=100}){
  positive(currentA,"电流");
  positive(timeSeconds,"通电时间");
  positive(molarMassGPerMol,"产物摩尔质量");
  finite(electronCountZ,"电子转移数");
  finite(faradaicEfficiencyPercent,"法拉第效率");
  if(!Number.isSafeInteger(electronCountZ)||electronCountZ<1||electronCountZ>8)throw new Error("电子转移数必须是 1–8 的正整数");
  if(faradaicEfficiencyPercent<0||faradaicEfficiencyPercent>100)throw new Error("法拉第效率必须在 0%–100% 范围内");
  const chargeC=currentA*timeSeconds;
  const electronMoles=chargeC/F;
  const productMoles=electronMoles/electronCountZ;
  const theoreticalMassG=productMoles*molarMassGPerMol;
  const efficiencyAdjustedMassG=theoreticalMassG*faradaicEfficiencyPercent/100;
  if(![chargeC,electronMoles,productMoles,theoreticalMassG,efficiencyAdjustedMassG].every(Number.isFinite))throw new Error("电解计算结果超出数值范围");
  return {chargeC,electronMoles,productMoles,theoreticalMassG,efficiencyAdjustedMassG,faradaicEfficiencyPercent};
}
module.exports={projectile,pendulum,spring,ohms,nernstPotentialFromLog10Quotient,faradayElectrolysis};
