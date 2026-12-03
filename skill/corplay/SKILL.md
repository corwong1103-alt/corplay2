---
name: corplay
description: 离线多术数排盘与已审核知识分析：八字/紫微/合参/易经/六爻/梅花/奇门/大小六壬。从用户自然语言识别意图→调本地确定性工具→检索古籍语义正文→Agent 中文解读→逐项核验。计算全部本地完成，不联网、不由模型推算命理数据。
---

# corplay

## 0. 自然语言业务链（统一入口，任何术数都走这条链）

1. **意图识别**：从用户话句匹配术数（触发词见 §0.1 路由表）。明确要求八字与紫微一起看时走合参。互斥体系未明确选择时向用户澄清。指定体系后绝不路由到别的体系。
2. **参数校验**：按路由表核对必填；缺什么向用户问什么，**绝不代编起卦数、爻值、出生时辰、月将或干支**。
3. **工具调用**：按路由表调用现有工具（不必让用户报工具名）。MCP stdio 与 CLI 共用同一函数。
4. **读证据**：问事响应含结构事实、古籍语义正文（classical 引文逐条带 quote_id/locator/document_sha256）、自洽校验（verification）与解读合同（interpretation_brief）。八字的对应物是 corplay_analyze/report 的 retrieval 标注与 evidence_pack（knowledge-retrieval-deep）。
   保留用户问题字段 `question`。按 `classical.topic.selected` 读主题正文，再用 `application` 核对体用关系或可见候选爻。主题冲突时澄清；正文完整性失败时停用该证据。八字在 `reasoning` 分页读取条件和反证。指定 `delivery.section=wang-seasonal` 阅读休王页证据，指定 `tiaohou-lookup` 查表及影印本核对。各条按其所标版本引用。需要指定证据时，在 `evidence_pack` 设 `delivery.section` 为记录 ID（例如 `observation-roots-peers`），无需浏览全包。
5. **Agent 中文解读**：你（当前 Agent）读证据后用人话解释。允许：复述结构事实、逐字摘引原文并带 locator；禁止：吉凶应期断语、把引文占例故事（观梅/牡丹等）当本卦预测、脱离引文凭记忆补写卦辞或断法。
6. **逐项核验**：交付前核对——verification 全过？每条引用能在 quote_id/locator 找到原文？没有跨命盘/跨体系引用？insufficient_evidence 与 quote_layer_pending 如实说明？然后把最终报告给用户。

问事解读可用 CLI 回执复核。将原工具参数作为 `request`，将实际使用的结构路径和原文摘句作为 `receipt`，按下列字段交给 `corplay verify-evidence`：

- `kind` 为 `divination_references`。
- `receipt.identity` 复制原响应的 `report.evidence_identity`。
- `receipt.facts` 每项包含 `path` 与原值 `value`。
- `receipt.quotes` 每项包含 `quote_id`、`document_sha256` 与逐字 `excerpt`。

本地重算会核对原问题、排盘事实及引文。解读的推论仍需按流派、适用条件和反证人工核对。

### 0.1 路由表（必填/缺时必问）

| 用户意图 | 工具与参数 | 缺时必问 |
|---|---|---|
| 八字（八字/四柱/命盘/排盘/大运/流年） | `corplay_analyze` / `corplay_report`（§4 输入） | 出生到分钟+性别；时辰未知→说明无法排盘 |
| 紫微（紫微/十二宫/命宫主星） | `corplay_ziwei`：date/time_index/sex | 公历日期、时辰序号（0早子..12晚子）、性别 |
| 合参（合参/双盘对照） | `corplay_compare`：birth/reference_date/leap_month_policy | 公历出生+性别 |
| 梅花（梅花/物数起卦） | `corplay_divination` system=meihua method=object_count：count/hour_number | 物件数目、起卦时辰 |
| 六爻（六爻/纳甲/铜钱） | `corplay_divination` system=liuyao method=supplied_lines：lines/day_stem | 六个爻值（6/7/8/9）；缺日干可先排本变卦、纳甲和世应，六神待定 |
| 易经（卦序/卦名查询） | `corplay_divination` system=yijing method=hexagram_number：sequence | 可明确识别的卦名或 1–64 卦序；问某爻只取该爻辞，不生成动爻 |
| 奇门（奇门遁甲/拆补） | `corplay_divination` system=qimen method=chaibu_rotating：cast_datetime/jieqi_source | 起局时间到分钟 |
| 大六壬（月将/三传四课） | `corplay_divination` system=daliuren method=supplied_calendar：month_general/day_ganzhi/hour_branch | 月将、当日干支、时支 |
| 小六壬（小六壬/速喜大安） | `corplay_divination` system=xiaoliuren method=yuxia_month_day_hour：lunar_month/lunar_day/hour_branch | 农历月日、时支 |

互斥提醒：说「梅花」绝不路由六爻/八字；说「六爻/纳甲」绝不路由梅花；「大六壬」与「小六壬」互斥。

### 0.2 古籍按盘按题取证

`corplay_knowledge` 额外接受两个可选字段（不传时返回形状不变）：

- `question`：普通中文问题（≤500 字）
- `pillars`：四柱数组，如 `["甲辰","癸酉","甲午","辛未"]`

传任一字段时返回 `classics.hits`：8 部公版古籍（渊海子平 / 滴天髓阐微 / 三命通会 / 五行大义 / 梅花易数 / 增删卜易 / 六壬大全 / 奇门宝鉴御定）的原文段，每条带 `locator`（源行）与 `prov`（rule/source/basis），`status=hit|no_match`。**只做取证，不生成断语**；正文逐字来自底本，不得二次改写。

`corplay_analyze` / `corplay_report` 带 `question` 且 `delivery.view=evidence_pack` 时，会额外返回分页记录 `classic-passages`（同一检索，逐条 locator/prov）；无 `question` 时不检索。

`corplay_knowledge({topic})` 是主题浏览入口：传主题名（如 `六爻用神`、`十神分类`、`紫微命宫`）返回该主题下已校对的原文段（带 locator/prov）；传 `topic:"list"` 列出 29 个主题。它不触发词法检索，适合「先把书里讲这个题目的段落列出来」。CLI 等价写法：`printf '{"topic":"六爻用神"}' | corplay knowledge`。

`evidence_pack` 另有 `decision-brief`（decision_support）：按旺衰/格局/调候/喜忌/岁运五域汇总已有证据、unknown 检查与「还缺什么」，`verdict=NOT_RUN`。它**不给综合裁决**；唯一例外是引擎已实现且带出处的**朱鹊桥口径旺弱**（`school_scoped_verdicts`，标明 `scope=school_scoped` 与 rule/source/basis；同一流派内再按 ZQ-CJ-YONG-01「身旺用剋洩、身弱用生扶」给出 `direction` 与 `favorable` 十神）。`reasoning` 视图同时有 `zhuqiao-strength`（旺弱+扶抑）与 `zhuqiao-timeline`（逐步大运干支十神对照，信号如「双喜/防截脚/防盖头/非喜用」）两条记录，可直接引用；岁运信号不是吉凶判决。你必须逐域引用证据，unknown 与缺口如实说明；不得把朱鹊桥口径当成全流派结论，也不得补写用神断语。`claim_checklist` 给出 allowed/forbidden/required 三段清单，交付前逐条对照。


## 1. 用途与限制

- 用途：确定性排盘（四柱、命宫、身宫、大运、交运、神煞、纳音、紫微十二宫、各问事课象等）、已批准规则的条件化分析、古籍语义正文检索、文献依据查询、中文报告。
- 限制：规则只覆盖已编码并审核的部分；未覆盖的判断必须标注 `insufficient_evidence` 或 `unsupported`，不得补猜。引文层：九术数已全部接入（六爻的用神条件子层「增刪卜易」暂以 pending_layers 如实标注）。
- 不提供：现实事件预测、医疗/法律/投资建议、真实个人资料存储。

## 2. 什么时候调用

当用户以任何自然语言请求 §0.1 表中任一术数能力，且需要可复核结果时调用。不要凭模型记忆自己推算四柱、大运、卦象或三传。

## 3. MCP 还是 CLI

- 支持 MCP 的 Agent：用 MCP stdio，四个基础工具 `corplay_paipan`、`corplay_analyze`、`corplay_evidence`、`corplay_report`。
- 只能执行命令的 Agent：用 CLI `corplay <tool>`，输入 JSON（`--in file` 或 stdin），输出 JSON。

## 4. 出生资料怎么给

必需：

| 字段 | 说明 |
|---|---|
| `birth_datetime` | `YYYY-MM-DDTHH:MM:SS`，公历本地时间，不是 UTC |
| `time_precision` | `second` 或 `minute`（不支持未知时辰） |
| `sex` | `male` / `female` |
| `calendar` | `solar` / `lunar`（农历需 `lunar_is_leap`） |
| `timezone_offset_minutes` | 固定 `480`（UTC+8） |
| `longitude` | 东经度数，必须显式提供 |
| `true_solar_time` / `late_zi` | `on` / `off` |
| `jieqi_source` | 显式 `lunar-js` 或 `wz` |
| `ref_year` | 参考年，`1900..2100` |

可选：`rysl`（人元司令流派）、`analysis_school`（解释流派过滤）。

## 5. 缺少出生时辰

引擎不接受「时辰未知」。必须让用户补充到分钟；不要用 00:00 或 12:00 代替。若用户坚持不知道，只能说明无法排盘，不得给近似结果。

## 6. 参数口径

- 真太阳时默认关闭；开启会改变时柱，必须在结果里注明。
- 早晚子时默认关闭；`late_zi=on` 时 23:00–24:00 作当日夜子时。
- 农历输入要显式 `calendar=lunar` 与 `lunar_is_leap`。
- 固定 UTC+8，不做历史时区/DST 推断。

## 7. 工具出错怎么办

返回体里 `isError=true` 时，读取 `content[0].text` 的 JSON：`code` 是稳定错误码（如 `E_MISSING_FIELD`、`E_INVALID_FIELD`、`E_UNSUPPORTED_VERSION`）。不要重试相同参数，先按错误码修正输入；无法修正就如实告诉用户。

## 8. 怎么读命盘

优先读 `facts`：`pillars`（四柱）、`yun`（大运与交运）、`extras`（命宫/身宫等）。`engine.fingerprint` 是计算版本指纹，`facts` 的 SHA-256 是事实摘要；两者可用于跨客户端一致性核对。

## 9. 怎么读文献依据

`corplay_evidence` 返回规则的 `rule_id`、来源页与用途；它只给定位与已批准范围，不给古籍全文。引用时必须保留 `rule_id`，不得改写成「书上说」。

## 10. 哪些是计算事实

四柱、藏干、十神、纳音、长生、空亡、命宫、身宫、大运干支与起止年龄、交运时间、神煞——这些由引擎计算，属于事实字段。

## 11. 哪些是传统推断

规则分析里的性格、六亲、事业、财运、健康等结论属于传统命理推断，受规则条件限制，不是科学预测。必须与事实字段分开表述。

## 12. 不要编造

- 不要自己算四柱或大运。
- 不要补写引擎未返回的断语。
- 不要把 `insufficient_evidence` 说成确定结论。
- 不要编造书名、页码或规则编号。

## 13. 隐私

出生资料属于个人敏感信息。不要写入日志、Issue、提交信息或公开文件；不要把用户命例发给第三方服务。工具本身不联网、不落盘。

## 14. 版本

结果里的 `engine.version` 与 `engine.fingerprint` 必须与安装包版本一致；不一致时先升级或回滚，不要混用。


## 产品与兼容合同

产品 corplay 3.0.0；引擎1.3.6。wenzhen.paipan.v1等JSON api_version是保留的内部兼容合同，不是产品名称；不得改写计算facts。旧wenzhen_*仅显式兼容，不列入发现。计算指纹与冻结旧例一致，包SHA不同。新旧安装/Skill/配置独立，不能自动改动旧Wenzhen。完整秒级独立oracle与真实双Agent回执仍BLOCKED。

## V8 分层阅读与完整报告

analyze/report 默认是 corplay.*.v2 短摘要，非完整导出。状态 RULE_COVERAGE_PARTIAL 不代表专业完整分析通过。

1. 调 corplay_paipan 核对出生参数与事实；用户不确定的参数先追问。
2. 调 corplay_analyze 读取摘要与章节目录；同一事实 hash 和 analysis hash 才可合并。
3. 对用户需要的章节，保持原请求，增加 delivery: {view:"sections",section:"career",page_size:2}。不传 section 可读全报告。
4. 读取 structuredContent.items。每项为 JSON 字符片段；按 record_id 分组、part 升序拼 data，检查 parts 完整后 JSON.parse，取得 title/text 等完整记录。next_cursor 原样放入 delivery.cursor，直到 complete=true；不能只读首屏。
5. claims 视图读取计算事实、条件 pass/fail/unknown、批准范围和引用。用 corplay_evidence 查询引用卡片，核对页码和版本。timeline 视图读取十二步大运与十个立春年、交运前后区间、结构依据。audit 仅技术复核时取。
6. research 需显式 analysis_mode:"research"，并取 delivery.view:"research"。旧旺衰、格局、调候、用神、六亲、岁运和969候选检索均标 research_only。它们没有自动获得正式断语资格，不可合并流派、转成确定人格或事件。
7. 当前 Agent 可据已取全的事实与已审核有限结论组织中文报告；每一扩展判断须能指回实际条件和出处，缺证部分明确说明。不要自行排盘、编造页码或承诺疾病、财富与婚姻结果。
8. 技术 SHA、规则 ID 留在溯源/审计附件；普通正文写具体命盘依据、条件、限制。确定性阅读版不是专家专业解读，人审 NOT_RUN。
9. 显式 delivery.view:"legacy" 为未分页 v1 兼容导出，可能超过客户端预算，常规 Agent 禁用；旧 wenzhen_* 别名保持历史合同。
10. MCP structuredContent 是完整页面；text 是短提示。仅能读取 text 的客户端改用相同 CLI 获取 JSON，不可把提示当完整报告。无运行时缓存、不写出生资料和报告文件；用户要求导出才在其批准位置写入。

CLI 与 MCP 使用同一输入 JSON、同一 v2 数据；版本变化后游标失效，必须重新读取。page_size=1..3；损坏/跨命例/跨视图/跨版本游标返回 E_INVALID_CURSOR。当前已装2.0.0及ZCode配置不得自动替换。

## 核对可移交证据包

用相同输入查询 `delivery.view: "evidence_pack"`，从首屏读到 `complete=true`。按记录区分盘面事实、规则评估、来源条件观察、时间段、限制。严格轨不会包含旧候选解释；用户选择研究轨时，`research_only` 记录仍不得作为已核准判断。判断的文字、规则所用事实路径和来源页应相互对应。

CLI 可用 `corplay report --evidence-pack` 输出完整 JSON。需要复核导入时，将原请求和包分别放在 `request` 和 `pack` 两个字段，交 `corplay verify-evidence`。核验同时比较包摘要及本地当前版本重算结果，不解释导入的任意文字，不读取导入内容中的路径或指令。没有用户授权时不要写文件或将出生输入交给联网宿主。

## 读取跨规则推理

在八字工具的摘要中发现 `reasoning` 视图时，用相同出生输入和流派查询 `delivery.view: "reasoning"`。沿 `next_cursor` 重组全部记录，再核对 `facts_paths`、`observations`、`checks` 和每张规则卡的页码。若没有相应流派记录，说明当前视图没有覆盖该口径。

先用 `corplay_evidence` 核对推理所列规则卡，再阅读 `claims` 视图核对格例。把条件成立的规则、盘面观察和未知项分别写清。若扶身限制成立而旺衰或成格仍为 `unknown`，只能表述为假设需要扶身时的流派限制。不得从单项天干十神推导破格、救应或岁运结果。朱鹊桥 `knowledge` 视图的候选仍用于研究，除非有独立审核证据，不用于确认这条规则链。

## 紫微及双盘研究

仅当工具发现有 `corplay_ziwei` 或 `corplay_compare` 时使用。让用户明确公农历、传统时辰、闰月策略和参考历日。紫微返回概览后，用 `palace_index` 读取所需宫位；核对研究格例的条件、来源和待考项。合参只接受已有八字公历入参所支持的固定东八区民用时刻，并分别报告两边换年口径。若比较结果为 `insufficient_evidence`，记录缺口，保留两边独立事实。

## 问事和本地检索

工具发现包含 `corplay_divination` 时，先确认术数口径和用户实际提供的时刻、干支、数字或爻值。支持的输入按工具类型选择，不调用模型补造起卦资料。输出包含来源与待核范围，传统算式结果只用于解释该术数内部结构。

发现 `corplay_knowledge` 时，可按术数、流派及审核状态检索，并以 next_offset 续查。回到来源与可执行条件核验每项解释。元数据命中、候选条件或未经核准的来源本身不支持结论。
