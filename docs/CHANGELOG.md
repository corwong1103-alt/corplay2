# corplay 产品变更

## 未发布 · 2026-12-02（交付分支 feat/corplay-final-delivery）

- Web：出生时间改为年/月/日/时/分五列选择器；新增「时辰不确定」（拒绝未知时辰，不冒充 00:00）；
  行式紧凑表单、性别/历法胶囊、真太阳时/晚子时开关、更多设置折叠。
- 判断层（仅朱鹊桥流派内，带出处）：`zhuqiao-strength`（旺弱 ZQ-STRENGTH-01..04 + 扶抑 ZQ-CJ-YONG-01）、
  `zhuqiao-timeline`（大运 12 步/流年 10 年：盖头截脚、冲刑害、六合三合、合化条件 a）、
  `qiyun-caliber`（起运折算与整数边界披露）、`suiyun-binglin`（岁运并临双读并列，needs_adjudication）。
- 格局条件索引 95 条（`data/quotes/geju-conditions.json`）进入 `geju-conditions` 记录与 decision-brief；
  紫微条件索引 37 条（`data/quotes/ziwei-conditions.json`）作为知识资产。
- `decision-brief` 增 `claim_checklist`（allowed/forbidden/required）与流派门控。
- 检索：BM25 b=0.3、体系路由、主题索引 29/118、单书配额二轮回填；四批独立 holdout 80.0/93.3/86.7/73.3。
- 修复（agent 审查 S1）：三刑双向表、午未化火、流派隔离破口、unknown 误标 pass、重复证据、
  格局名统一、ANALYSIS_ID 纳入条件索引、检索死代码接线。

- 古籍底库：新增《紫微斗数全书》与 8 部公版古籍，共 9 部 / 24,495 段；逐书 SHA-256 fail-closed；
  命例表格残片与现代评注剔除。
- 按盘按题：BM25 检索（b=0.3）、体系自动路由、章节主题加权、内容级主题索引（29 主题 / 118 段）。
- 取证入口：corplay_knowledge 支持 question/pillars 与 topic；evidence_pack 增 classic-passages；
  调候记录附 classic_evidence；decision-brief 五域证据单（verdict=NOT_RUN）。
- 判断层结构件：旺衰四域（wang-deling/dedi/deshi/zhihua）与伤官格/印格候选，均不产出裁决。
- 安装/运行：包内纳入 9 部古籍与主题索引；隔离安装、doctor、MCP、卸载实测通过。
- 诚实口径：检索召回以独立 holdout 为准（holdout3 86.7%）；调参集 95–100% 不作为发布证据。

## corplay 2.0.0 — 2026-11-12

- Breaking：对外产品/MCP Server/注册名/CLI/Skill/包/安装路径改为corplay；只发现四个corplay_*工具。
- 引擎仍1.3.6；src、data、contracts、vendor、已批准知识锁与原始规则不改。wenzhen.* schema和显式旧工具别名保留兼容；corplay_report仅改产品标题。
- 新旧可共存，corplay不会自动迁移或覆盖旧Wenzhen。旧275efcd7候选、包SHA26b7ff71…与证据不改。
- corplay适配器2.0.0，单独构建、校验、冻结和分发新包；真实Agent与起运完整秒oracle仍BLOCKED。

## 1.3.6 · WZ-MASTER-001 unreleased

- 修正旧JP-SHISHEN-DEF-01的派生logic中食神/伤官阴阳颠倒及“阴干反之”的整体反转错误；依据已批准BZ-RULE-000013。原quote、anchor与969条数量保持，记录derivation来源；未将其余候选规则自动升级。
- 基础镜像迁至官方Node22.23.5-trixie-slim固定digest，并移除无需运行的npm/yarn；前一bookworm镜像真实扫描存在Critical/High匹配，保留原报告，待新镜像52参考/四工具/扫描复验，不宣称无漏洞。

## 1.3.5 · WZ-MASTER-001 unreleased

- 纠正命宫/身宫prov与说明：实际为节气月支/时支的问真冻结观测公式，不再伪归因未核验的古籍月将法；计算值与144参考不变。回滚仅允许列明的出处/说明迁移，所有计算值仍逐字段一致。
- 中文工具报告增加规范化民用/计算时间、农历、附加盘及UNVERIFIED标记；机器完整性审计拒绝错人、篡改事实/来源/条件/限制或擅加断语，不代替传统人话成品质量验收。
- 响应范围同步52个独立公开合成观测；起运完整秒级参考不足显式标记，不宣称全域真值。

## 1.3.4 · WZ-MASTER-001 unreleased

- CLI 日期不再自动补 00:00；缺时分返回 E_UNKNOWN_TIME，显式零点仍有效。
- 独立冻结边界参考先复现 30/32：交节所在整分钟内，顺行起运仍取当前节并按绝对秒差折算；下一分钟恢复取下一节。扩为36例保留原失败案例，未降低阈值。
- 四工具新增26张批准卡逐项适用决定、证据等级冲突隔离、完整四柱明细和十二步运程报告；未编码条件继续明确不足，不宣称完整F通过。

## 1.3.3 · WZ-MASTER-001 unreleased

- 拒绝只有日期而没有时刻的公历字符串，返回 E_UNKNOWN_TIME；显式 00:00 保持支持。回归测试先在 Actions 43132198553 观察 RED，再修复。不改变既有参考阈值。

## 1.3.2 · WZ-MASTER-001 unreleased

- 修复 WZ-PUBLIC-012：D1分钟判定已把当前节放入prev，但真实秒仍在出生后时，顺行起运取该即将到达的节，避免误算至下月。失败参考预先冻结，阈值保持16/16，需云端复验；不宣称完整发布。

## 1.3.1 · WZ-MASTER-001 unreleased

- 对象输入缺小时或显式未知小时拒绝 E_UNKNOWN_TIME；不静默补零。D5 文档同步已合并的秒级折算。
- Gateway v1、四工具 HTTP/MCP、正式规则元数据锁定与云端合成门禁；尚未通过产品总验收，ENGINE.version 1.3.1，完整代码指纹区分未发布候选。

## 1.3.0 — 第三轮：检索与包口径收尾（2026-11-11）

> 版本号由 Lead 定为 **1.3.0**，发版时 `src/index.js` 的 `ENGINE.version` 同步抬到 1.3.0。
> 依据：`docs/adr/0005-解读包索引策略.md`（含一次修正）、`docs/DECISIONS.md` D12、
> `docs/product/specs/HIDDEN-BEHAVIOR.md`（HB-06 / 07 / 08 / 13 / 27 / 29 / 31 / 32 / 33）。
> 已发布的 1.2.0 / 1.2.1 两段保持原样，不改写。

### 新增

- `--xiaoyun <child|full>`（默认 `child`，D12）：小运只排「出生年 → 交首运年（含）」，
  样例盘 A **3 条**（1992 甲寅 / 1993 乙卯 / 1994 丙辰）；`--xiaoyun full` 保留 **110 条**；
  非法值退出码 **2**
- 童限加权（HB-07）：`0 < age < 12` 的 scope 里，正文命中「小兒/小儿」或标题含「童限/幼年」
  的判据 **+6**，并在 `score < 4` 淘汰**之前**放行；非童限 scope 不受影响
- 索引政策最终版（ADR-0005 修正）：三行头恒为 `匹配 M / 入选 S / 本节展示 K`；
  **本命**索引 = `M−K` 全量（616 条，含未入选）；**大运/流年**索引 = `S−K`（只列入选未展示），
  未入选只计数
- 检索层字段：`lineCap`（默认 2，可配）、候选 `hiddenLines`（被截掉的适用行数）、
  `allKeys[].sel`（是否入选）、`step.age`（本命 null / 大运起运年龄 / 流年差值）
- 防绕过收紧（R3）：禁词拆词/零宽归一、② key 集合逐字比对、③ 句子去空白归一且空文档不判「不雷同」、
  ④ 只看自证区（依据段与 HTML 注释不算）、⑤ 空板块也 FAIL、⑥ 认 `｡．﹒!?` 变体标点、
  ⑦ `#` 后必须数字（全角先归一）
- `tools/verify-interpretation.test.mjs`（25/25）接入门禁第 1 组：模块数 **29 → 30**

### 变更（破坏性）

- `--out json` 的 `reading.brief.facts` 不再有 `"xi": {}`（字段与「十神→五行组」映射已删）
- `retrieveAll` 的 `opts` 只声明实现读取的 `natalCap / stepCap / lineCap / thinThreshold`；
  `liunianFrom / liunianCount` 明确为不读取
- 默认小运由 110 条降为 3 条（D12）；要旧行为请显式 `--xiaoyun full`
- **未给 `--briefs` 时 ② 由 PASS 改 FAIL**（HB-27）：只比 key 字面 = 什么都没核；
  单文件验收从此必须显式带包目录
- 解读包体积：compact **214,699 字节**、完整包 **366,339 字节**
  （R2 为 259,523 / 411,034；第一版「只列入选」曾到 176,443 / 328,083）
- **ADR-0005 的修正经过（如实记）**：第一版决策「所有范围只列入选未展示」落地后，
  `tools/ci.sh` 第 3 组立刻变红——两份真实成品的依据段共 11 个 key（男 6 / 女 5）
  只存在于「本命匹配但未入选」的那 616 条里，被 ② 判「key 不在包内」；
  而同一批引用在 ⑦ 里行文 2-gram 全部成立，属**假阴性**。
  为避免「为了让门禁变绿去改写正确引用」，改为：**本命保留全量索引，大运/流年只列入选未展示**，
  ② 管「key 是否存在于匹配集」、⑦ 管「引用是否成立」。恢复后两份成品无需改写即回到 PASS。

### 修复

- HB-06：`pickLines` 的 `.slice(0, 2)` 改为 `lineCap`，`hiddenLines` 披露；
  实测 `ZQ-CJ-SHISHEN-02`（logic 13 行）默认 `says 2 / hiddenLines 11`、`lineCap:5` → `5 / 8`
- HB-07（最终口径）：行过滤 + 童限加权。包文本含「小兒/小儿」的行 **0 → 11**（默认包）/
  **0 → 31**（`--ref-year 1993`）——其中候选块 10 / 30 行、本命 616 索引标题 1 行；
  大运 matched `1-11岁` **116 → 122**、`11-21岁` **77 → 83**
  （本命 696、2026 起流年 86 不变）；入选童限判据 3 条
  （`ZQ-V3-YUNCHENG-15` / `ZQ-JP2-LIUQIN-21` / `ZQ-JP2-LIUQIN-20-RUO`）
- HB-08：删除 `xi`；`factsOf(chart, strength)` 返回键固定为
  `dayGan, monthZhi, dayZhi, state, male, geju, cnt, tou, cang, shensha`
- HB-13：小运默认改童限口径（D12）；`--xiaoyun full` 保留 110 条；非法值不静默降级
- HB-27：未给 `--briefs` 时 ② 改 FAIL，并打印用法提示（原先只比 key 字面还判 PASS）
- HB-31：`--jieqi-source` / `--rysl` 加 CLI 白名单，非法值 `参数错误` + 退出码 2，
  不再落到库层 `E_INVALID_INPUT`（退出码 1）
- HB-32：`--out text` 小运行标签「流年」→「年份」；标题按口径显示「小运（童限）」/「小运」
- HB-33：`verify-interpretation.js` 传不存在的成品路径时改为
  `错误：找不到成品文件 <path>` + 退出码 2，不再抛 `node:fs` 栈

**R4 独立审计（一名不看历史的审计员重跑验收）**：共指出 **11 处「该 FAIL 却 PASS」**
（2 高 / 6 中），本批把验收端 / CLI / 门禁对应的 10 条全部修完并加测试——
- HB-34：全角 `＃` 让引用整条消失、`--out final` 漏出判据编号。
  ⑦ 改 NFKC 后扫、格式不合规的 `[ZQ-/JP-…]` 硬失败；`render-final` 新增 `stripInternalRefs`
  （全角/混排/裸令牌/未闭合）；CI 第 3 组复扫成品 HTML 的 `(ZQ|JP)-…` 与 `【本报告依据】`
- HB-35：① 三类绕过（LRM 零宽、跨行拆词、依据段引文行整行豁免）。
  改为整篇归一形扫（NFKC + 去 `\p{Cf}` + 去空白）并映射回行号；依据段按被引记录逐词豁免
- HB-36：⑤ 被「日子」的「子」蒙混。`OBJECTS` 去单字 `子/女/婚/病`，补 `子女/孩子/婚姻/疾病`
  与 `肝/脾/肺/肾/胃` 等；PASS 文案打印命中词
- HB-37：⑥ 三处真空（首板块前结论、长 `###` 标题、冒号结尾结论）。元信息只在首板块前豁免，
  长标题参与统计，冒号句仅后跟列表时豁免
- HB-38：⑦ 可被 HTML 注释满足。⑥⑦ 先剥注释；① 仍扫注释
- HB-39：② 接受「首行没有四柱」的包。改为首行四柱必须存在且与文件名一致
- HB-40：CLI 布尔开关反向（`--compact=false` / `--explain=false`）。
  显式取值只认 `on/off/true/false/1/0`，其它 exit 2
- HB-41：`--explain` 对 brief/final/report 静默无效。改 stderr 警告
- HB-42：`--reading <目录>` / `--briefs <文件>` / 成品不存在抛栈。三条改人话 + 非零
  （verify 不存在 → exit 2）
- HB-43：healthcheck 漏跑 `tools` 自测（29 vs CI 30）。改 `find src bin tools`

### 文档修正（审计发现的过期数字，不新增 HIDDEN 条目）

- `spec 003` S3-08：流年 matched 不再写「每小节 86」，改为逐年实测
  `86/153/159/159/159/116/77/157/64/64`（首年只是首年）
- `spec 003` / `spec 005` / README：场景总数 113 → **123 → 133**（含 R3/R4 防绕过）
- `spec 005` S5-19：当前工作区改为「版本声明 1.2.1 / CHANGELOG 1.3.0 未发布 / tag v1.2.1」
- `spec 005` S5-06 / EVIDENCE：HTML 字节 30568 → **30470**
- `HIDDEN-BEHAVIOR`：HB-16 / HB-26 的层级改为「3 个 `<h2>`（命盘/解读/报告标题）+ 12 `<h3>` + 0 `<h4>`」；
  判定基准删掉 `c1a7ace`，改为「以发版前最后一次全量实跑为准」；头部「R2 新增 6 条」与「新增 9 条」
  的自相矛盾统一为「R2–R4 共 19 条（HB-25…HB-43）」
- `spec 003` HB-08：`factsOf` 键序改为 `--out json` 实际输出序（`render-json` 字典序）
- 引用 ADR 数字处改实测：本命索引 **38,503 字节**、包体 **214,699 / 366,339 字节**
- `spec 003` 禁词表注记：只收繁体「則」不收简体「则」（口径非漏词）；
  并写明 ① 的整篇归一形 + 依据段逐词豁免口径
- `spec 004` §5：对象词表改为「以源码 `OBJECTS` 为准」（B 侧仍在收紧，不逐项镜像）

### 规格同步

- `spec 002`：§1 区块表、§4 取值表、§6 HB-13 改为童限口径（3 条 / full 110 / 非法退出 2）
- `spec 003`：US2 引导与 S3-05 / S3-06 / S3-07 / S3-10 / S3-17 改为 **ADR-0005 修正版**
  （本命 616 全量索引 / 步年只列入选未展示）；§4 结构表与 §5 已知局限同步；
  §6 HB-07 保留「行过滤 + 童限加权」最终口径
- `spec 004`：S4-02 改为「未给 --briefs → ② FAIL（2 项未过）」；`## 4. 防绕过用例` 扩为
  **R3 / R4** 两批：S4-24…S4-33（拆词/零宽、假 key、大小写/全角、插空格、空文档、注释自证、
  空板块、变体标点、非数字行号、误伤修正）+ S4-34…S4-43（全角＃、格式不合规、LRM/跨行、
  引文行尾夹带、日子蒙混、⑥ 三处真空、注释引用、包首行无四柱、CLI 布尔、路径类型）；
  场景总数 113 → **133**
- `spec 005`：S5-03 补「成品清洗口径」（`stripInternalRefs` + CI 复扫 HTML），S5-16 模块数 **30**，
  S5-18 场景总数 **133**
- `HIDDEN-BEHAVIOR.md`：HB-27 → 已修；HB-29 → 已知代价（ADR-0005 修正版）；
  新增 HB-31 / 32 / 33 / HB-34…HB-43；全 **47 条** = 已修 42 / 不修 2 / 口径 2 / 已知代价 1
- `docs/EVIDENCE.md`：模块数 **30**、断言 **5,358**、`core/yun` 63/63、
  `tools/verify-interpretation` 25/25、小运 3 条 / full 110、HTML 30,470 B、
  解读包 214,699 / 366,339 B

### 已知问题

- 已知限制 **0** 条
- 明确不修 2 条：HB-03（CLI 恒有 `refYear`）、HB-12（`--explain` 剪枝规则，文档说明即可）
- 口径 2 条：HB-28（依据段行首判据 key 的引文行豁免）、HB-30（命盘表格内禁词豁免）
- 已知代价 1 条：HB-29（本命 616 条索引 38,503 字节，包体 214,699 / 366,339 B；
  换来的是不让正确引用被 ② 判成假阴性）

### 验收

- `bash tools/ci.sh`：**PASS（7/7 组全过）**（30 个模块）
- `bash tools/healthcheck.sh`：**健康（17 项通过 / 1 项警告 / 0 项跳过）**
- `node tools/check-specs.js`：`合计：133 条场景 / 29 条命令（执行 10、静态核对 19）`，5 份 spec 全过
- `node tools/check-release.js`：版本声明 1.2.1 + 未发布的 1.3.0 段只打 ⚠，仍判一致
- 两份真实成品回归：男 ② 36 条 / ⑦ 74 处全成立，女 ② 21 条 / ⑦ 57 处全成立，③ 4.8%
- 夹具矩阵：`pass-min` 全过；9 份 `fail-*` 与 `loophole` 各 `FAIL（1 项未过）`

---

## 1.2.1 — 成品附录去掉内部表述（2026-11-11）

> 1.2.0 发布后复检成品时发现：折叠依据附录写着「按交付规范，判据编号、书名与页码不随成品展示」，
> 把内部流程话术带进了给读者看的成品。已去掉，并补一条门禁断言，防止再漏回来。

### 修复

- `src/out/render-final.js` 依据附录：
  - `<summary>` 去掉「内部留存，默认折叠」后半句；
  - 正文改为「参与写作的每条判据都逐行核对过；完整清单保留在解读稿里，不随成品展示」，
    不再出现「书名」「页码」「判据编号」「交付规范」。
- `src/out/render-final.test.mjs` 新增断言：成品（含折叠附录文案）不得出现上述字样。

### 验收

- `bash tools/ci.sh` → PASS 7/7；`bash tools/healthcheck.sh` → 健康
- 两份成品复跑：12 章节 + 报告标题 h2、`<details>` 默认折叠、表格外禁用词 0、
  出处类字样 0、内部判据标记 0

---

## 1.2.0 — 第二轮：修 28 条隐性缺陷（2026-11-11）

> 版本号由 Lead 定为 **1.2.0**；发版时 `src/index.js` 的 `ENGINE.version` 同步抬到 1.2.0。
> 依据 `docs/TASKS-R2.md` 与 `docs/product/specs/HIDDEN-BEHAVIOR.md`。
> 口径原则未变：**规格跟着实现走**，本段记的是已实跑复核过的行为。

### 新增

**规格层（Agent E）**
- 6 条隐性行为登记：`spec 001 §6`（HB-03）、`spec 002 §6`（HB-12 / HB-13）、
  `spec 003 §6`（HB-06 / HB-07 / HB-08），每条写清现象 / 原因 / 影响 / 是否改
- `spec 003` 按 as-built 重写：S3-22（85=85 同源，并指出 TASKS-R2 的 `grep -c` 实测 13
  数的是「含反引号的行数」）、S3-13（349 已归类 / 347 未归类 / 536 各域计数和，三个口径不能互代）、
  S3-11（单薄阈值改为不足 3 条）、S3-08（匹配 / 入选 / 展示三数 + 每年索引）、
  S3-10 / S3-12 / S3-17 / S3-21、§4 结构表、§5 加 N-5
- `spec 004` 按 R2 口径整体重写（23 条场景全部同步）：① 全文查 + 豁免计数（男 44 / 女 29）、
  ② `findBrief` 按四柱 + 性别精确匹配、③ 同名直接 FAIL、④ 真四柱 / 性别 / 出生日期、
  ⑤ 板块 ≥12、⑥ 0 句 FAIL、⑦ 零引用 FAIL；§2 表与 §4 阈值表按实现更新
- `spec 005`：S5-02 加 **HB-30 表格内禁词豁免**、S5-03 依据附录只给计数（男 36 条 / 44 处）、
  S5-04 标题按文本角色定级 + 同一条的负例（同一人校验）、S5-08 弃用警告、
  S5-13（68 文件）、S5-16（29 模块）、S5-17（门禁三态）、S5-19（未发布段只警告不失败）
- **夹具层重建**：`pass-min.md` 补到 12 板块；8 份 `fail-*.md` 与 `loophole-selfproof.md`
  全部回到「只违反一项」；新增 `fail-nocite.md`（⑦ 零引用）、`dup/pass-min.md`（③ 同名）、
  `fixtures/briefs/甲子乙丑丙寅丁卯_男_brief.md`（夹具自带最小包，②⑦ 不再依赖 `out/briefs`）
- `HIDDEN-BEHAVIOR.md`：新增 HB-25…HB-30；全 34 条状态 = 已修 24 / 已知限制 5 / 不修 2 /
  口径 2 / 已知代价 1，原文与复现命令一条未删

### 变更（破坏性）

- HB-01：`--caliber` 非法值由「静默降级 + 退出 0」改为「报错 + 退出码 2」
  （只接受 `wenzhen` / `zhuqiao`）
- HB-02：`--out brief` 未开 `--caliber` 由「stdout 一行提示 + 退出 0」改为
  「stdout 为空、stderr 报错 + 退出码 1」
- HB-14：`--out report`（LEGACY）在 stderr 打一行弃用警告（输出格式不变）
- HB-15：`--out final` 校验解读稿与命盘是同一人（四柱 + 性别），不一致即退出码 1
- HB-16 / HB-17：标题按**文本角色**定级（`【…】` 恒 `<h3>`，其余 `#` → `<h2>`，无 `<h4>`）；
  依据段渲染成默认折叠 `<details>` 附录，**只给条数与行级引用数**，不列编号 / 标题 / 书名 / 页码
- HB-23：① 禁词改为**全文查**（`【本报告依据】` 之后也查），只豁免「行首是判据 key」的引文行；
  这是 R2 的口径变化，旧稿里依据段夹带的术语现在会被抓

### 修复

- HB-01 / 02 / 14 / 15 / 16 / 17（见上「变更」）
- HB-04 / D-02：`DATA_RULES` 补入 `09-朱鹊桥-解释判据.json`，每张盘常驻的「9 ≠ 8」警告消失
- HB-05：流年段写「匹配 N / 入选 25 / 本节展示 4（精简）或 6（完整）」，未展示的按年进
  「附：未展示」索引，并拆「入选但未展示 / 未入选」；包内数字自洽
- HB-09：检索层新增 `classified / unclassified / domainHits`（样例盘 A 本命 349 / 347 / 536），
  解读包每个范围补 `- 未归入任何方面：N 条`（共 23 处）
- HB-10：`thin` 由 `n === 1` 改为 `0 < n < thinThreshold`（默认 3），文案改为「单薄（不足 N 条依据）」
- HB-11：包尾改为「缺口汇总」：本命 1 + 大运 12 + 流年 10 = 23 个范围逐条列缺 / 单薄
- HB-18：验收按成品四柱 + 性别精确匹配包文件名（`四柱_性别_brief.md`，核包首行四柱），
  匹配不上即 FAIL 并列出目录内的包身份，不再按 key 命中数猜
- HB-19 / HB-20 / HB-21：三条真空通过改为明确失败（板块 <12、0 句、两份同名）
- HB-22 / D-04：④ 改查连续四组干支、`性别：男/女` 或 `男命/女命`、`出生/公历` 同行的真实年月日
- HB-23：① 全文查 + 豁免计数（见上「变更」）
- HB-24：门禁第 3 组改由 `tools/check-reading-dir.js` 三态判定；「无成品」计入 SKIP 或明确失败
- D-01：禁词表统一到 `src/out/banned.js` 单一真源，包内与验收端同为 **85 条**（原 75 与 83 的并集）
- D-03：`verify-interpretation.js` 文件头补 ⑦ 的前置条件（引用数必须 > 0，零引用直接 FAIL）
- HB-25（N-1）：成品页脚去掉「古籍」字样；门禁扫「除 `<table>` 外全文」零命中 85 词
- HB-26（N-2）：章节标题不再随稿件 `##`/`###` 深度漂移；两稿实测 `<h4>` = 0

### 已知问题

- 已知限制 5 条：HB-06（每条判据最多 2 行原文）、HB-07（小兒行恒被过滤）、HB-08（`xi` 死字段）、
  HB-13（小运固定 110 条）、HB-27（未给 `--briefs` 时 ② 只比 key 字面，输出已如实披露）
- 明确不修 2 条：HB-03（CLI 恒有 `refYear`）、HB-12（`--explain` 剪枝规则，文档说明即可）
- 口径 2 条：HB-28（依据段行首判据 key 的引文行豁免）、HB-30（命盘表格内禁词豁免）
- 已知代价 1 条：HB-29（流年全量索引使 compact 包 159KB → 约 254KB）

### 验收

- `bash tools/ci.sh`：见下「实跑结果」
- `bash tools/healthcheck.sh`：见下「实跑结果」
- `node tools/check-specs.js`：`合计：113 条场景 / 29 条命令（执行 10、静态核对 19）`，5 份 spec 全过
- `node tools/check-release.js`：版本声明 1.1.0 与 CHANGELOG 1.2.0 并存时只打 ⚠ 未发布提示，仍判一致
- 夹具矩阵：`pass-min` 全过；9 份 `fail-*` 与 `loophole` 各 `FAIL（1 项未过）`；
  `pass-min ↔ fail-noobject` ③ 92.9%；同名两份 ③ 100.0%
- 真空通过四项：空文件 / 两份同名 / `--caliber foo` / `--out brief` 未开 caliber，退出码 1 / 1 / 2 / 1

### 实跑结果（Agent E，2026-11-11）

- `bash tools/ci.sh`：**PASS（7/7 组全过）**
- `bash tools/healthcheck.sh`：**健康（17 项通过 / 1 项警告 / 0 项跳过）**

---

## 1.1.0 — 工程规范四层（2026-11-11）

> 把项目从「能跑」推进到「有可重复的工程闭环」。
> 依据 GitHub Spec Kit、rmorison/engineering-standards、Definition of Done 三份公开规范，
> 按自用工具裁剪后落成四层，见 `docs/SOP.md`。

### 新增

**L1 需求规格层**
- `docs/product/specs/`：5 份 as-built spec，**113 条 Given/When/Then 验收场景**
  （001 排盘 / 002 盘面派生 / 003 解读包 / 004 七项验收 / 005 成品与门禁）
- `HIDDEN-BEHAVIOR.md`：记录 28 条隐性缺陷（见下「已知问题」）
- `fixtures/`：1 份最小合格成品 + 8 份只违反一项的失败样例

**L2 工程规则层**
- `docs/SOP.md`：四层结构与日常工作流
- `docs/CONSTITUTION.md`：13 条不可谈判项
- `docs/adr/`：4 份架构决策记录

**L3 变更检查层**
- `tools/ci.sh` 5 → **7 组**：新增 ⑥ 规格一致性、⑦ 版本一致性
- `.githooks/{commit-msg,pre-commit,pre-push}`：约定式提交 + 暂存区隐私/密钥检查 + 推送前跑全量门禁
- `tools/release.sh`：六步拒绝链，ci 不过不许打 tag
- `tools/verify-checks.sh`：25 条负向用例，证明每条新检查真的会失败
- `docs/DoD.md`：五类 18 项，豁免必须写 `DoD waivers:` 及理由

**L4 运行恢复层**
- `tools/healthcheck.sh`：6 组 18 项，约 10 秒，不联网不写仓库
- `docs/runbooks/`：回滚 / 恢复 / 排障 / 备份 / 索引，每条命令均实跑验证

### 变更（破坏性）
- `--sex` 必填（原默认 male）
- `--truesolar` 默认 `off`（原 `on`）
- `--out report` 标记 LEGACY

### 已知问题（待修，详见 docs/product/specs/HIDDEN-BEHAVIOR.md）
- D-01 解读包内禁词表 75 条 < 验收 83 条，缺 调候/扶抑/专旺/从格/建禄/羊刃
- HB-01 `--caliber foo` 不校验、退出 0
- HB-02 `--out brief` 未开 caliber 时退出 0
- 三处真空通过：无板块 / 0 句 / 同名成品时雷同检查静默跳过
- HB-18 验收按 key 命中数猜解读包，同盘型可能对别人的包判通过

### 版本说明
历史遗留两处 `1.0.1` 段（2026-11-10，同一日不同批工作），保留原样作为历史记录；
本次以 `1.1.0` 起算正式版本线。

---

## 2026-11-11（续）— 逐句 key 升级为行级引用 + 验收第 ⑦ 项

> 自审 P3：「逐句 key 是模型自报，验收只查 key 在不在包里，查不出这句话是不是这条判据支持的」。
> 这次把引用从记录级 `[ZQ-XXX-NN]` 升级到行级 `[ZQ-XXX-NN#行号]`，并加第 ⑦ 项机器验收。

### 新增
- `src/util/hanzi.js`：繁简归一 + 汉字 2-gram 行覆盖度（`lineCoverage`）。判据原文是繁体、成品是简体，
  不归一的话真依据会被判成假依据。
- `src/util/t2s-map.js`：744 个繁体字的静态映射（由 `tools/gen-t2s-map.py` 用本机 ICU 78 的
  Traditional-Simplified 转换对语料投票生成；CI 不跑、运行期不依赖 ICU）。
- `tools/verify-interpretation.js` 第 ⑦ 项「行级」：
  a) key 必须在解读包里；b) 行号必须在 `1..len(logic)` 内（核 `data/rules` 真实数据）；
  c) 该行原文与引用所在句子的汉字 2-gram 重叠 ≥ 25%。任一不过 = 一条「引用不成立」；
  不成立占比 > 10% 判失败。
- `src/out/render-brief.test.mjs`：锁定「候选块每条判据都带行号，且行号与原文逐字对得上」。
- `src/util/hanzi.test.mjs`：繁简归一、2-gram、真复述/挂错判据两侧的边界。

### 变更
- `src/read/retrieve.js`：`pickLines()` 返回 `{n, text}`，过滤后仍保留**原始 logic 下标**；
  候选对象新增 `saysIdx`；解读包因此能给出行号而不是过滤后的序号。
- `src/out/render-brief.js`：候选块改成 `判据 [key#n]：…`（精简模式 `· [key#n] …`），
  输出约束里写明引用语法。
- `src/out/render-final.js`：剥引用标记的正则兼容 `#n`（否则 HTML 里会漏出 `#3`）。
- `tools/verify-interpretation.js`：⑥ 的 key 识别从只认 `ZQ-` 扩到 `ZQ-`/`JP-`——原先
  `[JP-FUPAN-SHEN-01]` 这种真引用的句子会被误算成「无归属」，是识别漏，不是放宽阈值；
  第 ⑦ 项同样接受 `JP-` 家族。
- `tools/attr-keys.js`：已挂 `[key#n]` 的句子不再重复挂 key。

### 成品升级（out/reading，未入库）
- 两份旧稿（1993 男 / 1995 女）是旧格式（无 `#`），在新检查下 ⑦ 项 100% 不成立、直接 FAIL。
  **这是预期的**：证明新检查比旧检查严。
- 已按行级重写：每句都改写成某一行的复述，男稿 74 处引用、女稿 57 处引用，
  升级后 ⑦ 项 0% 不成立；六项检查维持原阈值全过。

### 禁词表补「软性出处」（2026-11-11 追加）
- 成品不许出现「书里 / 书上 / 书中 / 古籍 / 原书 / 原文 / 该页 / 这一页 / 判词 / 古书 / 古本 / 此书 / 该书 / 书本」
  这类软性出处词——用户要求成品完全不显示出处。
- 两份清单同步：`render-brief.js` 的 `BANNED`（模型读的是这份）与
  `verify-interpretation.js` 的 `BANNED`（验收用的这份）。先前只扩了验收侧，
  模型照着包里不全的清单写，等于挖坑给它跳。
- 两份稿件里最后 3 处「古书」已改写掉（不改变引用行，行级检查仍全过）。

### 成品排版
- 两份读物按「一段一句 / 一条依据一行」重排：先前的脱敏替换把整篇压成一行，
  `--out final` 会把整篇塞进同一个 `<h3>`，成品实际不可读。重排后男稿 14 个标题块、
  女稿 14 个，HTML 各自 78 / 58 个段落。

### 验收
- `bash tools/ci.sh` 全过；`out/reading` 两份成品七项全过（行级 0% 不成立）。

## 2026-11-11 — 朱鹊桥口径 + 解读流水线 + 门禁

### 新增
- `--caliber zhuqiao`：朱鹊桥旺弱三判准（得令/得地/得势 + 例外覆写）
- `src/read/retrieve.js`：本命/每步大运/每个流年的**分别检索**，含去重与覆盖记录
- `src/out/render-brief.js` + `--out brief --compact`：给模型读的解读包（含页锚点、覆盖缺口、全量匹配索引）
- `src/out/render-final.js` + `--out final --reading`：命盘表 + 人话解读 → 单文件 HTML
- `tools/verify-interpretation.js`：六项验收（禁词/溯源/雷同/自证/点名/逐句）
- `tools/ci.sh` + `.github/workflows/ci.yml`：5 组门禁，含隐私检查
- `data/rules/09-朱鹊桥-解释判据.json`：969 条判据，带页锚点

### 变更（破坏性）
- **`--sex` 改为必填**：原默认 male，但性别决定大运顺逆，静默猜错会让整条大运反掉（自审 P1-1）
- **`--truesolar` 默认改为 `off`**：与 D11 一致；边界时刻开它会令时柱整根翻转（自审 P1-2）
- `--out report` 标记 LEGACY：手写解读已被 `--out final` 取代

### 修复
- 覆盖记录改为基于**完整匹配集**，与截断分离；解读包显式披露「匹配 N / 入选 M / 是否截断」（自审 P0-2）
- 12 条手工拆分判据未继承父条页码 → 已继承并重建全部锚点
- 成品渲染时 `JP-` 前缀的判据 key 未被剥离 → 已修
- `out/` 下含命主出生信息的文件取消跟踪并加入 `.gitignore`（自审 P0-1）

# CHANGELOG —— 离线八字引擎

口径变更、模块改动、验收结果。改口径必须同步 `docs/DECISIONS.md`；本文件只记「谁在什么时候加了什么、为什么、验收怎样」。

---

## 1.0.1 — 进度归档与口径 D11（2026-11-10）

### 新增/变更

| 文件 | 变更 | 为什么 |
|---|---|---|
| `docs/PROGRESS.md` | 新增：里程碑、验收快照、与站点对账、试用记录、下一步 | 项目进入「补依据」阶段，需要有单一进度事实源 |
| `docs/DECISIONS.md` | 新增 **D11**：个人使用默认不启用真太阳时 | 用户 2026-11-10 指示；出生地不可知时经度误差会让时柱整根翻转 |
| `README.md` | 口径表扩到 D1–D11；验收状态后指向 PROGRESS | 保持入口文档为最新 |
| `.gitignore` | 忽略 `reports/` | 真实命例含个人出生信息，不入库 |

### 验收

本次为文档/口径变更，**未改 src/**，验收数字不变：`wz` 20/20、`lunar-js` 18/20、边界 33/33、离线三查 3/3。

### 试用结论（第一批真实盘，2 例）

- 四柱稳定；两盘五行均为「火 0」，与各自调候用神（要火/要木火）互相印证；
- 时柱对出生地敏感：东经 104° 以西，04:00 由寅时落回丑时（时干戊→丁），整盘十神随之变 → D11 的直接由来；
- 短板定位：古籍正文缺失（《论癸生戌月》《论庚生丑月》不在库），列为 M7 主任务。

---

## 1.0.0 — 集成层（角色：集成者）

### 新增文件

| 文件 | 职责 |
|---|---|
| `src/index.js` | `cast(input)`：normalize → toTrueSolar → buildPillars → derive → computeShensha → computeRelations → buildYun → buildExtras → interpret，组装 chart（meta / input / resolved / pillars / yun / extras / derive / shensha / relations / prov / reading） |
| `src/read/interpret.js` | `interpret(chart)`：组装 reading `{geju, tiaohou, relations, sixKin, guji, notes, order, warnings}`，断语逐条带 `rule/source/basis` |
| `bin/bazi.js` | CLI（`docs/CLI.md` 全部参数）+ `--out json|text|html`、`--explain`、`--compare`，导出可测函数供自测 |
| `src/index.test.mjs` | 集成层自测 94 条 |
| `src/read/interpret.test.mjs` | 解读层自测 58 条 |
| `bin/bazi.test.mjs` | CLI 自测 101 条（不 spawn 子进程，保持零依赖） |
| `docs/evidence/index.md`、`docs/evidence/interpret.md` | 关键证据（契约 §5） |

**未修改任何他人模块**（`src/cal`、`src/core`、`src/input`、`src/read` 他人文件、`src/out`、`tests/`、`data/`、`bin/` 原有内容、`vendor/`）：本次验收不需要动他人代码，全部达标。

### 验收结果（本机 `node v26.0.0`）

| 命令 | 结果 |
|---|---|
| `node tests/run.js`（lunar-js） | **18/20**，失败项仅 `T0005`、`T0010` —— D3 已知口径差（lunar-js 2024 立春 16:27:07 vs 站点 16:26:53） |
| `node tests/run.js --source wz` | **20/20** |
| 21 个模块自测（`src/**/*.test.mjs`、`bin/bazi.test.mjs`） | **全绿**（合计 1369 条断言，退出码 0） |
| `node bin/bazi.js --date "1990-01-01 00:00" --out text` | 退出码 0；四柱 己巳/丙子/丙寅/戊子，含格局/用神/断语/出处 |
| `node bin/bazi.js --date "1990-01-01 00:00" --out html` | 退出码 0；单文件 33 KB，`<style>` 内联，`https?://`、`<link>`、`<script>`、`src=`、`url(` 均为 0 命中 |
| 同输入两次进程输出 `cmp` | 逐字节一致（json / html 各验） |

### 集成决策（为什么这样接）

1. **起运吃真实「节」的天数**：`buildPillars` 返回的 `jieqi.prev/next` 可能是**中气**（如 冬至），而 `buildYun` 的起运要数到「节」。`yun.js` 自带「按平均节气间距折算中气」的近似，但那是近似。`src/index.js` 的 `prevNextJie()` 用节气表二分定位真实的相邻「节」再交给 `buildYun`，于是 `start.daysToJie = 24.53`（大雪→出生）而不是平均间距折算值，`yun.caveats` 里的「已按平均间距折算」不再出现。表头/表尾（1900/2100）没有相邻节气时保留原值，仍走 yun 的近似并留 caveat。
2. **神煞算两遍**：契约 §3.18 的顺序要求神煞在运程之前，但神煞的 `byDayun/byLiunian` 需要大运/流年干支。第 5 步先按契约顺序算基础盘（`byPillar`），第 8 步用 `extraPositions:{dayun, liunian}` 再算一次并采用；`byPillar` 不受新增槽位影响（大运/流年只挂 5/6/11/12/19/20 位置码）。
3. **降级策略**：四柱是核心，失败即抛（没有盘就没有报告）；`toTrueSolar / derive / computeShensha / computeRelations / buildYun / buildExtras / solarToLunar / interpret` 任一抛错都不让 `cast` 崩，写进 `meta.warnings` 并在 chart 里留 `null`/空结构。
4. **`meta.data` 台账**：列出生效的节气表（来源/范围/比较粒度）、wz 覆盖是否启用及 `applied` 列表、均时差表、8 份 rules、1 份 classics；另做一次只读目录自检，数量与台账不符时写 `meta.caveats`（不抛）。
5. **`extras` 整形**：`buildExtras` 的胎元/胎息/命宫/身宫是裸干支 + `nayin` 子对象，渲染层（他人模块）约定 `{gz, nayin}`，集成层做一次整形，不改编排语义。
6. **`pillars` 并入派生值**：把 `derive` 的 `ss/cg/cgss/changSheng/ziZuo/nayin` 与各柱自身旬空 `kongWang(gz)`、`computeShensha.byPillar` 并入四柱条目（渲染层直接读 `pillars[i].xxx`）；`chart.derive.kongWang` 另存年柱法/日柱法两种口径。
7. **`chart` 额外字段**：`derive / shensha / relations / prov` 是中间结果与出处台账（D10），`--out json` 可直接消费、`--explain` 逐条打印；`render-json` 的键序规则会把未登记键按字典序追加，不影响已登记字段顺序。
8. **`refYear` 缺省**：契约要求显式传入、禁用 `Date.now()`；未给时取引擎冻结年 `2026` 并写进 `meta.caveats`（CLI 可用 `--ref-year` 覆盖）。
9. **`--explain` 不改变盘**：text 追加台账段；json 追加顶层 `explain` 数组（既有键序不动）；html 在 `</body>` 前插入 `<section>`（仍无外链）。

### 与契约的偏差（点名）

1. **`mode='pillars'` 未实现**：契约 §2/§3.5 把四柱反查交给 `src/read/anticipate.js`，该模块未交付。`cast` 走 `normalize` 的既有实现，抛 `E_MODE_PILLARS`；CLI `--mode` 只接受 `solar|lunar` 并在报错文案里指明缺哪个模块。**不做臆造反查**。
2. **`extras.minggua` / `extras.chengGu` 输出 `null`**：契约 §3.11 有这两项，但 `data/` 无对应规则表，`buildExtras` 已在 `status.notes` 注明「不臆造」，集成层照实给 `null`。
3. **`reading.warnings` 是新增字段**（契约 §3.16 未列）：各子模块失败时留痕，避免「悄悄少一段」。另 `notes` 实际 17 条（契约下限 6 条），覆盖盘面/格局/用神/喜忌/司令/六亲四宫/大运/流年/关系/神煞/五行/古籍。
4. **`chart` 多出 `derive / shensha / relations / prov`**（契约 §3.18 只写「组装 chart」）：为 `--out json`、`--explain`、审计服务。
5. **CLI 扩展**：新增 `--ref-year`（CLI.md 未列）；`--out html` 输出到 stdout（CLI.md 未定义落盘参数）；`--compare` 在 `--out json` 下输出 `{input, lunarJs, wz, diffs}` 文档。
6. **喜忌不列忌神**：D6 明确不制造假精确，`notes` 里的「喜忌」只给调候喜用，并写明不评力量。

### 已知问题 / 剩余失败项

- **lunar-js T0005 / T0010 失败**：属 D3 已知口径差（2024 立春 16:27:07 vs 16:26:53，差 14 秒，分钟粒度下恰好跨柱）。`--source wz` 复核 20/20；`--compare` 可直接看到两口径的柱差与原因。**不允许悄悄改默认口径**（D3 原话）。
- **交运文本「节气后 N 天」**：`yun.js` 按平均节气间距外推（未逐年查表），±2 天；已在 `yun.caveats` 声明，本次不改。
- **起运秒级**：D5 只承诺折算公式与量级，与站点逐秒不对齐。
- **`render-text` 神煞列换行较密**：四柱横排列宽有限，神煞多时逐字换行（排版层现象，不影响数据）。
- **`--out json` 体积**：`relations` 同时出现在 `chart.relations` 与 `reading.relations`（约 60 KB/盘）；为渲染层与消费方各自方便而保留，如需瘦身可在后续把 `chart.relations` 改为仅 `summary`。

### 验证命令（可复现）

```bash
node tests/run.js                    # 18/20，仅 T0005/T0010
node tests/run.js --source wz        # 20/20
node src/index.test.mjs              # 94/94
node src/read/interpret.test.mjs     # 58/58
node bin/bazi.test.mjs               # 101/101
node bin/bazi.js --date "1990-01-01 00:00" --out text
node bin/bazi.js --date "1990-01-01 00:00" --out html   > /tmp/bazi.html
node bin/bazi.js --date "2024-02-04 16:26" --compare    # 两口径柱差 + D3 说明
```

---

## 1.0.1 — 验收与加固（角色：验收与加固）

### 新增文件

| 文件 | 职责 |
|---|---|
| `tests/edge.json` | 边界集：**12 个主题 / 33 条用例**（E01–E12）。字段与 `golden.json` 相同，另支持 `expectError` 与跨用例断言。期望值全部经 `vendor/lunar.js`（第三方 MIT 库，不经 `src/`）独立复核 |
| `tests/bench.js` | 200 例批量计时 + 三档冷启动（整体启动 / 引擎冷加载 / 首次 cast）；用例由固定种子 xorshift32 生成，**不用 `Math.random()`、不用 `Date.now()`** |
| `tools/verify-offline.js` | 离线三查：a) 网络 API、b) `data/manifest.sha256` 完整性、c) 确定性 API。只用 `node:fs`/`node:path`，**自带纯 JS SHA-256**（启动自检 3 条向量）；`--write` 重建清单 |
| `data/manifest.sha256` | 12 个数据文件的哈希清单（`verify-offline.js --write` 生成，另经系统 `shasum -a 256` 复核一致） |
| `docs/EVIDENCE.md` | 「逻辑依据 → 数据/实现 → 验证用例 → 实测结果」对照表（33 条规则）+ 离线三查/断网实跑/基准原文 + 偏差点名 |
| `README.md` | 用法、输入字段与默认值、D1–D10 口径、**已知差异表（13 项）**、数据来源与许可、换流派/换节气源、离线校验怎么跑、限制与未实现 |

### 修改文件

| 文件 | 改动 | 兼容性 |
|---|---|---|
| `tests/run.js` | 两遍执行（先算全部用例、再断言）以支持跨用例断言；新增可选字段：`expectError`、`expect.trueSolar`、`expect.offsetSec`、`expect.lngSkip`、`expect.applied`、`expect.direction`、`expect.samePillarsAs`、`expect.directionOppositeOf`、`expect.dayDelta`、`expect.warningLike`、`expect.caveatLike`、`expect.noWarnings`；失败时逐条打印哪个子断言不符 | **向后兼容**：`golden.json` 只有 `expect.pillars`，仍为 18/20（`lunar-js`）/ 20/20（`wz`），退出码语义不变 |

**未修改 `src/`、`bin/`、`docs/CONTRACT.md`、`data/` 下已有文件**（本次验收未发现需要修的 src bug；E08 的表头/表尾行为判定为「符合契约的边界降级」，只补文档与用例）。

### 验收结果（`node v26.0.0` / darwin arm64）

| 命令 | 结果 |
|---|---|
| `node tests/run.js` | 18/20（仅 T0005/T0010，D3 已知） |
| `node tests/run.js --source wz` | 20/20 |
| `node tests/run.js --file tests/edge.json` | **33/33**（56 条断言） |
| `node tools/verify-offline.js` | **PASS 3/3**（扫描 src+bin 46 个文件，0 命中；data 12 文件 / 清单 12 条，0 问题） |
| 断网实跑（`sandbox-exec` deny network*） | **通过**：黄金集 20/20、边界集 33/33、三查 3/3、基准正常；先用 `net.connect` 验证沙箱真的返回 `EPERM` |
| `node tests/bench.js` | 1.35 ms/例（p50 1.21 / p95 ~2.0），约 735 例/秒；首次 cast ~20 ms；冷启动 ~28 ms；确定性抽检 20/20 |
| 21 个模块自测 | 全绿，合计 1369 条断言 |

### 与契约的偏差（新增/点名）

1. `tests/edge.json` 是 **33 条用例**而非 12 条：12 个**主题**必须双侧探针（立春前后、23:00 开/关、表头/表尾、农历⇄公历）才能夹逼，`meta.themes` 明确列出 12 个主题，`docs/EVIDENCE.md §8` 按主题汇总。
2. **未知字段被忽略**（`latezi` 拼错会静默用默认值）：契约未要求严格字段白名单，未改 `src/input/normalize.js`（改它会影响集成层传参），在 README §4 #12 与 EVIDENCE §12 公开声明；已知字段的非法值仍一律抛错。
3. `sandbox-exec -p '(deny network*)'` 在本机 macOS 需补 `(version 1)(allow default)` 才真正执行（否则 `no version specified` 空跑，等于假通过）；已在 `docs/EVIDENCE.md §10` 写明并附 `EPERM` 探测。
