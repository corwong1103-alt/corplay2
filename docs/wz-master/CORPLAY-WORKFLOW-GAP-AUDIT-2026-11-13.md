# corplay 工作流断层专项审查｜2026-11-13

结论：**REWORK_REQUIRED（工作流未贯通）**。排盘已可运行；默认 MCP 路径没有完成“按命盘检索古籍依据 → 将依据交给当前 Agent 作条件性分析 → 形成可追溯的人话解释”。这不是必须先完成全部旺衰/格局程序才能解决的问题。本轮只做源码审查与公开合成命例诊断，没有修改产品运行代码、候选包或用户客户端配置。

## 1. 审查身份与方法

- 主任务 WZ-MASTER-001 / Issue #6；工程 PR #7，分支 codex/wz-master-001。
- 实时核对的工程 HEAD：`82a03f1683b17f962022d35d307c6236a88b16b2`；产品3.0.0，引擎1.3.6。
- 知识库锁：bazi-knowledge-base / 7f380123ae9ab92e002347bfdaca406c07c9d0b9；古籍语料锁：wenzhen-classics-corpus / 8aa712eefee69d635533bde233618cb8a938cad6。
- 读取实际入口、调用链、检索器、知识库正文、工具 schema、Agent 指引、报告 renderer 和验收代码；没有以旧报告自述代替源码证据。
- 云端临时目录物化98份必要源码/数据，逐份以 Git blob SHA-1 核对：98/98一致。JSON末尾换行差异已按源blob核对恢复，再运行诊断。
- Node v24.22.1；使用 Node Inspector precise coverage 检查 retrieveAll/retrieveFor 的实际调用；使用同一公开合成请求核对默认、research、直接检索及 evidence 输出。
- 可复跑脚本：[workflow-probe.mjs](evidence/workflow-audit-2026-11-13/workflow-probe.mjs)；[实际结果](evidence/workflow-audit-2026-11-13/result.json)。这是源码级诊断，不冒充真实 Codex/ZCode MCP 客户端或独立命理专家验收。没有访问运行中的知识库服务，知识库接口能力仅经源码确认。

## 2. 原设计和当前实现发生了偏移

原有 [Spec003](https://github.com/corwong1103-alt/bazi-offline/blob/82a03f1683b17f962022d35d307c6236a88b16b2/docs/product/specs/003-brief/spec.md#L11) 与 [render-brief.js](https://github.com/corwong1103-alt/bazi-offline/blob/82a03f1683b17f962022d35d307c6236a88b16b2/src/out/render-brief.js#L1) 明确分工：代码计算确定关系，古籍提供候选，模型结合条件作判断；brief是给模型的输入，不是成品。[Spec004](https://github.com/corwong1103-alt/bazi-offline/blob/82a03f1683b17f962022d35d307c6236a88b16b2/docs/product/specs/004-reading-verification/spec.md#L11) 明列“出包 → 模型写人话 → 验收”；[render-final.js](https://github.com/corwong1103-alt/bazi-offline/blob/82a03f1683b17f962022d35d307c6236a88b16b2/src/out/render-final.js#L1) 接受外部写好的解读正文。

新版默认 MCP 却变成：排盘 → 26张注册卡的确定性判定 → 固定章节文本 → 分页。报告正文并不是消费知识库检索结果后生成的分析。研究模式可以取回旧候选，但与默认章节是两条分离的支路。

## 3. 按工作流逐段定位

| 环节 | 当前源码与实测 | 判断 |
|---|---|---|
| 排盘 | gateway/paipan.mjs正常返回四柱、十神、藏干、运程等facts | 已连接 |
| 由命盘生成知识检索 | 默认只运行26卡evaluateRules；没有调用retrieveAll，也没有面向知识库的主题查询 | **首个核心断点** |
| 取回原文与上下文 | evidence只接受rule_ids/corpus_ids；返回锁文件元数据，不返回规则卡正文；古籍只3个导航项 | **依据内容断点** |
| 条件分析交给Agent | 旧候选被放research支路；现行指引主要允许组织已审核有限结论，没有完成候选阅读、适用核验、补检索、综合解释的流程 | **分析交接断点** |
| 人话成品 | 16节由reading.mjs直接拼接；research结果不参与章节生成 | **成品消费断点** |
| 工作流验收 | 当前验证结构、分页、有限规则、引用范围；没有证明默认入口完成“取回知识 → 使用知识 → 得出解释” | 缺少针对断层的端到端验收 |

### F1｜P0：默认入口把既有候选检索关在了另一条分支

证据：

1. [gateway/paipan.mjs:72](https://github.com/corwong1103-alt/bazi-offline/blob/82a03f1683b17f962022d35d307c6236a88b16b2/gateway/paipan.mjs#L72)把caliber固定为wenzhen。
2. [src/index.js:430](https://github.com/corwong1103-alt/bazi-offline/blob/82a03f1683b17f962022d35d307c6236a88b16b2/src/index.js#L430)只在zhuqiao时计算preStrength；[446–452附近](https://github.com/corwong1103-alt/bazi-offline/blob/82a03f1683b17f962022d35d307c6236a88b16b2/src/index.js#L446)又把retrieveAll放在preStrength.ok与fortune/analysis/life共用的分支里。默认因此得到reading.brief=null。
3. [gateway/paipan.mjs:93](https://github.com/corwong1103-alt/bazi-offline/blob/82a03f1683b17f962022d35d307c6236a88b16b2/gateway/paipan.mjs#L93)只输出facts投影，未输出旧reading。
4. [gateway/reading.mjs:32](https://github.com/corwong1103-alt/bazi-offline/blob/82a03f1683b17f962022d35d307c6236a88b16b2/gateway/reading.mjs#L32)调用的仍是旧26卡分析；只有[63行的research分支](https://github.com/corwong1103-alt/bazi-offline/blob/82a03f1683b17f962022d35d307c6236a88b16b2/gateway/reading.mjs#L63)重新cast为zhuqiao，才能取回旧brief。

**实测**：默认corplay_analyze的retrieveAll调用为0；research摘要调用retrieveAll一次，取得本命匹配692、入选80、大运12步、流年10年。

关键纠正：[retrieveAll本身](https://github.com/corwong1103-alt/bazi-offline/blob/82a03f1683b17f962022d35d307c6236a88b16b2/src/read/retrieve.js#L307)并不要求先得到完整旺衰。用默认wenzhen命盘，直接传strength=null、fortune=null，仍ok=true，本命匹配620、入选80。此时依赖旺衰标签的记录会被过滤，不能把620条解释为620条已适用判断；它仍证明可先检索不依赖该前提的候选。**应将检索编排与旺衰/吉凶评分解耦，而非把全部知识访问挂在某个流派的旺衰成功条件下。**

不建议只把caliber硬改zhuqiao：这会把研究公式和流派选择一起带进主流程，仍未解决原文取回与Agent解释交接。

### F2｜P0：evidence是“已知ID查元数据”，不是知识检索与原文读取

[gateway/service.mjs:10](https://github.com/corwong1103-alt/bazi-offline/blob/82a03f1683b17f962022d35d307c6236a88b16b2/gateway/service.mjs#L10)的输入schema只允许rule_ids或corpus_ids，additionalProperties=false。工具没有question、topics、命盘特征、候选key的查询/正文读取能力。

同一实际调用：

- corplay_evidence({rule_ids:[BZ-RULE-000022]})没有body、quote、判断步骤与必要原文，只有标题、条件、页码、SHA等元数据。
- corpus_ids返回导航，没有正文。
- 传question/topics/chart，抛E_SCHEMA。

知识内容不是不存在：直接读取锁定知识库中的BZ-RULE-000022，可见通俗结论、判断步骤、适用/不适用条件、原文摘录和页码，blob与锁定card_blob_sha一致。corplay只是没有把这些内容交给调用方。古籍章节正文在语料仓也存在，但runtime corpus-lock只封装3条metadata_navigation_only。

知识库仓的[server/app/main.py](https://github.com/corwong1103-alt/bazi-knowledge-base/blob/7f380123ae9ab92e002347bfdaca406c07c9d0b9/server/app/main.py#L224)已有POST /v1/retrieve与GET /v1/rules/{rule_id}代码；检索结果含body，单卡接口可读正文。但corplay未调用或复用这条通路。**未验证这些服务正在部署运行，也不建议为此新增收费云服务**；当前产品可采用离线知识快照及本地检索适配。已有服务的检索质量也不能仅凭存在接口判定合格。

### F3｜P0：research拿到了候选，但报告没有消费

[gateway/reading.mjs:38–61附近](https://github.com/corwong1103-alt/bazi-offline/blob/82a03f1683b17f962022d35d307c6236a88b16b2/gateway/reading.mjs#L38)先拼好固定sections；[63–68附近](https://github.com/corwong1103-alt/bazi-offline/blob/82a03f1683b17f962022d35d307c6236a88b16b2/gateway/reading.mjs#L63)才另建research数组；返回时二者独立。[reading-export.mjs:15](https://github.com/corwong1103-alt/bazi-offline/blob/82a03f1683b17f962022d35d307c6236a88b16b2/gateway/reading-export.mjs#L15)只把sections拼成Markdown。

**实测：同一命例strict与research的16节正文逐字相同。** research有692条候选匹配，并不使事业、财运或旺衰章节产生任何基于这些候选的分析。这是结果未传递，不能概括为“检索器坏了”。

### F4｜P0：新Agent指引没有延续原有“候选 → 条件分析 → 人话”的职责

[现行Skill](https://github.com/corwong1103-alt/bazi-offline/blob/82a03f1683b17f962022d35d307c6236a88b16b2/skill/corplay/SKILL.md#L66)要求不补写引擎未返回的断语；V8段又主要引导读取固定sections、claims、有限已审结论，旧候选只能显式research读取。缺少清楚的操作契约：如何从命盘确定主题、取回候选全文、核验正反条件、条件未知时继续检索、由当前Agent形成有引用的条件性解释。

“不能编造”应该继续保留；但“尚未写成机器评价器”不能自动等同“Agent不能阅读原文并分析适用条件”。应区分：原文是否可靠、资料是否可用、规则是否已程序化、当前命盘是否满足条件。不是把969条一键升级成正式断语，也不是只准26条确定性结论。

### F5｜验收遗漏：测到了报告壳和研究取回，没有测到知识驱动的解释

[tools/v8-report.test.mjs](https://github.com/corwong1103-alt/bazi-offline/blob/82a03f1683b17f962022d35d307c6236a88b16b2/tools/v8-report.test.mjs#L79)对research主要断言旧记录存在与research_only状态；正文检查着重事实、章节、分页、有限已审claim等。没有断言“默认任务实际检索了对应原文、正文采用了该原文、替换/缺失该证据时对应解释会变化”。

因此已有CI通过与本轮断层同时存在。新增验收应直接覆盖此用户任务，不用再以安装通过、文章有16节或完整起运秒复核代替工作流是否接通。

## 4. 本次可复现结果

公开合成请求：2020-06-15 12:30:00，male，固定UTC+08，真太阳时off，晚子off，ref_year=2026。

| 诊断 | 结果 |
|---|---|
| 默认wenzhen cast | strength=null；brief=null |
| 默认corplay_analyze | retrieveAll调用0；只提供sections/claims/timeline/audit |
| research corplay_analyze | retrieveAll调用1；本命692匹配、80入选；12步运、10流年 |
| 直接retrieveAll(chart,null,null) | ok=true；本命620匹配、80入选；不含运年检索 |
| strict/research报告正文 | 16节逐字相同 |
| evidence按已知规则ID查 | 元数据有；body/quote无 |
| evidence按主题/问题查 | E_SCHEMA |
| 锁定知识卡正文 | 在知识库中可读取，与card_blob_sha一致 |

这些数字是候选匹配统计，不是判断正确率、已审核条数或专业解读通过率。

## 5. 需要修复的最短路径

1. 保持现有排盘facts与算法，直接从facts生成按流派、领域和运年组织的检索输入。未知旺衰只影响对应候选条件，不关闭全部检索。
2. 让现有工具提供候选查询与原文按ID读取；可扩展evidence/analyze的显式action或投影，不以增加大量工具为目标。输出原文、上下文、页/行、来源版本、适用和排除条件、匹配理由及未知前提。
3. 复用969条检索模块与知识卡内容，但保留各自来源等级和流派。旧retrieve候选投影尚会舍弃顶层exceptions/conflicts等字段，需要在新的证据包中补回；不能仅把当前精选says当完整原文。
4. 当前用户已启动的Agent读取证据包，逐主题作条件性分析；需要更多资料就补检索。排盘仍由本地引擎完成，不新增付费模型API，不自动启动其他Agent。
5. 用户报告消费这份分析结果；计算事实、引用依据、Agent判断和局限有明确对应。固定盘面模板只能作为基础展示，不能充当完成了解读。
6. 先以一个公开合成命例证明默认任务跑完上述链路，再增加另一种盘面作针对性检查。验收要能证明：确实检索、取到正文、实际用于解释、错引/缺证会被发现；候选有争议时局部保留未知，其他主题继续。

可先选本次已确认存在正文与页码的已批准知识卡，打通最小完整链路；**无需先批准全部969条，也无需先实现全部古籍规则的机器判断**。然后再扩大知识与命例覆盖。

## 6. 交接与边界

- 审查结论REWORK_REQUIRED，工作流修复优先；旧候选、冻结事实、安装与历史CI结果保持原有身份。
- 起运独立参考、真实客户端和人工专业质量等既有边界仍保留，但它们不解释本次断层，也不是打通知识检索与解释的前置条件。
- 本轮无运行代码修改、无Release/Tag/合并、无客户端配置更改、无其他Agent启动。实际客户端验收NOT_RUN；专业正确性验收NOT_RUN；额度QUOTA_UNKNOWN。
- 下一所有者：用户/ChatGPT统筹；仅用户本人启动工程执行者后才接续同一WZ-MASTER-001。本报告不等于已启动Codex，也不等于修复已完成。
