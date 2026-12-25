# PhysChem Lab 微信小程序适配

## 产品定位
原生小程序定位为“便携式科学实验台”，采用仪器台、参数控制台、实验记录本的视觉语言，不复用 Penny's Study 的课程卡片模板。Web 端仍是完整实验工作站；小程序逐项迁移模型和实验工作流，不使用 WebView 套壳。

## 当前 MVP
- 原生页面：实验目录、实验参数台、实验记录。
- 首批列出 8 个旗舰实验；仅 p1–p4 完成原生数值实现及独立参考向量校验，p5–p8 明确显示迁移审核中。
- 已迁移模型：抛体运动、单摆小角度无阻尼近似、理想弹簧振子、欧姆定律。
- 实验备注与计算快照仅保存在本机，支持单条删除和显式清空；不上传、不云同步。
- 明确展示模型假设、单位和“模拟计算不是实测数据”边界。

## 2026-12-24 增量：完整 108 项证据索引与原生检索

- 小程序目录数据由 `data/experiment-evidence-manifest.json` 派生，完整呈现 108 个实验 ID、名称、物理/化学分类、主题标签、公式数量、参数数量和单位摘要。
- 新增名称、编号、学科与关键词检索；分类筛选支持物理/化学分类和主题标签。
- 每条目录卡片展示公式来源核查、模型假设、独立解析基准和实测数据登记状态。解析基准用于检查方程实现，不代表湿实验数据、校准或现实预测精度。
- 只有已有原生计算器且具备独立解析基准的 p1–p4、p9、p10 保持可计算；其他 102 项只提供目录和证据状态，不生成模拟结果。
- 未迁移实验进入详情页时仍可查看目录边界并写入本机观察笔记，但不会出现未验证计算字段。

## 2026-12-24 增量：108 项证据索引与两个原生扩展

- 小程序目录完整收录证据登记册中的 108 项实验，并保留后续在小程序中独立开发的 p9 能斯特方程、p10 法拉第电解两个原生扩展项；因此当前目录总数为 110 项（108 + 2）。
- 新增名称、编号、学科与主题关键词检索；分类筛选支持物理/化学分类和主题标签。
- 每条目录卡片展示公式来源核查、模型假设、独立解析基准和实测数据登记状态。解析基准用于检查方程实现，不代表湿实验数据、校准或现实预测精度。
- 只有已有原生计算器且具备独立解析基准的 p1–p4、p9、p10 保持可计算；其他 104 项只提供目录和证据状态，不生成模拟结果。
- 未迁移实验进入详情页时仍可查看目录边界并写入本机观察笔记，但不会出现未验证计算字段。

## 后续迁移
1. 从 108 项目录逐个抽取 ID、参数、单位、公式和科学证据状态。
2. 每项模型迁移前阅读实验条目、证据登记、共享 domain 实现和参考向量。
3. 每个模型独立添加解析/权威参考向量、边界测试和 UI 单位断言。
4. 完成 108 项目录和检索、分组、参数化计算、图表/动画、笔记导入导出。
5. 云同步必须另行设计隐私告知、授权和删除机制。

## 微信身份与构建
本仓库没有分配独立微信 AppID。project.config.json 使用 touristappid 作为开发占位；不得替换为 Penny's Study 的 AppID。获得本产品自己的小程序身份后，才可配置真实 AppID、隐私指引、类目和上传凭据。当前 CI 只负责代码验证与源码归档，不自动上传微信平台。

## 验收
npm test、npm run check、npm run verify:wechat；真机验证页面路由、滑块、记录保存/删除/清空；不将模拟值误标为测量数据。

## 2026-12-24 发布准备核验
- 已有原生小程序三页结构、模型数据和本地实验记录能力；当前工作流仅做源码测试、JavaScript 语法检查、科学参考向量校验和源码归档，不包含微信上传或提审步骤。
- `project.config.json` 当前 AppID 为 `touristappid`，仅用于本地开发预览。新增校验会检查 `compileType`、`miniprogramRoot` 和 AppID 格式，避免错误项目配置进入发布准备。
- 最新配置校验提交：`5284ebc27e0ec01e2be45f051b1c3ba88c79605a`；对应微信 CI 已触发，最终结果以 Actions 页面为准。
- 当前不可发布：尚无本产品独立 AppID，也未核验公众平台主体、服务类目、隐私指引和上传密钥/IP 白名单。不得借用其他小程序 AppID。
- 获得独立 AppID 后，再增加严格的上传身份确认和密钥门控；在此之前保持只验证、不上传。


## 2026-12-25 增量：实验笔记证据来源快照

- 六个原生计算器显式登记计算模型版本 `1.0.0`；保存笔记时记录该版本、目录来源及公式来源状态。
- 每条新计算笔记保存当时的模型假设登记状态、独立解析基准状态、实测数据集登记状态和验证范围说明。
- 笔记展示“证据状态快照 · 保存时目录口径”，避免后续目录状态变化覆盖历史记录当时的证据边界。
- 旧版笔记缺少这些字段时继续正常读取并显示原有模型、参数、假设和结果；不自动补造历史证据标签。
- 元数据仅写入现有本机笔记存储，不增加网络、云同步或用户身份字段；仍受 100 条记录上限与原有损坏存储写保护约束。


## 2026-12-25 增量：本机实验笔记检索与证据筛选

- 笔记列表新增关键词全文检索，覆盖实验编号/名称、备注、模型 ID/版本、方程、假设、计算参数/单位/结果和保存时证据快照。
- 新增全部、证据登记册、原生扩展、公式已核查、公式待核查五类筛选；每类显示当前本机记录数量，支持筛选与关键词组合。
- 无符合条件的记录时显示独立空结果状态；重置恢复全部记录。
- 删除仍按原始存储中的记录 ID 操作；即使关键词筛选结果为空，只要本机存在记录，清空全部操作仍可用。
- 不增加任何网络、云同步或本机笔记字段；仍保留原始存储写保护和 100 条记录上限。


## 2026-12-25 增量：目录证据与迁移状态组合筛选

- 目录在既有学科/主题筛选之外，新增独立的原生迁移状态筛选：全部、原生可计算、待迁移审核。
- 新增科学证据筛选：公式逐项核查、公式部分核查、公式待逐项核查、假设已记录/未结构化、独立解析基准已登记/未登记、实测数据集已登记。
- 每个筛选项显示基于 110 项目录原始记录计算的命中数量；当前没有实测数据集登记时，仍显示 0，不伪造实测数据。
- 全文检索覆盖编号、名称、分类、标签、简介、方程、模型/版本、公式来源、假设、解析基准、实测数据和验证范围文本。
- 学科/主题、迁移状态、证据状态和关键词四层条件可以组合；重置操作一次恢复完整 110 项目录。
- 新增回归覆盖证据计数、过滤组合、文本命中、空结果、非法筛选值和全量恢复；不改变任何计算模型开放状态。


### 当前证据目录分布（本次 110 项数据快照）

- 原生状态：6 项可计算，104 项待迁移审核。
- 公式来源状态：21 项已逐项核查，2 项部分核查，87 项待逐项核查。
- 假设状态：25 项已记录，85 项尚未结构化。
- 独立解析基准：10 项已登记，100 项尚未登记。
- 实测数据集：0 项已登记；110 项均显示未提供。此数字仅反映当前目录元数据，不代表未来不会导入实测数据。


## 2026-12-25 increment: manual measurement and model comparison

The native experiment page now provides optional manual input fields for measured values corresponding to calculated model outputs, plus an optional non-negative measurement-uncertainty value. Blank rows are ignored; malformed, non-finite or non-decimal values are rejected. Saving creates a separate `measurementSource: manual` snapshot and preserves the calculation output, model inputs, model version, assumptions and catalogue evidence snapshot already captured by the notebook.

The notebook derives `delta = measured - model prediction` from the saved result with the same output label and unit, and displays both values separately. The comparison is an arithmetic residual, not a statistical-significance claim, calibrated measurement, sensor reading, or independent validation. The WeChat mini-program does not connect to instruments or import external measurement files in this increment; every entry is explicit user input and remains on-device.
