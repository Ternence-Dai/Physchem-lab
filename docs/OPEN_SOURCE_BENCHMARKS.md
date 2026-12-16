# 开源项目深度对标：PhysChem Lab 交互实验平台

> 对标日期：2026-10-19。优先参考可解释的科学模型与教学交互，不把旧版演示的简化公式当作完整热力学/动力学模型。

## 1. 上游项目与可借鉴点

### PhET Acid-Base Solutions — 模型变量与教学可视化
- 仓库：[phetsims/acid-base-solutions](https://github.com/phetsims/acid-base-solutions)
- 模型说明：[acid-base-solutions 仓库](https://github.com/phetsims/acid-base-solutions)；pH/浓度/体积方程的现行参考可对照 [phetsims/ph-scale/doc/model.md](https://github.com/phetsims/ph-scale/blob/main/doc/model.md)。
- 参考内容：溶液分为纯水、强酸、弱酸、强碱和弱碱；模型显式区分浓度、Ka/Kb、Kw、离子浓度与 pH；模型说明把假设和简化（例如电导率显示值）写明。
- 状态注意：`acid-base-solutions` 当前仍是可访问的 HTML5 仓库；旧 `ph-scale-basics` 仓库 README 明确说明已不再维护并整合。当前模型变量与量纲可继续对照 `phetsims/ph-scale` 的 model 文档。不能把某个模拟 UI 的显示范围直接当作所有浓溶液模型的通用边界。

### PhET 教学交互的可迁移原则
- 控制变量应与观测量有直接关系；每个滑块调整应同步更新可见结果。
- 模型状态与绘图层分离；暂停、继续、重置不应悄悄改变输入参数。
- 给出公式、变量和单位，允许学习者把“改变输入—观察结果—理解关系”连起来。

## 2. 对本项目的产品映射

| 实验工作区 | 借鉴模式 | 验收点 |
|---|---|---|
| 实验目录 | 按学科/主题筛选与搜索 | 选择实验后标题、简介和参数同步 |
| 变量控制台 | 参数标签、单位、范围、滑块 | 滑块输入和数值读数一致 |
| 仿真画布 | 实验状态的视觉投影 | 画布尺寸变化后 DPR 和比例正确 |
| 公式/实时计算 | 公式与读数并列 | 每一读数可追溯到当前参数 |
| 公式助教 | 分步骤解释变量关系 | 解释不冒充外部 AI 或实验测量 |
| 实验档案 | 保存参数、实验 ID、模型版本和时间 | 旧档案保留兼容与恢复保护 |

## 3. 本轮实际落地
- 新增实验操作快捷栏：检索实验、暂停/继续、保存当前实验、查看实验档案。
- 快捷动作复用原有控件事件，避免新增第二套实验状态逻辑。
- 本项目强酸/强碱 pH 的模型边界已保留在领域层，不跟随教学 UI 任意截断。

## 4. 后续重构要求
1. 每个实验模型需声明输入、输出、单位、适用范围、假设和参考来源。
2. 模型计算、状态推进和 canvas 绘制分离；绘图不得反向修改科学状态。
3. 对典型工况建立数值基准与边界测试；比较外部模型前必须统一单位与假设。
4. 对简化模型明确标记教学近似；在高浓度、非理想溶液等条件下提示活度效应。
5. 存档记录模型版本，模型升级后能够解释旧存档的来源。

## 5. 参考链接
- [PhET Acid-Base Solutions](https://github.com/phetsims/acid-base-solutions)
- [PhET pH model description](https://github.com/phetsims/ph-scale/blob/main/doc/model.md)
- [PhET 交互式模拟网站](https://phet.colorado.edu/)


## 6. 2026-10-19 实施补充：极稀强酸/强碱的水自电离边界

- 对照 PhET 模型说明中的水自电离常数 Kw，本项目 strongAcidStrongBasePH 不再只用“过量酸/碱浓度”直接取对数；现在求解 [H+] - [OH-] = C_excess 与 [H+][OH-] = Kw，在 25 °C 使用 Kw = 10^-14。
- 使用 Math.hypot 和共轭形式，减少极稀碱溶液求根时的数值抵消。
- 新增回归测试：1e-10 mol/L 强酸仍略呈酸性、等量中和仍为 pH 7、极稀强碱仍略呈碱性。
- 适用边界仍须明确：浓度在此处近似活度；高离子强度浓溶液需要活度系数等更完整模型。PhET 的教学模型文档用于核对变量与假设，并不意味着将其旧版 pH 0–14 视觉范围套用到所有溶液。


## 7. 扩展开源对标：科学模型、实验流程与交互模拟

> 覆盖说明：这里同时参考科学模型模拟和教学流程模拟。二者的精度目标不同：桌面教学模拟不能视为研究级计算化学或真实实验的替代物。

| 上游项目 | 可核查入口 | 可迁移模式 | 状态/边界 |
|---|---|---|---|
| [PhET Acid-Base Solutions](https://github.com/phetsims/acid-base-solutions) | [HTML5 仓库](https://github.com/phetsims/acid-base-solutions)、[pH 模型说明](https://github.com/phetsims/ph-scale/blob/main/doc/model.md) | 浓度、Ka/Kb、Kw、离子浓度、pH 的模型变量显式化；把公式假设写成可学习内容 | 仓库可访问，但模型范围与简化须按其文档核对；不照搬其 UI 范围作为浓溶液通用边界 |
| [PhET pH Scale Basics](https://github.com/phetsims/ph-scale-basics) | [仓库状态说明](https://github.com/phetsims/ph-scale-basics) | 把微观粒子、浓度变化和 pH 显示联系起来，支持面向学习者的概念反馈 | 仓库 README 已声明不再维护并整合；只参考历史教学交互，不作为当前活跃依赖 |
| [VirtualChemLab](https://github.com/qilaidev/virtual-chem-lab) | [功能/架构 README](https://github.com/qilaidev/virtual-chem-lab/blob/main/README.md) | YAML 实验模板、步骤引导、输入校验、曲线与学习记录、安全提示 | Python/PySide6 桌面应用，不是浏览器组件；项目明确不是研究级计算化学引擎 |
| [ChemCollective Virtual Labs](https://chemcollective.org/vlabs) | [虚拟实验教学入口](https://chemcollective.org/vlabs) | 任务情境、试剂/操作步骤、观察结果和学习活动编排 | 教学实验平台，不能替代有明确边界条件的数值物理模型 |

### 对本项目的实现映射
- 首页工作流连接实验目录、变量控制、公式助教和参数存档；四步共享同一个当前实验状态，避免按钮各自维护第二份状态。
- 每个模型继续补齐输入/输出单位、适用区间、数值基准和近似假设；曲线绘制不得改变科学状态。
- 将“教学动画”“方程计算”“实验测量”分开展示。没有真实采集设备时，任何实时动画都不能标注为现场测量。
- 对旧实验模型逐个审查边界值、极限和量纲，并优先把共用方程移入 src/domain 后再接入 UI。

## 8. 2026-12-16 复核：虚拟实验台同类项目（star / 许可证 / 活跃度）

> 核实日期：2026-12-16。证据：GitHub `search_repositories` 只读检索（star、更新时间）+
> 仓库 LICENSE 原文逐个取回核对；PhET 许可证另核其官方 Software Agreement 页面。
> 融思想 / 融代码分档：GPL/AGPL 只融思想；本轮实际落地全部为自写壳层代码，未引入任何上游代码。

| 上游项目 | 仓库 | star（2026-12-16） | 最近更新 | 许可证（原文核实） | 裁决 |
|---|---|---|---|---|---|
| PhET Acid-Base Solutions | phetsims/acid-base-solutions | 4 | 2026-10-09 | 仿真源码 GPL-3.0（官方 Software Agreement：HTML Simulation Source Code 为 GPLv3，common code 为 MIT） | 只融思想：变量与观测量直连、滑块同步可见结果、公式/单位并列 |
| myPhysicsLab | myphysicslab/myphysicslab | 457 | 2026-12-05 | Apache-2.0（LICENSE 原文） | 可融代码档（本轮未引入代码）：实时动画与读数分离、暂停/重置不改输入参数的交互纪律 |
| Concord Lab | concord-consortium/lab | 59 | 2026-10-26 | MIT（LICENSE 原文，Copyright 2018 Concord Consortium） | 可融代码档（本轮未引入代码）：模型/可视化/绘图分层、探头式读数面板组织 |
| Falstad CircuitJS | sharpie7/circuitjs1 | 3016 | 2026-12-15 | GPL-2.0（COPYING.txt 原文） | 只融思想：台面主角 + 右侧动作按钮列 + 左侧工具栏的动作驱动布局 |
| ChemCollective Virtual Labs | 无官方开源仓（检索仅见第三方 Moodle 插件等） | — | — | 未核实到开源许可证 | 只融思想：任务情境→操作步骤→观察记录的步骤引导编排；不取代码/内容 |
| oPhysics | 无公开源码仓（GeoGebra 制作的站点，未声明开源许可证） | — | — | 未声明 | 不采用代码；仅作「单变量滑杆+即时图形」教学形态参照 |
| Labster 类商业虚拟实验室 | 商业闭源 | — | — | 闭源 | 不采用；3D 台面参照只借结构（台面主角/可见器具/动作列/步骤箭头），不抄数字、文案与品牌 |
| VirtualChemLab（本文第 7 节旧条目） | qilaidev/virtual-chem-lab | 2026-12-16 检索未找到该仓 | — | 未复核 | 旧链接可能失效，本轮不依赖其结论；步骤引导思想已由 ChemCollective 条目覆盖 |

### 本轮映射（2026-12-16 全屏实验台逐页细化）

- 步骤引导条（选实验→调变量→观察曲线与读数→记录与存档，带箭头与当前步高亮）：
  融 ChemCollective 的步骤编排思想，状态由真实交互驱动（触碰变量/写备注/存档才推进）。
- 台面右侧动作按钮列（暂停/继续、重置、记录观察、存档、档案）+ 左下仪器读数条
  （主屏状态/可调变量数/档案数，缺显「未记录」）：融 Falstad 的动作驱动布局；
  每个动作按钮代理既有页眉控件，不新增第二套实验状态。
- 图表图例与固定色：单曲线系列名+标记点进图例（ECharts 与 canvas 回退一致），
  系列色沿用目录固定色；四通道改用固定通道色板
  （#22d3ee / #f472b6 / #fbbf24 / #34d399），因目录色中 ch12 与 o12 同为
  #22d3ee、通道 2/3 原本不可区分——通道色编码通道位置，单实验视图仍用目录色，
  通道标题色块与图例同色。
- 空态第一步动作：目录检索无结果可一键清除检索与筛选；档案为空可一键保存当前
  实验；小学演示专区数据加载失败可一键重新加载。总览下仪器坞/笔记本轨按钮改为
  禁用并说明原因，不再静默无响应。
- 红线不变：108 实验定义/模型/数据零改动；「模型模拟·非实测数据」标注保留；
  四通道与黑体曲面仍只在总览（曲面亦在 o4，非相图口径保留）；孩子模式
  21 家长演示 / 8 主题隔离不变；Manim 17 段不动。
