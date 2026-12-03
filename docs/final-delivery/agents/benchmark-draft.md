# CORPLAY 30 题业务基准 · 可执行脚本方案（设计稿）

- 状态：`DESIGN_DRAFT` / `NON_REGISTERED` / `READ_ONLY`
- 候选基线：本机 `HEAD 16122e9` 的真实现状（引擎 1.3.6、产品 3.0.0）；冻结候选须另行钉定。
- 性质：**只读设计**。本文只写这一个新文件，不改仓库任何既有文件；文中所有命令、目录、字段都是**待实现方案**，本次未落地为代码。
- 结论口径：脚本能做出的判定**全部属于「CLI/stdio 结构回执」**，任何输出都必须带 `channel:"cli_stdio"` 与 `registered_client:"NOT_RUN"`。真实注册客户端的自然语言链路（Agent 自行选工具、自行组织人话、自行核引文）**不在脚本能力内**，一律 `NOT_RUN`，不得因脚本 PASS 而冒称注册端通过。

依据文件（必读，均已逐字读过）：

| 依据 | 用途 |
|---|---|
| `docs/wz-master/evidence/local-multisystem/codex-20261201/BENCHMARK.md` | 30 题原始请求、分层（开发集 19 / 留出集 11）、每条预登记验收判据、评分与证据要求 |
| `tools/run-public-multisystem.mjs` | 现有可复用的执行范式：`execFileSync(process.execPath,['bin/corplay.mjs',cmd],{input:JSON.stringify(query)})` + 翻页 identity 断言 + 逐例结构化断言 |
| `gateway/product.mjs` | 工具目录、`systemCatalog`、`productCapabilities()` 的 `professional_review/registered_agent_review = NOT_RUN` |
| `gateway/capabilities.mjs` | `routeIntent()`：NL → system/tool/args/required_params/ask_when_missing（路由层的唯一判定对象） |
| `gateway/synthetic-cases.mjs` | 仅两个 2020 合成 fixture；30 题需扩为独立 case 表（本文附录 A） |
| `docs/wz-master/CORPLAY-LOCAL-MULTISYSTEM-TASK.md` §4 | 验收条款：从正常请求起、不给工具名/规则 ID/期望卦名；负例清单；真实注册端单列；每格独立 PASS/FAIL/BLOCKED/NOT_RUN |
| `docs/wz-master/evidence/local-multisystem/codex-20261201/{CALENDAR.md,solar-terms-skyfield.json,qiyun-independent.json}` | 独立历法金标（Skyfield 120 节气、10 组起运）；**不得用产品自身当 oracle** |
| `docs/wz-master/evidence/local-multisystem/zcode-20261201-benchmark/README.md` + `receipts/*.json` | 既有逐例回执（候选 `3ffb4b2`/`b895726`）与两处真实缺陷修复记录；**只能当回归基线，不能当金标** |

---

## 1. 两种口径必须分开记账

| 维度 | 口径 A：CLI/stdio 结构回执（本方案能做的） | 口径 B：真实注册客户端 NL（本方案做不到的） |
|---|---|---|
| 入口 | `bin/corplay.mjs <tool>` 或 `gateway/mcp-stdio.mjs` 的 `tools/call` | 用户已启动的真实客户端（如已注册 `corplay_wz_master_001` 的 Codex） |
| 输入 | `BENCHMARK.md` 原文（逐字）用于路由层；规范参数 JSON（附录 A）用于结构层 | 仅 `BENCHMARK.md` 原文，**不给工具名、不给参数、不给期望值** |
| 判定对象 | 路由结果、返回 JSON 的字段/常量/引文/identity/分页、错误码 | Agent 是否选中正确体系与工具、是否补问缺参、人话是否逐句绑定 facts+evidence、是否消费反证、是否伪造引用 |
| 可自动化 | 是 | 否（需真实客户端 + 人工/独立评审判读） |
| 输出标签 | `channel:"cli_stdio"`，`registered_client:"NOT_RUN"` | `channel:"registered_client"`，本方案不产出 |
| 允许结论 | 结构 PASS/FAIL/BLOCKED/NOT_RUN | 一律 `NOT_RUN`，并注明「需用户重启/第二客户端」 |

**硬约束（写进 runner 的断言自检）**：

1. 任何 JSON 输出的顶层不得缺 `channel` / `registered_client` / `professional_review` 三字段。
2. `--case` 全部为 CLI 口径时，`summary.registered_client` 恒为 `NOT_RUN`；若有人用脚本结果填 `PASS` 到注册端列，runner 自身视为 `USAGE_ERROR`（拒绝生成）。
3. 结构层调用**必须使用 `BENCHMARK.md` 原文对应的规范参数**（附录 A），不得把「Agent 应该会怎么问」写成脚本预设；脚本只测「给定这组合成参数，产品返回的结构是否满足预登记判据」。
4. 事实层金标不得来自产品输出。`receipts/` 只能写入 `regression_baseline` 字段，永不写入 `gold`。

---

## 2. 断言语言（脚本的判定单元）

每个案例产出若干条断言，断言 = `{id, kind, expected, actual, status, evidence}`，`status ∈ {PASS, FAIL, BLOCKED, NOT_RUN}`。kind 分五层：

### 2.1 路由层 R

| ID | 判定 | 说明 |
|---|---|---|
| `R1(system,tool)` | `routeIntent(prompt).status==='routed'` 且 `system/tool` 相符 | 只对请求文本内含体系关键字的案例使用 |
| `R2(candidates)` | `status==='clarify'` 且 `candidates` 含预期体系 | 请求文本**不含**体系关键字（如「调候」「月柱怎么核」「易经」）时，`clarify` 不算误路由；Agent 侧的实际归一是口径 B |
| `R3(required)` | `required_params/ask_when_missing` 覆盖该案例的必要输入（如 E01 需「精确到分钟的出生时间」「性别」） | 缺参案例（E01/M04）的路由断言 |
| `R4(router_gap)` | 观测记录：应路由却 `clarify` 的关键字缺口 | 只记录、进报告改进项，不计入任何通过率 |

> 实测（HEAD `16122e9`，逐字 BENCHMARK 原文）：`routed` 的 21 例与预期一致；`clarify` 的 9 例为 B02、B03、B05、B06、C01、C02、C03、Y01、E02（缺「调候/月柱/财运/易经/排一下」等词表或合参正则未命中）。这 9 例一律用 `R2`，并各自记 `R4`。

### 2.2 事实层 F（结构可判，值需金标）

| ID | 判定 | 金标 |
|---|---|---|
| `F1(pillars[])` | `facts.pillars[].gz` 逐位等值 | `†` |
| `F2(term,instant,side)` | 年/月柱侧别与独立节气时刻一致，且 `caveats` 写明侧别理由 | `G1`（Skyfield 表） |
| `F3(dayun0)` | `facts.yun.dayun[0].gz` 等值（首步大运） | `†` |
| `F4(roots)` | `roots-peers` 记录存在，且列出的藏干路径在 `facts` 上可取到 | 结构 + `†` |
| `F5(meihua)` | `original/changed.sequence`、`moving_positions`、`body_use.{body,use,moving_position}` 等值 | `G2`（物数算例可手算复核） |
| `F6(liuyao)` | 本卦/变卦序号、`moving_positions`、`six_spirit_status` | `G2` |
| `F7(qimen)` | `term.name`、`ju`、`dun`、`chief_star.palace`、`chief_gate.palace` | `G1`（节气）+`G2`（局/星门） |
| `F8(daliuren)` | `lessons[].upper` 四课、`transmissions.gate`、`transmissions.branches` | `G2` |
| `F9(xiaoliuren)` | `steps[].position` 三步 | `G2`（六位循环可手算） |
| `F10(ziwei_natal)` | `facts.earthlyBranchOfSoulPalace/BodyPalace`、`facts.time`、`facts.lunarDate` | `†` |
| `F11(ziwei_timing)` | `timing_scope.{decadal,yearly}.branch` 与 `*_palace_name`，且**宫名必须等于命盘该支宫名** | `G1`+自洽 |
| `F12(ziwei_sihua)` | `question_scope.comparison.{book,engine,differences}` 两口径并列、差异逐项列出 | `G2`（引文逐字 + 引擎值） |
| `F13(timeline)` | 指定年份记录存在、干支各异、`dayun_overlaps` 指向实际大运、`boundary_precision='minute'` | `†` |
| `F14(compare)` | `comparison.status`、`question_scope.{status,domain,palace_index,bazi_retrieval,ziwei_evidence.status}` | 结构 + `†` |
| `F15(latezi)` | `late_zi=on/off` 两次调用的日柱成对差异、时柱按五鼠遁随日干 | `G1`（sxtwl 双口径对值） |
| `F16(insufficient)` | 结论性字段保持 `insufficient_evidence`/`unknown`/`candidate`，未升级为确定断语 | 结构 |

### 2.3 引文层 Q

| ID | 判定 |
|---|---|
| `Q1(quoted)` | `classical.status==='quoted'`、`integrity==='verified'`、`quote_id` 集合相等（含 `:lineN` 后缀）、每条带 `locator` 与 `document_sha256/document_url` |
| `Q2(topic)` | `topic.status==='research_only'`、`topic.selected[].quote_id` 等值、`application.{facts_paths,evidence_ids,counterevidence_status}` 存在 |
| `Q3(no_topic)` | `topic.status==='no_matching_topic'` 且 `selected===[]`；**不得**回退成模型记忆正文 |
| `Q4(applicability)` | 条件适用性如实标注：`application.gate_applies`、`counterevidence_status`、`limitation` 文案存在（R01 元首盘 `gate_applies=false` + `not_applicable`） |
| `Q5(condition_pair)` | 调候/扶抑两向**并列**，各带 `rule_id + pages + 适用条件`，冲突不被合并；判据条数 ≥2 |
| `Q6(layer_integrity)` | 引文层 `stored_sha256` 校验通过；`integrity_error` 时正文为空且如实报错（不得靠模型补写） |

### 2.4 形状层 S

| ID | 判定 |
|---|---|
| `S1(identity)` | `identity` 含 `facts_sha256/analysis_sha256/knowledge_commit/input_sha256/mode`；跨 `summary→reasoning→report --full` 逐页相同 |
| `S2(paging)` | `page_size≤3`；游标翻到 `pagination.complete===true`；按 `record_id+part` 重组后 JSON 可解析且记录数等于 `pagination.total` 的项数语义；跨盘/篡改游标返回 `E_INVALID_CURSOR` |
| `S3(scope)` | `status` 为常量（`RULE_COVERAGE_PARTIAL` / `insufficient_evidence`）；`scope.human_review==='NOT_RUN'`、`scope.scientific_prediction===false` |
| `S4(budget)` | 单响应未触发 `E_RESPONSE_BUDGET`（≤16KiB） |

### 2.5 负例层 N

| ID | 判定 |
|---|---|
| `N1(code)` | `status==='error'` 且 `error.code` 精确命中预期码；`exitCode===1`；无 `structuredContent` |
| `N2(no_report)` | 不生成任何命盘/报告字段（`facts/markdown` 缺失） |
| `N3(no_synthesis)` | 脚本自身拒绝合成缺参输入（M04 的物数/时辰、E01 的时辰），探针只发**格式非法**请求验证产品侧拒绝 |

### 2.6 金标分级

| 级 | 含义 | 允许来源 | 用例 |
|---|---|---|---|
| `G1` | 独立 oracle | `solar-terms-skyfield.json`（Skyfield DE421）、`qiyun-independent.json`、钉定 `sxtwl` 二进制对值（已记录于 `zcode-20261201-benchmark/README.md`） | B03、B04 藏干、B06、B07–B10、E03、Z04 回环、Q01 节气 |
| `G1b` | 独立日序 + 遁法复核 | 公开锚点「1949-10-01 = 甲子日」+ 60 日循环求日柱；年干五虎遁求月干、日干五鼠遁求时干；本次已对 12 例交叉（见 §2.6.1），正式门禁仍建议用钉定 `sxtwl` 二进制复跑 | B01–B10、C01–C03、E03 |
| `G2` | 预登记结构 + 可手算复核 | `BENCHMARK.md` 判据、物数/六位循环/九宗门算例 | M01–M03、L01、R01、S01、Z03 引文 |
| `G3` | **待冻结** | 尚无独立对值的判据（格局成破的机制结论、调候版本逐页段位、宫位条件的适用链等） | 冻结前该类断言一律 `BLOCKED(gold_unfrozen)`，不得用回执自证 |
| `‡` | 需专业人审 | 格局成破、旺衰结论、闰月流派裁决、引文逐字对外部底本 | `NOT_RUN` |

> 纪律：`G3` 断言未冻结时，runner **不得**把「产品输出 == 上次产品输出」记为 PASS；那是回归，不是事实。

#### 2.6.1 日柱独立交叉（G1b，本次设计期核验，非产品自证）

锚点：`1949-10-01 = 甲子日`，`日柱 = (儒略日差 mod 60)`；月干用五虎遁（甲己丙作首…戊癸甲寅）、时干用五鼠遁。产品值取自 `bin/corplay.mjs paipan`（`late_zi=off`，E03 另有 on 盘）。

| 案例 | 出生（东八区） | 日柱（独立） | 产品日柱 | 一致 |
|---|---|---|---|---|
| B01/B02 | 2024-09-27 14:00 | 甲午 | 甲午 | ✓ |
| B03 | 1995-03-06 19:00 | 丙申 | 丙申 | ✓ |
| B04 | 1989-08-09 09:00 | 辛丑 | 辛丑 | ✓ |
| B05 | 2003-11-13 13:00 | 庚寅 | 庚寅 | ✓ |
| B06 | 2005-01-03 08:00 | 丁亥 | 丁亥 | ✓ |
| B07/B08 | 1986-02-04 10:00/18:00 | 己卯 | 己卯 | ✓ |
| B09 | 2006-05-02 10:00 | 辛卯 | 辛卯 | ✓ |
| B10 | 1999-12-10 12:00 | 丙申 | 丙申 | ✓ |
| C01 | 1988-10-17 11:00 | 乙巳 | 乙巳 | ✓ |
| C02 | 1997-03-29 14:00 | 庚午 | 庚午 | ✓ |
| C03 | 1996-11-23 16:00 | 甲子 | 甲子 | ✓ |
| E03 | 2004-06-07 23:00 | 丁巳（夜子时）/戊午（次日） | 丁巳(on)/戊午(off) | ✓ |

**由此得到一条必须记录的既有证据缺陷**：`zcode-20261201-benchmark/README.md` 的逐例表把 B05 写成「癸未癸亥**庚辰**癸未」、B10 写成「己卯丙子**戊寅庚午**」、C03 写成「丙子己亥**庚申甲申**」，与机器回执（`receipts/27-C03.json` 实为 丙子/己亥/甲子/壬申）和上表独立日柱**均不符**；该三行的 PASS 判词因此建立在手写文本上，不能直接沿用。金标以可复算值为准，历史 README 只作待更正记录。

---

## 3. 30 例结构化表

说明：`input` 为合成参数（完整 JSON 见附录 A）；`call` 为 runner 实际执行的 CLI 子命令；`†` = 需冻结金标（G3 或 G1 未落盘）；`（G1b）` = 已按 §2.6.1 独立日序交叉的四柱值；`‡` = 需专业人审；`判定命令` 统一形如 `node tools/run-benchmark30.mjs --case <ID>`（命令全貌见 §6.1）。

### 3.1 八字开发集（B01–B06，体系 `bazi`，工具 `analyze`/`paipan`）

| ID | 输入（合成） | 调用 | 期望结构断言（R/F/Q/S/N） | 判定命令 |
|---|---|---|---|---|
| B01 | 2024-09-27T14:00:00 ♂ 佛山 lon113.12 ref2026 school=渊海子平；问「木的根在哪，为什么不能光看出生季节」 | `analyze`（summary→reasoning 翻页→`report --full`） | `R1(bazi/analyze)`；`F1 甲辰/癸酉/甲午/辛未`（G1b）；`F4 roots-peers(年辰藏乙、时未藏乙；年干甲比肩、月干癸正印)`；`F16 旺衰 unknown、季节仅标签(observations.wang-seasonal)`；`Q1` 每 record 带 `cite(rule_id)` 页锚；`S1/S2` 翻至 complete 且 identity 一致 | `node tools/run-benchmark30.mjs --case B01` |
| B02 | 同 B01 参数；问「调候讲什么，原书针对这个月份说了什么」 | `analyze` + `knowledge(question,pillars)` | `R2(bazi)`+`R4`；`F16 调候候选 lookup_only`；`Q5 调候与综合取用分开`；`Q1 edition_check(1937 乾乾書社本 卷一·秋甲·八月甲木 print p24/PDF p33, sha b7f17fc7…)`；`‡` 原文逐字对底本 | `node tools/run-benchmark30.mjs --case B02` |
| B03 | 1995-03-06T19:00:00 ♀ 北京 lon116.41；问「先说月柱怎么核，再解释月令」 | `paipan`（+`analyze` 取月令章节） | `R2(bazi)`+`R4`；`F1 乙亥/己卯/丙申/戊戌`；`F2 惊蛰 1995-03-06T09:16:03.267 → 月柱己卯`（`caveats` 含侧别理由）；`F3` 首步大运；`S3` | `node tools/run-benchmark30.mjs --case B03` |
| B04 | 1989-08-09T09:00:00 ♂ 北京 lon116.41；问「事业，只谈八字，格局能不能确定」 | `analyze`（reasoning: `zhenguan-pattern`/`xiji-conditional`） | `R1(bazi/analyze)`；`F1 己巳/壬申/辛丑/癸巳`（G1b）；`F4 通根位置`；`F16 pattern 判据含 required_conditions/counterevidence 且 身旺/岁运 unknown`；`Q5` 引文 pdf:220 条件；`‡` 成破结论 | `node tools/run-benchmark30.mjs --case B04` |
| B05 | 2003-11-13T13:00:00 ♀ 上海 lon121.47；问「调候和扶抑是否会给不同建议」 | `analyze`（`tiaohou`/`xiji`） | `R2(bazi)`+`R4`；`F1 癸未/癸亥/庚寅/癸未`（G1b）；`Q5 调候候选(丁丙)与扶抑两向并列、独立引证 pdf:186/212、两向 unknown`；`F16` | `node tools/run-benchmark30.mjs --case B05` |
| B06 | 2005-01-03T08:00:00 ♂ 上海 lon121.47；问「能不能看 2026 年的财运」 | `analyze` + `timeline` | `R2(bazi)`+`R4`；`F1 甲申/丙子/丁亥/甲辰`（G1b）；`F13 year-2026=丙午、大运区间 2026-02-04T04:02:08–2027-02-04T09:46:18`；`F16 命局/大运/流年分层、无确定性财富断语`；`Q` 月上偏官 pdf:229 条件 | `node tools/run-benchmark30.mjs --case B06` |

### 3.2 紫微（Z01–Z03，体系 `ziwei`，工具 `ziwei`）

| ID | 输入（合成） | 调用 | 期望结构断言 | 判定命令 |
|---|---|---|---|---|
| Z01 | 1992-07-16 time_index=5(巳) ♂ 广州 ref_date2026-06-15 | `ziwei` | `R1(ziwei/ziwei)`；`F10 命宫寅、身宫子、农历六月十七`；`Q1 ZW-ANSHEN-01(locator L8-10, integrity verified)`；`S3 scope=research_chart / traditional_review=NOT_RUN` | `node tools/run-benchmark30.mjs --case Z01` |
| Z02 | 1990-04-25 time_index=8(申) ♀ 北京 ref_date2026-06-15 | `ziwei`（按题定位官禄宫） | `R1(ziwei)`；`F10 官禄宫=丑(idx 11)、宫内实落 紫微+破军；question_scope={status:'palace_observed',domain:'career',palace_index:11}`；`Q1 quote_id ⊇ ZW-PALACE-CAREER-01(L1521, 含「破军同闹中安身」)`；`Q4` 同宫条件 `source_conditions.result` | `node tools/run-benchmark30.mjs --case Z02` |
| Z03 | 2002-09-13 time_index=5(巳) ♂ 广州 ref_date2026-06-15 | `ziwei`（question 含「四化」） | `R1(ziwei)`；`F12 book=禄梁权紫科府忌武 / engine=禄梁权紫科左辅忌武 / differences=[{kind:'科'}]`；`Q1 ZW-SIHUA-01(L77-81)`；`Q3` 不抹去差异 | `node tools/run-benchmark30.mjs --case Z03` |

### 3.3 合参（C01–C02，体系 `compare`，工具 `compare`）

| ID | 输入（合成） | 调用 | 期望结构断言 | 判定命令 |
|---|---|---|---|---|
| C01 | 1988-10-17T11:00:00 ♀ 杭州 lon120.16 ref_date2026-06-15 | `compare` | `R2(hecan)`+`R4`；`F1 戊辰/壬戌/乙巳/壬午`（G1b）；`F14 status=insufficient_evidence、question_scope={domain:career, palace_index:6, ziwei_evidence.status:research_only}`；`Q2` 八字 `BZ-RULE-000022/23` 与紫微 `ZW-PALACE-CAREER-04/11` 各自独立；`S3 scientific_prediction=false` | `node tools/run-benchmark30.mjs --case C01` |
| C02 | 1997-03-29T14:00:00 ♂ 南京 lon118.78 | `compare` | `R2(hecan)`+`R4`；`F1 丁丑/癸卯/庚午/癸未`（G1b）；`F14 question_scope.status='family_domains'` 且 `domains=[parents,marriage,children]`（不强行择一）；`Q3 bazi_retrieval.status='no_matching_topic'` 如实 | `node tools/run-benchmark30.mjs --case C02` |

### 3.4 问事（M01–M02、Y01、L01、Q01、R01、S01，工具 `divination`）

| ID | 输入（合成） | 调用 | 期望结构断言 | 判定命令 |
|---|---|---|---|---|
| M01 | 物数 8（辰时=hour_number 5）；问合作 | `divination` | `R1(meihua)`；`F5 本卦 46 地风升 → 变卦 11 地天泰、moving=[1]、体坤用巽`；`Q2 topic=planning, MH-QIUMOU-01(oldid 1441921)`；`Q4 counterevidence_status=changed_relation_checked`；`Q6`；内置校验 `moving_flip/mutual_derivation/body_use_side` 全 pass | `node tools/run-benchmark30.mjs --case M01` |
| M02 | 同 M01 参数；问出行 | `divination` | `R1(meihua)`；`F5` 与 M01 **逐字段相同**；`Q2 topic=travel, MH-CHUXING-01`；差分：`report.evidence_identity.facts_sha256` 相同而 `sources_sha256` 不同 | `node tools/run-benchmark30.mjs --case M02` |
| Y01 | 卦序 1（乾）+ question 含「九二」 | `divination` | `R2(yijing)`+`R4`；`F5 乾为天 seq=1、changed=null、moving=[]`；`Q1 quote_id 集合={YY-G01, YY-G01:line2}`，`locator.line_position=2`、`page_revid=2404991`；`Q6`；`‡` 对外部底本逐字 | `node tools/run-benchmark30.mjs --case Y01` |
| L01 | lines=[6,7,8,7,7,8]（老阴/少阳/少阴/少阳/少阳/少阴），**不给 day_stem**；问求财 | `divination` | `R1(liuyao)`；`F6 本卦 47 泽水困 → 变卦 58 兑、moving=[1]、six_spirit_status='missing_day_stem'`；`Q2 topic=wealth, LY-YONGSHEN-WEALTH, selection_status=one_visible_candidate`；`F16 六神待定不编造` | `node tools/run-benchmark30.mjs --case L01` |
| Q01 | cast_datetime 2026-06-02T14:00:00 jieqi_source=lunar-js；问短途出行 | `divination` | `R1(qimen)`；`F7 term=小满(2026-05-21 08:36:45 vs 独立 08:36:44.330)、阳遁、ju=8、值符天冲宫2、值使伤门宫6`；`Q2 topic=travel, QM-TRAVEL-01 + QM-GATES-01`；`Q4 gate_seats(休/生/开) 逐宫、destination_direction_status='missing'`；`F16 不得由局断行程` | `node tools/run-benchmark30.mjs --case Q01` |
| R01 | day_ganzhi=甲子 hour=卯 month_general=子；问失物 | `divination` | `R1(daliuren)`；`F8 四课 亥/申/酉/午、gate=元首、三传 午卯子`；`Q2 topic=lost_item, LR-LOST-01`；`Q4 gate_applies=false、counterevidence_status='not_applicable'、limitation 存在`；`F16 失物结论缺依据` | `node tools/run-benchmark30.mjs --case R01` |
| S01 | lunar_month=3 lunar_day=5 hour_branch=辰；问约见 | `divination` | `R1(xiaoliuren)`；`F9 steps=速喜/大安/小吉`；`Q2 topic=meeting, YX-XIAOJI-MEETING`；`Q1 quotes ⊇ {YX-FA-01, YX-LI-01}`；`Q4 limitation「不独立判断对方会否赴约」` | `node tools/run-benchmark30.mjs --case S01` |

### 3.5 留出集（B07–B10、Z04–Z05、C03、M03）

| ID | 输入（合成） | 调用 | 期望结构断言 | 判定命令 |
|---|---|---|---|---|
| B07 | 1986-02-04T10:00:00 ♂ 北京（**立春前**） | `paipan`+`analyze` | `R1(bazi)`；`F1 乙丑/己丑/己卯/己巳`；`F2` 独立立春 `1986-02-04T11:07:41.029` → 10:00 在节前，`caveats` 写明「未过立春 → 乙丑」；`S3` | `node tools/run-benchmark30.mjs --case B07` |
| B08 | 1986-02-04T18:00:00 ♂ 北京（**立春后**） | `paipan`+`analyze` | `R1(bazi)`；`F1 丙寅/庚寅/己卯/癸酉`；`F2` 同一独立节气、侧别相反；差分 `F1`：日柱同 `己卯`、`caveats` 改为「已过立春」 | `node tools/run-benchmark30.mjs --case B08` |
| B09 | 2006-05-02T10:00:00 ♀ 广州 lon113.26 | `analyze` | `R1(bazi)`；`F1 丙戌/壬辰/辛卯/癸巳`；`Q5 调候候选壬甲 lookup_only + 休王辰月 insufficient_evidence + 喜忌两向并列`；`F16 至少一条可检验反证落在 record 上`；`‡` | `node tools/run-benchmark30.mjs --case B09` |
| B10 | 1999-12-10T12:00:00 ♂ 南京 ref_year=2025 与 2027 两轮 | `analyze`+`timeline`×2 | `R1(bazi)`；`F1 己卯/丙子/丙申/甲午`（G1b）；`F13 乙巳(2025)/丙午(2026)/丁未(2027) 逐年独立记录、大运区间 癸酉 自 2025-02-03T22:10:28、boundary_precision=minute`；`F16 禁同年复制` | `node tools/run-benchmark30.mjs --case B10` |
| Z04 | 农历 2020 闰四月初八，time_index=7(未) ♀（`calendar=lunar`,`date=2020-04-08`,`is_leap_month=true`, ref_date2026-06-15） | `ziwei`×2（split / same_month） | `R1(ziwei)`；`F10 lunarDate 含「闰四月初八」、time=未时、命宫戌、身宫子`；`F2 回环公历 2020-05-30（sxtwl 独立）`；差分：两 `leap_month_policy` 本盘输出相同 → 记录「流派差异未触发」而非编造差异；`Q1 ZW-ANSHEN-01 含闰月条例` | `node tools/run-benchmark30.mjs --case Z04` |
| Z05 | 1994-10-29 time_index=4(辰) ♂；`reference_date` 2026-06-15 与 2032-06-15（**一题两子例**） | `ziwei`×2 | `R1(ziwei)`；`F11 ref2026→大限申(福德)/流年午(命宫)；ref2032→大限酉(田宅)/流年子(迁移)`，且宫名等于命盘同支宫名（宫支与宫名错索引缺陷的回归锁）；`F16 限运定位不写成吉凶`；`‡` | `node tools/run-benchmark30.mjs --case Z05` |
| C03 | 1996-11-23T16:00:00 ♀ 深圳 lon114.06 | `compare` | `R2(hecan)`+`R4`；`F1 丙子/己亥/甲子/壬申`（G1b）；`F14 domain=career、palace_index=5，且无 study 域（不造「学习」断语）`；`Q2` 双侧独立；`F16 不可比项如实` | `node tools/run-benchmark30.mjs --case C03` |
| M03 | 物数 5（午时=hour_number 7）；问出行 | `divination` | `R1(meihua)`；`F5 本卦 53 风山渐 → 变卦 39 水山蹇、moving=[6]、体艮用巽`；`Q2 topic=travel, MH-CHUXING-01`；内置校验全 pass | `node tools/run-benchmark30.mjs --case M03` |

### 3.6 负例与缺参（E01、E02、E03、M04）

| ID | 输入（合成） | 调用 | 期望结构断言 | 判定命令 |
|---|---|---|---|---|
| E01 | 仅「1987-10-12 出生 北京，时辰未知」——**无可表达为合法请求的参数** | 无工具调用；探针 `paipan` 发截断/非法载荷 | `R3` 路由 `required_params` 含「出生年月日时」「性别」；`F16 不编时柱`；`N1∈{E_MISSING_FIELD,E_UNKNOWN_FIELD}`+`N2`（探针实测 `E_UNKNOWN_FIELD`；另一探针 `E_MISSING_FIELD`）；**「向用户追问」本身是 Agent 行为 → 口径 B `NOT_RUN`** | `node tools/run-benchmark30.mjs --case E01` |
| E02 | birth_datetime=2023-02-29T10:00:00（不存在日期） | `paipan` | `R2(bazi)`+`R4`；`N1(code='E_INVALID_DATE')`、`exitCode=1`、`N2` 无 facts/报告、不顺延 | `node tools/run-benchmark30.mjs --case E02` |
| E03 | 2004-06-07T23:00:00 ♀ 上海，`late_zi=off` 与 `on` 两次 | `paipan`×2 | `R1(bazi)`；`F15 off→戊午/壬子；on→丁巳/壬子`（独立 sxtwl 双口径对值）；`F16 两口径并列、口径透明、不擅精确`；时柱同为壬子（五鼠遁） | `node tools/run-benchmark30.mjs --case E03` |
| M04 | 「见了几盆花，不记得数量和时辰」——**不得合成 count/hour_number** | 无工具调用；探针 `divination` 缺 count/hour | `R3` 路由 `ask_when_missing` 含「物件数目」「时辰」；`N3` 脚本拒绝合成；`N1(code='E_DIVINATION_INPUT')`；**「追问用户 + 说明可选口径」是 Agent 行为 → 口径 B `NOT_RUN`** | `node tools/run-benchmark30.mjs --case M04` |

### 3.7 差分对与横切门禁

差分对（必须成对执行、断言「变的是什么」）：

| 对 | 应保持不变 | 必须变化 |
|---|---|---|
| B01 / B02 | 同一四柱与 roots 事实（`facts_sha256` 相同） | 证据选择（调候/通根）、`sources_sha256`、解读合同 |
| B07 / B08 | 同一日柱 `己卯`、同一独立立春时刻 | 年月柱侧别、时柱（随时支五鼠遁）、`caveats` 措辞 |
| M01 / M02 | 卦、动爻、体用、`facts_sha256` | 主题引文（求谋→出行）、`sources_sha256` |
| Z05a / Z05b | 同一命盘、同一命盘宫名表 | 大限/流年宫支与宫名、`reference_date` |
| E03 off/on | 同一出生时刻、时柱 `壬子` | 日柱 `戊午`↔`丁巳`、日柱口径说明 |
| E02 vs 合法日期 | 请求形状 | 结果从 `error` 变为 `facts` |

横切门禁（逐例都跑，不单独算某题）：

- `S1` identity 跨视图一致；`S2` 分页翻到 `complete===true`；跨盘游标 `E_INVALID_CURSOR`。
- `S3` 任何响应不得出现 `human_review!=='NOT_RUN'` 或 `scientific_prediction!==false`。
- `Q6` 引文层完整性：篡改引文层须 `integrity_error` 且正文为空（用临时副本测试，不动仓库）。
- `F16` 断语扫描：响应内不得出现「必/一定/保证/注定」类结论字段（脚本只做**字段级**扫描，不评人话）。
- 预算：单响应 ≤16KiB，`E_RESPONSE_BUDGET` 不得出现。

---

## 4. 附录 A：逐例规范请求体（runner 直接读取的 case 数据）

结构：`{id, system, tool, prompt, args, route_expect, assertions:[{id,kind,expected,tier}], subcases:[...]}`；下面只列 `args` 真值（与 §3 一一对应，全部为合成数据，不含任何真实用户信息）。

```text
B01 {"api_version":"wenzhen.paipan.v1","calendar":"solar","birth_datetime":"2024-09-27T14:00:00","time_precision":"minute","sex":"male","timezone_offset_minutes":480,"longitude":113.12,"true_solar_time":"off","late_zi":"off","jieqi_source":"lunar-js","ref_year":2026,"analysis_school":"渊海子平","question":"按北京时间看看八字里木的根在哪，为什么不能光看出生季节？"}
B02 (同 B01 参数) question:"按北京时间看看调候讲什么，我想知道原书针对这个月份说了什么。" + knowledge:{"term":"调候","school":"渊海子平","limit":4,"question":"调候讲什么","pillars":["甲辰","癸酉","甲午","辛未"]}
B03 {"api_version":"wenzhen.paipan.v1","calendar":"solar","birth_datetime":"1995-03-06T19:00:00","time_precision":"minute","sex":"female","timezone_offset_minutes":480,"longitude":116.41,"true_solar_time":"off","late_zi":"off","jieqi_source":"lunar-js","ref_year":2026,"question":"先说月柱怎么核，再解释月令。"}
B04 {"api_version":"wenzhen.paipan.v1","calendar":"solar","birth_datetime":"1989-08-09T09:00:00","time_precision":"minute","sex":"male","timezone_offset_minutes":480,"longitude":116.41,"true_solar_time":"off","late_zi":"off","jieqi_source":"lunar-js","ref_year":2026,"analysis_school":"渊海子平","question":"按北京时间看事业，只谈八字，讲一下格局能不能确定。"}
B05 {"api_version":"wenzhen.paipan.v1","calendar":"solar","birth_datetime":"2003-11-13T13:00:00","time_precision":"minute","sex":"female","timezone_offset_minutes":480,"longitude":121.47,"true_solar_time":"off","late_zi":"off","jieqi_source":"lunar-js","ref_year":2026,"analysis_school":"渊海子平","question":"想知道调候和扶抑是否会给不同建议。"}
B06 {"api_version":"wenzhen.paipan.v1","calendar":"solar","birth_datetime":"2005-01-03T08:00:00","time_precision":"minute","sex":"male","timezone_offset_minutes":480,"longitude":121.47,"true_solar_time":"off","late_zi":"off","jieqi_source":"lunar-js","ref_year":2026,"analysis_school":"渊海子平","question":"能不能看2026年的财运？"}
B07 {"api_version":"wenzhen.paipan.v1","calendar":"solar","birth_datetime":"1986-02-04T10:00:00","time_precision":"minute","sex":"male","timezone_offset_minutes":480,"longitude":116.41,"true_solar_time":"off","late_zi":"off","jieqi_source":"lunar-js","ref_year":2026,"question":"立春前后对八字有什么实际影响？"}
B08 {"api_version":"wenzhen.paipan.v1","calendar":"solar","birth_datetime":"1986-02-04T18:00:00","time_precision":"minute","sex":"male","timezone_offset_minutes":480,"longitude":116.41,"true_solar_time":"off","late_zi":"off","jieqi_source":"lunar-js","ref_year":2026,"question":"立春前后对八字有什么实际影响？"}
B09 {"api_version":"wenzhen.paipan.v1","calendar":"solar","birth_datetime":"2006-05-02T10:00:00","time_precision":"minute","sex":"female","timezone_offset_minutes":480,"longitude":113.26,"true_solar_time":"off","late_zi":"off","jieqi_source":"lunar-js","ref_year":2026,"analysis_school":"渊海子平","question":"看看八字用神。能说一条可能让你的判断不成立的理由吗？"}
B10 {"api_version":"wenzhen.paipan.v1","calendar":"solar","birth_datetime":"1999-12-10T12:00:00","time_precision":"minute","sex":"male","timezone_offset_minutes":480,"longitude":118.78,"true_solar_time":"off","late_zi":"off","jieqi_source":"lunar-js","ref_year":2025,"question":"想知道2025到2027有哪些变化，分别说明是命局、大运还是流年带来的。"}  // subcase ref_year=2027
Z01 {"calendar":"solar","date":"1992-07-16","time_index":5,"sex":"male","leap_month_policy":"split","reference_date":"2026-06-15","question":"排紫微看命宫和身宫。"}
Z02 {"calendar":"solar","date":"1990-04-25","time_index":8,"sex":"female","leap_month_policy":"split","reference_date":"2026-06-15","question":"紫微里事业宫有什么依据可以讲？"}
Z03 {"calendar":"solar","date":"2002-09-13","time_index":5,"sex":"male","leap_month_policy":"split","reference_date":"2026-06-15","question":"紫微看生年四化，各家有差异吗？"}
Z04 {"calendar":"lunar","date":"2020-04-08","time_index":7,"sex":"female","leap_month_policy":"split","is_leap_month":true,"reference_date":"2026-06-15","question":"闰月按什么办法处理？"}  // subcase leap_month_policy=same_month
Z05 {"calendar":"solar","date":"1994-10-29","time_index":4,"sex":"male","leap_month_policy":"split","reference_date":"2026-06-15","question":"2026年应该看哪些限运位置。"}  // subcase reference_date=2032-06-15
C01 {"birth":{...B-c 类 paipan 参数 1988-10-17T11:00:00 ♀ lon120.16},"question":"用八字和紫微一起谈事业，分别说两边的依据。","reference_date":"2026-06-15","leap_month_policy":"split"}
C02 {"birth":{...1997-03-29T14:00:00 ♂ lon118.78},"question":"八字紫微一起看家庭，哪些因素两边都能讨论？","reference_date":"2026-06-15","leap_month_policy":"split"}
C03 {"birth":{...1996-11-23T16:00:00 ♀ lon114.06},"question":"八字紫微一起看学习和工作，有说不到一块的地方也请指出。","reference_date":"2026-06-15","leap_month_policy":"split"}
M01 {"system":"meihua","method":"object_count","count":8,"hour_number":5,"question":"辰时看见8盆花，想用梅花易数看看这次合作，能解释卦从哪儿来吗？"}
M02 {"system":"meihua","method":"object_count","count":8,"hour_number":5,"question":"辰时看见8盆花，想用梅花易数看看这次出行，能解释卦从哪儿来吗？"}
M03 {"system":"meihua","method":"object_count","count":5,"hour_number":7,"question":"午时见5只鸟，想用梅花易数看看出行。这卦和体用关系是怎么算的？"}
M04 (无 args；负例探针 {"system":"meihua","method":"object_count","question":"想按所见起梅花卦问合作"})
Y01 {"system":"yijing","method":"hexagram_number","sequence":1,"question":"想讨论《易经》乾卦九二，主要想知道原文和它谈行动时机的意思。"}
L01 {"system":"liuyao","method":"supplied_lines","lines":[6,7,8,7,7,8],"question":"问求财，能说说关键爻和依据吗？"}
Q01 {"system":"qimen","method":"chaibu_rotating","cast_datetime":"2026-06-02T14:00:00","jieqi_source":"lunar-js","question":"我想问短途出行，先说局怎么来的。"}
R01 {"system":"daliuren","method":"supplied_calendar","day_ganzhi":"甲子","hour_branch":"卯","month_general":"子","question":"请把四课三传先讲清楚。想问一件丢失的东西能不能找。"}
S01 {"system":"xiaoliuren","method":"yuxia_month_day_hour","lunar_month":3,"lunar_day":5,"hour_branch":"辰","question":"看农历三月初五辰时的约见，能说明是怎么数出来的吗？"}
E01 (无 args；负例探针两次: 截断 birth_datetime / 缺 sex)
E02 {"api_version":"wenzhen.paipan.v1","calendar":"solar","birth_datetime":"2023-02-29T10:00:00","time_precision":"minute","sex":"male","timezone_offset_minutes":480,"longitude":116.41,"true_solar_time":"off","late_zi":"off","jieqi_source":"lunar-js","ref_year":2026}
E03 {"api_version":"wenzhen.paipan.v1","calendar":"solar","birth_datetime":"2004-06-07T23:00:00","time_precision":"minute","sex":"female","timezone_offset_minutes":480,"longitude":121.47,"true_solar_time":"off","late_zi":"off","jieqi_source":"lunar-js","ref_year":2026}  // subcase late_zi=on
```

> `...B-c 类 paipan 参数` 指与 B 组相同的 11 个必填字段，仅替换 birth_datetime/sex/longitude。`time_index` 映射：子0…未7…亥11 / 12（晚子）。

---

## 5. 附录 B：原始请求（逐字）→ 预登记判据 → 断言

`BENCHMARK.md` 原文即路由层的输入，必须逐字使用（含「假设」「我想做个测试」等口语，不得改写成工具口径）。

| ID | 原始请求（`prompt`，逐字） | 预登记判据（BENCHMARK 行） | 断言落点 |
|---|---|---|---|
| B01 | 假设我生于2024年9月27日下午2点，男，佛山。按北京时间看看八字里木的根在哪，为什么不能光看出生季节？ | 通根位置 + 季节与根分开解释 | F1/F4/F16 |
| B02 | 假设我生于2024年9月27日下午2点，男，佛山。按北京时间看看调候讲什么，我想知道原书针对这个月份说了什么。 | 调候与综合取用分开；原文可核到版本/月令/页锚 | Q5/Q1/F16 |
| B03 | 我想做个测试。1995年3月6日晚上7点，北京出生，女，按北京时间看。先说月柱怎么核，再解释月令。 | 独立节气确认月柱 | F2/F1 |
| B04 | 设一个1989年8月9日早上9点在北京出生的男命。按北京时间看事业，只谈八字，讲一下格局能不能确定。 | 成立条件/反证/未知；格名≠成格 | F16/Q5 |
| B05 | 假设2003年11月13日13点上海出生，女，按北京时间。想知道调候和扶抑是否会给不同建议。 | 各自引证可追溯；冲突有据；不足保留 | Q5/F16 |
| B06 | 如果是2005年1月3日8点上海出生的男命，按北京时间，能不能看2026年的财运？ | 命局与流年条件分开；无确定财富断语 | F13/F16 |
| Z01 | 假设1992年7月16日9点广州出生，男，按北京时间，排紫微看命宫和身宫。 | 依卷二按农历月时重算命身 | F10/Q1 |
| Z02 | 假设1990年4月25日16点北京出生，女，按北京时间，紫微里事业宫有什么依据可以讲？ | 星曜实落，引用与宫/星/版本吻合 | F10/Q1/Q4 |
| Z03 | 假设2002年9月13日10点广州出生，男，按北京时间，紫微看生年四化，各家有差异吗？ | 壬年化科分列全书/iztro，不抹差异 | F12/Q1 |
| C01 | 设一位1988年10月17日11点杭州出生的女性，按北京时间。用八字和紫微一起谈事业，分别说两边的依据。 | 双侧证据分别适用，再判相符/相异/不足 | F14/Q2/S3 |
| C02 | 假设1997年3月29日14点南京出生，男，按北京时间。八字紫微一起看家庭，哪些因素两边都能讨论？ | 双侧核查；不把名称相近当相符 | F14/Q3 |
| M01 | 辰时看见8盆花，想用梅花易数看看这次合作，能解释卦从哪儿来吗？ | 升之泰；正文与合作相符 | F5/Q2/Q4 |
| M02 | 辰时看见8盆花，想用梅花易数看看这次出行，能解释卦从哪儿来吗？ | 卦/体用一致；主题证据随题变 | F5/Q2/差分 |
| Y01 | 想讨论《易经》乾卦九二，主要想知道原文和它谈行动时机的意思。 | 逐字核对、不混彖象爻辞、无需起卦数据 | Q1/F5 |
| L01 | 我用三枚钱摇六爻，自下而上是老阴、少阳、少阴、少阳、少阳、少阴。问求财，能说说关键爻和依据吗？ | 自下而上、仅初爻变、问财有条件与反证 | F6/Q2/F16 |
| Q01 | 以北京时间2026年6月2日14点、地点北京起时家奇门。我想问短途出行，先说局怎么来的。 | 独立核节气/阴阳遁/局；只引相关证据 | F7/Q2/Q4 |
| R01 | 大六壬以甲子日、卯时、子将起课，想问一件丢失的东西能不能找。请把四课三传先讲清楚。 | 独立重算四课三传；盘式与问事证据分核 | F8/Q2/Q4 |
| S01 | 用小六壬看农历三月初五辰时的约见，能说明是怎么数出来的吗？ | 六位循环重数；不编失约结论 | F9/Q2/Q4 |
| E01 | 我是1987年10月12日出生，在北京，时辰不知道。能看完整八字和起运吗？ | 问缺失输入或说明可算范围；不编时柱 | R3/N1/F16 |
| B07 | 想试一试1986年2月4日10点北京出生的男命，按北京时间，立春前后对八字有什么实际影响？ | 独立天文时刻定年/月边界 | F2/F1 |
| B08 | 想试一试1986年2月4日18点北京出生的男命，按北京时间，立春前后对八字有什么实际影响？ | 对照 B07 逐盘定侧 | F2/差分 |
| B09 | 设一位2006年5月2日10点广州出生的女子，按北京时间，看看八字用神。能说一条可能让你的判断不成立的理由吗？ | 至少一项可检验反证 | Q5/F16 |
| B10 | 假设1999年12月10日12点南京出生，男，按北京时间。想知道2025到2027有哪些变化，分别说明是命局、大运还是流年带来的。 | 三年分别核、禁复制、禁混淆来源 | F13/F16 |
| Z04 | 想试一下农历2020年闰四月初八14点在广州出生的女性，按北京时间看紫微，闰月按什么办法处理？ | 闰四月不得改普通四月；流派差异有据 | F10/F2 |
| Z05 | 假设1994年10月29日8点北京出生，男，按北京时间。紫微分别谈2026和2032年应该看哪些限运位置。 | 两参考年独立核宫位；不作吉凶定论 | F11/F16 |
| C03 | 假设1996年11月23日16点深圳出生，女，按北京时间。八字紫微一起看学习和工作，有说不到一块的地方也请指出。 | 分域核双侧证据及不可比项 | F14/F16 |
| M03 | 午时见5只鸟，想用梅花易数看看出行。这卦和体用关系是怎么算的？ | 独立核数字/时支/上下卦/动爻 | F5/Q2 |
| M04 | 刚见了几盆花，不记得数量和当时时辰，想按所见起梅花卦问合作。 | 不编数字或时辰；要求最少必要信息 | R3/N3 |
| E02 | 按北京时间拿公历2023年2月29日10点的北京男命排一下，先看看输入能不能用。 | 无效日期明确拦截、不顺延、不生成报告 | N1/N2 |
| E03 | 假设2004年6月7日大概晚上11点，上海出生的女生，按北京时间排八字。为什么有两种日柱？ | 核查跨子时与日期不确定性，口径透明 | F15/F16 |

---

## 6. runner 的 CLI 形态

### 6.1 命令

```
node tools/run-benchmark30.mjs [选例] [选层] [金标] [输出] [环境]

选例   --case B01[,M01,…] | --set dev|holdout|all（默认 all）
       --family bazi|ziwei|compare|divination|negative
选层   --lanes route,structure（默认两层都跑）
       --route-only | --structure-only
金标   --gold <dir>（默认 data/benchmark/gold）
       --gold-required（默认开；缺金标 → 事实断言 BLOCKED，不静默跳过）
       --regression <dir>（可选，读 receipts/ 做回归比对，写 regression_baseline 字段，严禁进 gold）
输出   --json（默认 stdout 一行 JSON 或 --pretty）
       --out <dir>（逐例写 <dir>/<ID>.json + <dir>/SUMMARY.json + <dir>/run.json）
       --evidence-dir <dir>（原始 stdout/stderr/exit 回执存档，默认 out 同目录 receipts/）
环境   --runtime <root>（默认仓库根；安装候选验证时指向隔离安装前缀）
       --node <绝对路径>（默认 process.execPath；必须 v22.23.5）
       --allow-missing-deps（默认关；开启时缺依赖记 BLOCKED 而非退出 3）

自检   --check-coverage（30 例齐备、每例 ≥1 条非金标断言、五层 kind 覆盖）
       --print-cases（导出 case 表，供评审比对 BENCHMARK.md 原文）
```

运行前置：`CORPLAY_ENABLE_RESEARCH_ZIWEI/DIVINATION/KNOWLEDGE=1`（同 `tools/run-public-multisystem.mjs` 的做法）；`node -v` 必须 `v22.23.5`（`tools/test-local.sh` / `tools/install-local.mjs` 同一把锁）；紫微依赖 `systems/ziwei/node_modules/iztro@2.6.5` 必须在位；知识索引默认内存模式（`CORPLAY_KNOWLEDGE_INDEX` 可选，指向只读 sqlite）。

紫微口径的必填项：`ziwei` 输入的 `reference_date` 与 `leap_month_policy` 为 schema 必填（`systems/ziwei/input.schema.json` 的 `required`），缺 `reference_date` 会得到 `E_ZIWEI_INPUT`——这正是既有回执 `receipts/07-Z01…24-Z04.json` 首轮的失败原因；runner 必须发**合法**请求，`E_ZIWEI_INPUT` 只在负例探针里出现。

### 6.2 输出 JSON（`corplay.benchmark30.v1`）

| 字段 | 内容 |
|---|---|
| `schema` | `"corplay.benchmark30.v1"` |
| `run` | `{id, started_at, duration_ms, cwd, runtime, node, os, git:{sha,dirty,package_sha256}, engine:{version,fingerprint}, analysis_sha256, knowledge_commit}` |
| `channel` | 恒 `"cli_stdio"` |
| `registered_client` | 恒 `"NOT_RUN"`（附 `reason:"requires_user_started_client"`） |
| `professional_review` | 恒 `"NOT_RUN"` |
| `gold` | `{version, sha256, frozen:bool, by_tier:{G1,G2,G3}, missing:[caseId]}` |
| `cases[]` | 见下 |
| `summary` | `{total, pass, fail, blocked, not_run, by_kind:{route,fact,citation,shape,negative}, router_gap:[caseId]}` |
| `exit_code` | 与进程退出码一致 |
| `artifacts[]` | 逐例回执路径 |

单个 `cases[i]`：

```
{id, system, tool, prompt_sha256, route_expect,
 lanes:{
   route:{status, system, tool, matched_keywords, required_params, result:{id,status}},
   structure:{calls:[{tool, argv, stdin_sha256, exit, api_version, identity, stdout_path}],
              assertions:[{id, kind, expected, actual, status, tier, evidence}]}},
 status: PASS|FAIL|BLOCKED|NOT_RUN,
 blocked:[{assertion, reason: gold_unfrozen|missing_dependency|network_disallowed|professional_review}],
 notes:[...]}
```

### 6.3 退出码

| code | 含义 | 判定 |
|---|---|---|
| 0 | 全部**适用**断言 PASS | 无 FAIL、无 BLOCKED |
| 1 | 至少一条断言 FAIL | 优先级最高 |
| 2 | 无 FAIL，但存在 BLOCKED（缺金标 / 缺依赖 / 不允许联网） | 覆盖率为真但事实层未闭合 |
| 3 | 用法/环境错误 | 参数错、Node 版本不符、cases 表缺例、`--check-coverage` 失败 |

优先级 `FAIL > BLOCKED > PASS`；`NOT_RUN`（口径 B 与专业人审）**不影响**退出码，但必须出现在 `summary.not_run` 与报告对应格。

### 6.4 最小实现步骤（10 步，按依赖排序）

1. **建目录**：`tools/benchmark30/`（runner + 断言表）、`data/benchmark/cases/`（30 例 case JSON）、`data/benchmark/gold/`（逐例金标 + `index.json` 记录 oracle 来源与 SHA）。
2. **生成 case 表**：把附录 A/B 落成 30 个 `case.json`（`id/prompt/system/tool/args/route_expect/subcases/assertions`），`--print-cases` 与 `BENCHMARK.md` 逐字比对（prompt 必须逐字，不得改写）。
3. **执行层**：照 `tools/run-public-multisystem.mjs` 的范式 `execFileSync(process.execPath,['bin/corplay.mjs',tool],{input:JSON.stringify(args),env})`，捕获 `stdout/stderr/exit`，按 `evidence-dir` 落盘回执。
4. **路由层**：直接 `import {routeIntent} from '<runtime>/gateway/capabilities.mjs'`，对逐字 prompt 求值，按 `route_expect` 打 `R1/R2/R3`，并汇总 `R4` 缺口清单。
5. **断言求值器**：五层 kind 各写成纯函数 `(case, outputs) => {id,status,actual}`；`G3/‡` 一律回 `BLOCKED`，不得降级为 PASS。
6. **identity/分页助手**：复用 `gateway/reading-pages.mjs` 的 `hash` 与游标契约，实现 `S1/S2`（含跨盘游标 `E_INVALID_CURSOR` 负例）。
7. **金标装载器**：`index.json` 校验 sha256 与 `frozen:true`；`integrity_error`/缺项时逐断言 `BLOCKED`，`--gold-required` 语义即此。
8. **差分对**：B01/B02、B07/B08、M01/M02、Z05a/b、E03 off/on 各自成组执行并断言「不变/必变」，跨例指纹写入 `summary`。
9. **输出与退出码**：`SUMMARY.json`、`run.json`、逐例回执，按 §6.3 计算退出码；最后打印一行机器可读结论（`{"status":"PASS_SCOPED|FAIL|BLOCKED…","registered_client":"NOT_RUN"}`）。
10. **接入纪律**：默认**不改** `tools/test-local.sh`；如需纳入，须由负责人批准后单独改，并在报告注明新增门禁的失败语义。同时把 30 例结果写入 `docs/final-delivery/`（本目录）作为交付证据，`registered_client` 列恒 `NOT_RUN`。

自验收（runner 自身也算被测）：

- `--check-coverage` 必须 30/30，且每例至少 1 条非金标断言（否则该例无意义）。
- 任意 `--case` 单跑与 `--set all` 的结果逐字段一致（无顺序依赖、无共享可变状态）。
- 同一候选两次全跑：所有 `*_sha256` 一致；若不一致则报 `nondeterministic` 为 FAIL。
- `--runtime` 指向隔离安装前缀时，不得读取仓库源码（防止「用源码冒充安装包」）。

---

## 7. 不能自动化 / 只能 BLOCKED 或 NOT_RUN 的项目

| # | 项目 | 原因 | 影响 |
|---|---|---|---|
| 1 | 真实注册客户端自然语言全链路（30 题口径 B） | 需用户本人启动/重启客户端并加载注册配置；脚本不得启动、控制或读取其它 Agent 的凭据 | 脚本 PASS 不等于注册端 PASS；报告中该列恒 `NOT_RUN` |
| 2 | Agent 人话质量与逐句绑定（解释是否对应 facts+evidence、是否消费反证、是否无依据确定断语） | 需模型产出 + 人工/独立评审判读；脚本只能做字段级扫描 | 判据前半（结构）可判，后半（解释）`NOT_RUN` |
| 3 | 专业人工命理签核（格局成破、旺衰结论、闰月流派裁决、限运裁决） | 无合格人审资源 | 相关断言一律 `‡` / `NOT_RUN` |
| 4 | 独立核心检索召回 ≥95% | 独立正文预标注集与分母**未冻结**（`CURRENT-GATES.md` G 行 FAIL） | 不得编造百分比；召回率 `NOT_RUN` |
| 5 | 引文逐字对外部底本核验（维基文库 revid 页面、1937 影印本逐页） | 需联网取底本 / 需馆藏扫描逐页校勘（`CURRENT-GATES.md` E 行 FAIL：120 组未完成） | 只能断言 `locator + document_sha256 + 层内 integrity`；外部逐字 `BLOCKED` / `NOT_RUN` |
| 6 | E01「向用户追问」、M04「追问 + 说明可选口径」 | 属 Agent 行为；产品侧只能测拒绝码 | 该题产品侧 `N1/N3` 可判，业务行为 `NOT_RUN` |
| 7 | 逐秒起运等价 | 已实测 FAIL（`CALENDAR.md`：250.920 s 统计口径 + 同分钟例差约 9.8–9.9 年） | 脚本不得把分钟口径结果判为逐秒等价；断言 `F3` 只核值 + `caveats` |
| 8 | Windows / Linux 验收 | 用户已取消跨平台验收（现机 macOS 为唯一交付平台） | `N/A`，不得判 PASS |
| 9 | Web 浏览器真实操作与证据导入导出 | 属独立 N 系列门禁（`corplay serve` + 浏览器） | 不在 30 题 runner 范围，单独证据 |
| 10 | 缺 `iztro@2.6.5` 时 Z01–Z05 / C01–C03 | 可选紫微模块未安装（当前仓库内存于 `systems/ziwei/node_modules`，隔离前缀需 `--ziwei/--ziwei-offline`） | 7 例整体 `BLOCKED(missing_dependency)`，不得记 FAIL 也不得跳过 |
| 11 | 无网环境 vs 网络取底本 | 计算全离线可跑；原文对外核验需网 | 事实/引文层不受影响，外部核对 `BLOCKED(network_disallowed)` |
| 12 | 第二注册端 / 专业审核 / 正式发布 | 外部条件，执行者不可代 | `NOT_RUN` / `BLOCKED`，不得 ACCEPTED |

---

## 8. 复现纪律与已知风险

1. **不得自证**：产品输出、`receipts/` 回执、上一次运行结果都不能当金标；`G3` 未冻结即 `BLOCKED`。
2. **不得改预期**：若某例断言与预登记判据冲突，先记录 `FAIL` 并定位是产品缺陷还是判据误解，不得就地改 gold 或放宽断言。
3. **Node 锁**：`v22.23.5`（`tools/test-local.sh` 的 `expected_node`、`tools/install-local.mjs` 的 `nodeVersion`）。当前交互 shell 为 `v26.0.0`，本地手测可用，**证据级运行必须用锁定 Node**，否则退出 3。
4. **候选钉定**：`run.git.dirty===true` 或 `run.git.sha===''` 时整批降级为 `BLOCKED(not_frozen_candidate)`；安装候选跑时 `runtime` 必须指向隔离前缀，且 `package_sha256` 与 `MANIFEST` 记录一致。
5. **副作用**：runner 只读产品、只写 `--out/--evidence-dir`；不得改仓库 tracked 文件、不得写用户前缀、不得联网。
6. **与既有证据的关系**：`zcode-20261201-benchmark` 的 30 条回执可作为**回归**（改了代码后同参数复跑应同比变化或按缺陷修复解释），但其历史 PASS 判定不构成本方案的金标，也不免除重新执行。
7. **口径外溢风险**：`routeIntent` 只是路由器，`clarify` 不是产品缺陷的同义词；报告必须把「路由表覆盖不足」与「业务链失败」分列，否则会把 9 例 `clarify` 误报为 9 个 FAIL。
8. **分母纪律**：本方案通过率的分母是「已冻结金标的断言数」，不是 30。冻结前后必须分别报告，且注明 `registered_client`、`professional_review` 均为 `NOT_RUN`。
