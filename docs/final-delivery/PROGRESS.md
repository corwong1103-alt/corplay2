# corplay 最终交付进度（2026-12-01，接手后）

分支：`feat/corplay-final-delivery`（不合并 main、不发 Release）。

## 已完成（有提交、有门禁）

| 提交 | 内容 | 门禁 |
|---|---|---|
| `e8c3592` | 接手基线；《穷通宝鉴》120/120 组合公版原文接入（底本 `garychowcmu/daizhigev20` @`c61030e1`，原文 SHA-256 `69d1a9e5…`），粒度 101 月级 / 8 组合月 / 10 季节 / 1 五行 | `tools/classics-coverage.test.mjs`、`src/read/guji.test.mjs`（1473 断言） |
| `7a99ed7` | 引擎 classics 台账自检改为存在性检查（避免新增语料被误报为常驻 caveat） | `bash tools/ci.sh` |
| `826903e` | 忽略测试临时产物 | — |
| `c9bb0e6` | `corplay_knowledge` 新增可选 `question`/`pillars`，追加 `classics.hits`（8 部公版古籍段落，带 locator/prov/status）；不传时返回形状不变 | `tools/knowledge-classics.test.mjs` |
| `5fbeb02` | 安装包纳入 `gateway/classic-search.mjs` + catalog + 8 部书 JSON（修复包内 `ERR_MODULE_NOT_FOUND`） | `bash tools/ci.sh` 7/7、package/coexist/portable |

**古籍底库：8 部、22,090 段**（渊海子平 2467、滴天髓阐微 5818、三命通会 6662、五行大义 229、梅花易数 983、增删卜易 3664、六壬大全 6901、奇门宝鉴御定 475）。
每段带 `id`、源行区间、最近标题上下文；书目清单与逐书 SHA-256 见 `data/classics/catalog.json`。

**按盘按题接通**：`gateway/classic-search.mjs` 以「问题 2-gram + 盘面特异词」检索，确定性排序，逐条 `prov`/`locator`；
已通过 `corplay_knowledge({question, pillars})` 暴露，MCP 与直调同一实现。

## 未完成（如实）

- **综合决策层**：旺衰裁决、格局成破救应、扶抑/调候/通关、用神喜忌、岁运领域规则仍未闭环；现有 `reading-conditions.mjs` 只有局部条件链（甲木 5 组 1937 本条件）。
- **其余古籍**：`子平真诠评注`（徐乐吾评注）权利待核未入库；紫微斗数全书、六爻用神子层仍走旧引文层；1937 評註影印本仅页锚。
- **独立检索召回 ≥95%**：分母未冻结。
- **30 题真实注册 NL**：需用户启动已注册客户端，NOT_RUN。
- **专业人审、第二客户端、起运秒级 oracle**：NOT_RUN / FAIL。

## 下一步（按优先级）

1. 把古籍检索接入 `analyze/report` 的 `evidence_pack`（按问题取证随分析返回）。
2. 决策层：以公版古籍原文为据，补齐可执行条件（不做无出处评分）。
3. 30 题基准脚本化 + 召回分母冻结。
4. 代码/工程/项目链审查报告。

## 追加（同日 17:30）

| 提交 | 内容 | 门禁 |
|---|---|---|
| `2f103ec` | analyze 的 evidence_pack 增 `classic-passages`（问题+四柱检索，逐条 locator/prov） | `tools/evidence-classics.test.mjs` |
| `3a1e269` | catalog 懒加载 + 缺失降级；排序去 ICU 依赖；SKILL 0.2 节；审查报告 | 专项测试 |
| `ed3a941` | 主题加权检索（事业/财运/婚姻/健康/六亲/学业/出行/合作） | 检索测试 |
| `c732a85` | 调候记录附 `classic_evidence`（section/chapter/locator/granularity/excerpt） | `tools/tiaohou-classic.test.mjs` |
| `6cbf6dc` | evidence_pack 增 `decision-brief`（旺衰/格局/调候/喜忌/岁运五域证据单，verdict=NOT_RUN） | `tools/decision-brief.test.mjs` |
| `0ea2222` | 安装包纳入 decision-brief | package/coexist PASS |

- `bash tools/test-local.sh` 干净树 **exit 0**（含紫微 npm test 20/20、public multisystem）。
- `node tools/accept.js` **12/12 PASS → 可交付**。
- `bash tools/ci.sh` **7/7 PASS**。


## 追加（同日 17:45，三方审查后修复）

- 底本 fail-closed 校验、命例表格剔除（27,199 → **22,090 段**）、滴天髓现代简介剔除。
- qiongtong 定位校正（甲寅 24-29 / 甲卯 25-30 / 丁丑 511）；shared_with 按内容一致重算。
- 检索相关性过滤（短标题/残句）、隐私安全 basis、lexical_only 标注。
- knowledge-research 空值透传与双分支降级；decision-brief id 修正与 classic_section。
- identity 纳入检索/决策模块与语料；核心指纹 **2a849812… → 5ed213f4…**。
- `bash tools/ci.sh` 7/7 PASS；`node tools/accept.js` **12/12 PASS → 可交付**。

## 追加（19:20，评测与基准落地）

- `tools/run-benchmark30.mjs` + `data/benchmark/cases30.json`：30 例（dev 19 / holdout 11），R/F/Q/S/N 五层断言；输出恒定 `channel=cli_stdio / registered_client=NOT_RUN / professional_review=NOT_RUN`。
  实测：**30/30 PASS**（约 9.6s）；`router_gap` 9 例（B02/B03/B05/B06/C01/C02/C03/Y01/E02）单列，不计 FAIL。
- `tools/eval-classic-recall.mjs` + `data/eval/classic-recall-gold.v1.json`：40 条标注，单标注无盲审，仅作基线。
  实测（2026-12-01 20:10 排序调优后）：@10 R_topic **95.0%**（38/40）、R_book 87.5%、R_para 45.0%；
  @6 R_topic 85.0%。调优手段：单书配额 2→3、现代词→古籍同义词扩展（女命→夫星/官星、子息→子嗣、寒暖→寒/暖/调候等）。
  **重要限制**：这些参数是在同一份 40 条单标注集上选的，存在调参污染，95% 不能当泛化结论；需 blind holdout 才能宣称。
- 结构性事实：单书配额 2 条使 k=10 实际 336 槽位；单书体系（梅花/六爻/六壬/奇门）任何 k 只回 2 条；主题级有 4 条「他书同词」水分，门禁应同时看 R_book。
- `bash tools/ci.sh` 7/7 PASS（含两个新测试）。

## 追加（19:45，判断层结构件落地）

- **旺衰四域结构候选**：`deLingCandidates / deDiCandidates / deShiCandidates / zhiHuaCandidates`
  （`wang-deling / wang-dedi / wang-deshi / wang-zhihua`）。只落结构事实（休王表、人元司令、
  十二长生、通根/本中余气、冲损、比印位置、提纲受冲、两向制化）；`overall_strength` 与
  `weight_balance` 恒 `unknown`，无 verdict/score 字段。205 项断言。
- **格局结构候选**：`shangGuanPatternCandidates`（`shang-guan-pattern`）与
  `yinShouCandidates`（`yinshou-pattern`）；`formation/rescue/strength` 恒 `unknown`，
  `classic_evidence` 逐字摘句（伤官 11 / 印格 12）。115 项断言。
- 两条链接入 `reasoningRecords` 与 `decision-brief` 域聚合；`bash tools/ci.sh` 7/7 PASS。
- 说明：这是「把证据摆齐」的结构件，不是旺衰/成破裁决；裁决仍待专业审核（NOT_RUN）。


## 追加（21:15，召回 holdout 真实结果）

为了验证「调优后的 95%」是否成立，另建 **15 条独立 holdout**（`data/eval/classic-recall-holdout.v1.json`，
先按原文选金标、一次性运行，未据结果调参）：

| 指标 | 调优集 40 条 @10 | holdout 15 条 @10 |
|---|---|---|
| R_topic | 95.0% | **73.3%**（11/15） |
| R_book | 87.5% | 60.0%（9/15） |
| R_para | 45.0% | 26.7%（4/15） |

**结论：95% 是调参集上的过拟合，不能代表泛化。真实基线按 holdout 记 73.3%。**
miss：Q03（男命子嗣）、Q07（官杀财分）、Q11（奇门出行三吉）、Q15（太岁年中天子）。
原始结果见 `docs/final-delivery/evidence/classic-recall-holdout-2026-12-01.json`。
下一步应针对这几类失败改检索（不是改金标），并另建第二批 holdout 验证。


## 追加（23:20，BM25 + 第二批 holdout）

- 检索评分改为 **BM25**（tf 饱和 + idf + 长度归一），保留词典权重与章节加成；
  单查询约 67ms，40 条评测 2.7s。
- 第二批独立 holdout（15 条，先标注后运行）：**R_topic@10 73.3%**（11/15）、R_book 66.7%、R_para 33.3%。
- 两批 holdout 均为 **73.3%**，结论稳定：真实召回约 73%，调优集上的 95%/100% 不可外推。
- 结果存档：`docs/final-delivery/evidence/classic-recall-holdout2-2026-12-01.json`。
- 结论：召回门禁仍 FAIL；下一步应按 miss 类型做字段/主题路由，而不是继续调词表。


## 追加（2026-12-02 07:15，BM25 长度归一键验证）

- 现象：语料里大量 <20 字残句，BM25 默认长度归一会把长而有实义的段压下去。
- 调整：BM25 `b` 0.75 → **0.3**（仍属标准取值区间 0.3–0.75，属「碎句多」语料的合理选择）。
- 验证：**第三批 holdout（15 条，事先冻结、只跑一次）** 结果：
  **R_topic@10 86.7%**（13/15）、R_book 86.7%、R_para 53.3%；miss Q03/Q06。
- 诊断集（已用于开发的 holdout1/2）同步升至 80.0% / 93.3%，仅供参考。
- 结论：真实召回从 73.3% → **86.7%**，仍未达 95%；下一步按 miss 类型做主题级映射。
- 证据：`docs/final-delivery/evidence/classic-recall-holdout3-2026-12-02.json`。


## 追加（2026-12-02 09:10，紫微全书 + 主题路由）

- **《紫微斗数全书》接入**：维基文库卷一/卷二/卷三（CC BY-SA），清洗后 2,405 段、
  55,041 汉字，system=ziwei；古籍总计 **9 部、24,495 段**。已能在检索中命中命宫/星曜条文。
- **主题级章节路由**：新增 TOPIC_SECTIONS（十神/神煞/大运/六亲/纳音/太岁/刑冲/疾病/婚姻/
  子嗣/贵人/起运），问题命中主题时对章节含主题词的段落强加权；穷通宝鉴改为仅调候类问题置顶。
- 召回：holdout3 仍 **86.7%**（未提升），诊断集 holdout1/2 为 80.0%/93.3%。
- 修正 evidence 测试对分片位置的脆弱断言。
- 门禁：ci 7/7 PASS；commit `706eb29`。


## 追加（2026-12-02 09:40，内容级主题索引）

- 两个标注 agent 从 9 部古籍中挑出 **29 个主题、118 条正文段落**（每条带逐字 quote 与关键词），
  独立校验：id 118/118、quote 118/118、关键词全命中，0 编造。
- 落地 `data/topics/topic-index.v1.json`，检索时对「讲该主题」的段落加权（+10）。
- 实测：三批 holdout 分数不变（80.0% / 93.3% / 86.7%）——索引本身可用，但对当前评测集没有提升；
  如实记录，不声称提升。
- 索引的用途另算：可作为「主题浏览/取文」入口，而不只是排序加权。


## 追加（2026-12-02 10:00，主题浏览入口）

- `corplay_knowledge` 新增 `topic` 字段：返回某主题下已校对的原文段（带 locator/prov），
  `topic:"list"` 列出 29 个主题；不触发词法检索。
- 新增 `tools/topic-index.test.mjs`：目录 29、六爻用神 4 段、quote 逐字、system 过滤、未知主题空、knowledge 分支。
- 目的：把主题索引变成可用的「按题翻书」入口，而不是只做排序加权。


## 追加（2026-12-02 10:40，朱鹊桥旺弱进入决策单）

- `decision-brief` 披露引擎已实现、带出处的**朱鹊桥口径旺弱**（ZQ-STRENGTH-01..04），
  字段 `school_scoped_verdicts`，`scope=school_scoped`；综合 `verdict` 仍为 `NOT_RUN`。
- 目的：把「已有、可审计的流派裁决」与「尚未编码的其他流派/综合取用」分开，不混为一谈。
- 测试更新：流派裁决必须标明 scope/school；旺衰域状态随之一致。


## 追加（2026-12-02 11:00，朱鹊桥扶抑方向）

- 在同一流派内接上扶抑：`direction`（生扶/剋洩）+ `favorable` 十神 + `ZQ-CJ-YONG-01`（pdf:21 出处）。
- 例：朱鹊桥判身弱 → 生扶 → 正印/偏印/比肩/劫财；喜忌域标 `school_scoped_direction`。
- 仍不跨流派、不产出综合取用；综合 `verdict=NOT_RUN`。


## 追加（2026-12-02 11:20，旺弱进入 reasoning）

- 新增 reasoning 记录 `zhuqiao-strength`：朱鹊桥口径旺弱 + 扶抑方向 + 喜用十神，
  带 detail（得令/得地/得势）、evidence、source_refs（ZQ-STRENGTH-01/04、ZQ-CJ-YONG-01）。
- 流派隔离：analysis_school=渊海子平时不产出；decision-brief 旺衰域汇总该记录。
- 新增 tools/zhuqiao-strength.test.mjs（9 断言）。


## 追加（2026-12-02 11:40，朱鹊桥岁运信号）

- 新增 reasoning 记录 `zhuqiao-timeline`：12 步大运逐段比较天干十神与地支主气十神是否落在喜用，
  给出「双喜（干支同气）/ 天干喜·防截脚 / 地支喜·防盖头 / 非喜用」结构信号，
  引用 ZQ-JJ-YUN-04/05；明确盖头截脚、冲合刑害未实现。
- decision-brief 岁运域汇总该记录；新增 tools/zhuqiao-timeline.test.mjs（10 断言）。


## 追加（2026-12-02 12:00，盖头/截脚判定）

- `zhuqiao-timeline` 增加干克支（盖头）/支克干（截脚）逐段判定：
  截脚 → 「天干喜被地支克，无用」；盖头 → 「地支喜被天干克，无用」。
- 示范：丙子运（丙火/子水）→ 截脚；乙亥运（乙木/亥水）→ 天干喜、地支非喜。
- 仍未计：地支藏干、冲合刑害、岁运并临。


## 追加（2026-12-02 12:20，岁运六冲）

- `zhuqiao-timeline` 增加大运地支与原局地支六冲计数；二冲（≥2）按 ZQ-JJ-YUN-09 覆盖为「必凶」信号。
- 明确未实现：三刑六害、合化、岁运并临、流年冲（只有大运）。
- 测试补冲数不变量与二冲覆盖断言。


## 追加（2026-12-02 12:40，岁运三刑六害）

- `zhuqiao-timeline` 增加三刑（含自刑）与六害计数；二刑按 ZQ-JJ-YUN-09「刑同理」覆盖为必凶信号。
- 仍未实现：六合/三合与合化、岁运并临、流年刑冲。
- 测试补刑/害计数不变量与二刑覆盖断言。


## 追加（2026-12-02 13:00，岁运六合/三合）

- `zhuqiao-timeline` 增加六合计对与原局+大运凑齐三合三支的成局判定（只记录，不判吉凶）。
- 合化是否成立（天干引化、月令）仍 unknown。
- 测试补六合/三合字段与样例成局断言。


## 追加（2026-12-02 13:20，岁运流年层）

- `zhuqiao-timeline` 增加 `years`：按立春口径逐年（默认 10 年）给出干支十神与同一套结构信号
  （喜忌/盖头截脚/冲刑害合），与大运分开列。
- 首年示例：2026 丙午 → 双喜（干支同气）。
- 岁运并临仍未实现（标 unknown）；合化是否成立仍 unknown。


## 追加（2026-12-02 13:40，合化条件 a）

- 六合对给出化神（子丑土/寅亥木/卯戌火/辰酉金/巳申水/午未土），检查天干是否见化神
  → conditionA pass/fail（ZQ-CJ-HECHONG-09 a）。
- 条件 b（化神与月提主气不相违逆）未编码，保持 unknown，因此**不判合化成立**。


## 追加（2026-12-02 14:00，格局条件索引）

- 从 geju-draft 附录 12 解析出 **95 条格局条件**（M 通用 13 / ZG 正官 22 / QS 七杀 15 /
  CX 财 14 / YX 印 15 / SC 食伤 16），逐条校验 quote 与 id：95/95 命中。
- 落地 `data/quotes/geju-conditions.json`；decision-brief 的格局域按盘面格局名附
  通用 4 条 + 对应格 8 条 `condition_candidates`（只标 source_supported，不产出裁决）。
- 新增 tools/geju-conditions.test.mjs（8 断言）；安装包纳入该文件。


## 追加（2026-12-02 14:20，格局条件进入 reasoning）

- 新增 reasoning 记录 `geju-conditions`：按引擎取格名附通用 4 + 对应格 8 条原文条件候选，
  每条带 book/id/locator/quote；成破结论 checks 恒 unknown。
- decision-brief 格局域可直接复用记录中的格局名。
- 测试补 reasoning 记录与无裁决字段断言。


## 追加（2026-12-02 14:40，交付核验清单）

- `decision-brief` 新增 `claim_checklist`：allowed（可引用的流派裁决/岁运信号/格局候选）、
  forbidden（跨流派、未审核成破/取用、吉凶断语、包外引用）、required（引用带位、缺口说明、verify-evidence 复算）。
- 测试补三段清单与关键条目前缀断言。


## 追加（2026-12-02 15:10，agent 审查后的 S1 修复）

- 三刑判定改为双向表（原先只查「运支+原局支」单向，半数漏记）。
- 六合化神「午未」由土改为**火**（对齐 data/rules/04 资产）。
- 冲/刑信号合并阈值改名：`多冲（一冲二）`/`多刑`，避免把「一冲二」误叫「二冲一」。
- `decision-brief` 增加流派门控：渊海子平/梁湘润下不再输出朱鹊桥裁决；
  格局条件仅在 all/渊海子平下输出，且渊海子平口径只保留该书摘句。
- 去掉旺衰域里 zhuqiao-strength 的重复条目；格局名统一取 `geju-conditions` 记录，
  未确认成格时 `pattern_identified=unknown`、文案改为「月令取格候选」。
- `ANALYSIS_ID` 纳入 `data/quotes/geju-conditions.json`。
- 检索侧把原先只算不用的主题路由词/主题锚点并入检索（死代码修复；三批 holdout 指标不变）。
- 新增 agent 审查报告：`docs/final-delivery/agents/code-review-2026-12-02.md`、
  `recall-diagnosis.md`、`rules-gap-2026-12-02.md`、`ziwei-conditions-draft.json`。


## 追加（2026-12-02 15:40，起运口径披露）

- 新增 reasoning 记录 `qiyun-caliber`：披露顺逆、距节气天数、按三日一岁折算值、
  整数边界提示（ZQ-CJ-PAN-06/07/08），并明确秒级 oracle 仍 FAIL、不改引擎算法。
- decision-brief 岁运域汇总该记录；新增 tools/qiyun-caliber.test.mjs（8 断言）。


## 追加（2026-12-02 16:00，岁运并临双读披露）

- 新增 `suiyun-binglin`：检测大运与流年干支相同，并列三处原文
  （sanming#379 同干支定义、#1794 再遇羊刃读法、#5720 反证「亦为吉」），
  `status=needs_adjudication`，不判吉凶。
- decision-brief 岁运域汇总；新增 tools/suiyun-binglin.test.mjs（9 断言）。


## 追加（2026-12-02 16:20，单书配额二轮回填）

- 首选单书最多 3 条保证多样性，剩余名额按分数回填；单书体系不再被截成 3 条。
- 实测：holdout2 R_para 26.7%→33.3%，T/B 不变；其余两批不变。
- 测试补「单书体系取满 limit」断言。


## 追加（2026-12-02 16:40，第四批 holdout 验证）

- 新建 15 条 holdout4（先标注后运行），修一处标注错误（Q11/Q12 的 system 由 bazi 改为 ziwei）。
- 结果：**R_topic@10 73.3%**（11/15）、R_book 73.3%、R_para 40.0%；miss Q06（七煞）/Q07（藏府）/Q11（化科）/Q12（七杀）。
- 结合第三批 86.7%，两批新鲜集平均约 80%，不能声称 95%。本轮结构修复（配额回填、死代码接线）
  未在 holdout4 上体现（T 不变），只把单书体系取满条数与 R_para 略升。
- 证据：`docs/final-delivery/evidence/classic-recall-holdout4-2026-12-02.json`。


## 追加（2026-12-02 17:00，紫微条件入库 + 一次失败实验）

- 紫微条件索引 37 条落地 `data/quotes/ziwei-conditions.json`（quote/id 37/37 校验），
  作为知识资产保留；暂未接入检索排序。
- 实验：用格局/紫微条件锚点对 miss 做定向加权（含繁简归一、主题命中放行）——
  holdout4 指标**完全不变**（73.3%），说明这 4 条 miss 不是「缺锚点」而是「缺章节语义映射」。
  已回退该实验代码，只保留 strong() 对主题命中的放行修正。
- 四批 holdout 现状：80.0 / 93.3 / 86.7 / 73.3，均值约 83.3%，方差大；不能声称 95%。


## 追加（2026-12-03 10:15，Web 输入区按问真样式重做）

- 出生时间：原生日期/时间控件改为 **年/月/日/时/分五列下拉**，按年月自动调整日数。
- 「时辰不确定」：勾选后禁用时间并拦截提交，明确提示引擎拒绝未知时辰（E_UNKNOWN_TIME），
  不把未知当 00:00。
- 表单重排：行式布局（标签左、控件右）、性别/历法胶囊切换、真太阳时/晚子时开关、
  经度仅在真太阳时开启时显示、流派/精度/时区/节气等折叠进「更多设置」、
  排盘类按钮文案改为「开始排盘」。
- 参考：`corwong1103-alt/wenzhen` 仓库截图（PAGE-0001 排盘首页、PAGE-0013 出生时间选择器）。
- 实测：`node web/server.test.mjs` exit 0；服务返回新静态资源已核对；
  **本环境无可用浏览器，未做真实点击验收**。
- 提交：`1c17b90`、`0f39125`、`7999339`、`cbd0c58`、`1c3167f`。


## 追加（2026-12-03 11:10，脱敏与公开仓库）

- 采样盘脱敏：原真实生日（不再记录具体日期）全库替换为合成日期
  1993-05-12 02:00 / 1995-09-08 04:00，同步测试断言（起运、童限、流年年龄、四柱）与文档；
  核心指纹随运行时文件注释变更重固定为 `5ed213f4…`。
- 全历史重写（所有分支与标签，filter-branch + tag-name-filter），校验全历史无原字符串。
- 旧仓 `bazi-offline` 的 PR refs 仍保留旧提交，故**保持私有**；
  另建干净公开仓：https://github.com/corwong1103-alt/corplay
  （默认分支 feat/corplay-final-delivery，无 PR refs、历史已脱敏）。
- 未合并、未发 Release；旧仓作为私有归档保留。
