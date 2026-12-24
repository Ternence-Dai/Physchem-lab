module.exports=[
{id:"p1",code:"MECH-01",name:"抛体运动轨迹",category:"力学",state:"available",brief:"将初速度分解为水平匀速与竖直匀变速，观察射程、飞行时间与最大高度。",equation:"x=v₀cosθ·t；y=v₀sinθ·t−½gt²",model:"projectile"},
{id:"p2",code:"MECH-02",name:"单摆与简谐振动",category:"振动",state:"available",brief:"用小角度、无阻尼近似计算周期，并明确与非线性阻尼动画的边界。",equation:"T₀=2π√(L/g)",model:"pendulum"},
{id:"p3",code:"MECH-03",name:"弹簧振子与能量转化",category:"能量",state:"available",brief:"计算理想线性弹簧振子的角频率、周期与机械能。",equation:"ω=√(k/m)；T=2π√(m/k)",model:"spring"},
{id:"p4",code:"ELEC-01",name:"欧姆定律电路",category:"电学",state:"available",brief:"从电压与电阻计算电流、电功率和 60 秒恒定工况下的热量。",equation:"I=U/R；P=UI",model:"ohms"},
{id:"p9",code:"ELECTROCHEM-01",name:"能斯特方程与反应电势",category:"电化学",state:"available",brief:"改变标准电势、电子转移数、反应商与温度，观察能斯特电势变化，并明确反应商必须使用无量纲活度。",equation:"E=E°−(RT/nF)ln Q",model:"nernstPotential"},
{id:"p10",code:"ELECTROCHEM-02",name:"法拉第电解定量计算",category:"电化学",state:"available",brief:"根据恒定电流、时间、摩尔质量、电子转移数与法拉第效率，估算电解产物质量。",equation:"m=MItη/(zF)",model:"faradayElectrolysis"},
{id:"p5",code:"MECH-04",name:"斜面滑动与摩擦力",category:"力学",state:"review",brief:"模型已在 Web 实验目录中，原生端待完成方程与边界复核。",equation:"a=g(sinθ−μcosθ)",model:null},
{id:"p6",code:"MECH-05",name:"圆周运动",category:"运动学",state:"review",brief:"原生端适配中；上线前需完成公式、单位与边界测试。",equation:"待迁移",model:null},
{id:"p7",code:"MECH-06",name:"自由落体",category:"运动学",state:"review",brief:"原生端适配中；保留科学证据登记状态。",equation:"待迁移",model:null},
{id:"p8",code:"THERMO-01",name:"黑体辐射光谱",category:"热学",state:"review",brief:"原生端适配中；不将模型光谱标记为实测数据。",equation:"Planck 光谱模型",model:null}
];
