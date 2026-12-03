# corplay｜WZ-MASTER-001｜完整分析与成品报告修复任务 V8.0

> 用户 2026-11-12 明确批准：重新由 Codex 执行，集中修复整个 corplay 工作的产品能力和质量问题。Codex 必须由用户本人在其客户端实际启动；本文件/Issue 创建不等于 Codex 已经启动。仅沿用 Issue #6、工程 PR #7、协调 PR #9，不另立项目、不擅自启动 ZCode/DSH/Claude Code，不修改它们的配置。

## 0. 首要产品定义与禁止事项

corplay 是「GitHub 可安装、离线计算的八字 Agent 工具」，MCP stdio 为主、CLI 为兼容、Skill 为说明。用户的核心期望是：可靠排盘、按指定传统命理体系完成可解释的本命/格局/旺衰/喜忌、事业财运婚恋子女六亲等主题分析、逐步大运和逐年流年、以已核来源为依据、用户能读懂的中文成品，不是堆规则 ID 与 SHA 的开发者审计报告。

**本轮目标是产品能力修复，不是重复刷安装 CI。** 保留已经交付的 corplay 2.0.0 候选、既有用户 Mac 的 ZCode 安装及配置、旧 Wenzhen 引擎与冻结参考事实；不得变动其历史包 SHA、覆盖旧报告、伪造已通过的精度/客户验收。用户未授权正式 Release、合并 PR、仓库公开、收费云部署、购买 API 或添加本地长期后台进程。

对传统命理的解释必须标明理论框架与证据边界，不能把不具科学可验证性的现实事件预测当成已被证明的事实。对于身体、健康、财务、婚姻等高影响主题，避免确定诊断、保证式承诺或虚构精确年份；可以呈现有依据的传统条件性解释与不确定性。

## 1. 开工前必须真实审计（写下基线，不准跳过）

- 仓库 corwong1103-alt/bazi-offline，工程 PR #7，原分支 codex/wz-master-001；协调仓 corwong1103-alt/wenzhen PR #9。最近已核源码/报告 HEAD e03c7938a0775c4989544adabf5ced54add53b66，ZCode 本机安装报告 docs/wz-master/ZCODE-V7-REPORT-2026-11-12.md；开始时重新读取 **实时 HEAD**、Issue 最后评论、AGENTS.md、工程 SOP V1.2、FINAL-AUDIT、产品规格 003/004/005、当前 candidate manifest。检查工作区未提交修改，不盲目 reset/overwrite。
- 逐文件定位并写「预期 → 当前实际 → 丢失信息 → 测试证据」差距矩阵：gateway/paipan.mjs、service.mjs、product.mjs、rule-evaluator.mjs、report-audit.mjs；src/index.js、src/read/*、src/out/*；docs/product/specs/003-brief/spec.md、004-reading-verification/spec.md、005-final-and-gates/spec.md；SKILL.md、MCP schemas、CLI。
- 已观察基线：gateway/paipan.mjs 将 cast 的 caliber 固定为 wenzhen；src/index.js 只有 caliber=zhuqiao 时进入 judgeStrength/fortuneList/retrieveAll 等计算分支，而 gateway 响应仅向外暴露限定 chart facts。gateway/service.mjs 的 analyze 仅使用26张批准卡的有限规则判定；report 主要拼接全盘、rule_evaluations、SHA、冲突矩阵、重复 markdown。旧 969 判据检索/模型写人话/七项成品验收并未完整进入新的 MCP 路线。
- ZCode 实测：paipan/evidence 可用，analyze/report 返回分别约82KB/108KB，ZCode 客户端约50,000 model-bytes 结果限制导致截断；真实 MCP 调用通过不等于完整报告可读。CLI 的 analyze/report status=partial 是真实边界，不得改名为 full。
- 两个外部发布 blocker 保留：two-real-agent-local-install 尚缺第二个用户启动的真实客户端；normalized-start-second-independent-oracle 尚缺完整起运秒级独立依据。不得编造通过。所有本次生成命例必须为**公开合成、不含用户实际出生信息**。
- 把旧版两份公开合成解读稿作为**反面复核材料而非绝对正确金标**，特别检验：地支藏干与“五行完全没有”的口径混淆，六亲定位混乱，未解释为何推出特定子女数量、疾病、财富和人生时间。不能因为文本有 [推断] 标签就判事实正确。

## 2. P0：修复「排盘事实 → 解释」断链，但不偷渡未经批准的规则

### 2.1 双轨明确，不能悄悄把旧推断当通过

- **已审严格轨**：26张批准卡 + 页级依据 + 精确范围授权 + 明确 condition_result/scope，缺前提就 insufficient_evidence，不能凭传统结论、词语相似、规则数量凑判断。
- **传统候选轨**：原引擎提供的 zhuqiao 旺衰/格局/调候/用神/十二步大运/十年流年、969条候选检索等。先审输入、来源、条件分支、冲突、限制、旧测试覆盖和版权；逐项判定 approved_for_reading / research_only / blocked。只有核验完整的事实和规则能进入正式断语，未审核的条目只作为研究候选或不进入。
- 给 Agent 用户可读的「本次所用流派／口径／来源状态／未能判断部分」，不默默把不同流派混成唯一答案。caliber、analysis_school、rysl 语义清晰且合同一致，避免向严格轨输入一个选择却实际算另一个。
- 原 cast() 的 reading 可能存在，但 gateway 不暴露，设计可兼容的分析输入与输出契约。保持 corplay_paipan 的冻结命盘事实不变；若新增字段、schema版本、显式分析模式或工具详情取回参数，更新输入与输出schema、version、文档及**正负回归**。避免无意破坏现有 Agent 连接及 legacy wenzhen.* 合同。
- 优先**复用已有可验证引擎和检索模块**，不重写大运/农历算法，不直接把数据卡数量从26扩到969宣称生产批准。

### 2.2 完成「综合判断的条件链」

- 针对有依据的传统判断，提供结构化链：input facts（含字段路径与计数口径）→ 规则/流派 → 所需前置条件 → 实际条件检查（pass/fail/unknown）→ 反证/排除条件 → conditional claim → source page/line/hash → certainty/status/limitations。
- 旺衰（令、地、势）、十神、格局、调候、喜忌、六亲、事业、财运、婚恋、子女以及大运/流年的**覆盖映射**应逐项写出；缺完整公式/资料/授权的维度不要从表面十神或数量推出完整断语。对不可交付的领域标 unsupported 或 insufficient_evidence 且解释原因，不拿模板填充十二板块。
- 时间分析必须把每一步/每个流年的实际干支、与本命结构关系和证据绑定；不得重复同一段与当前时间无关的话术；未具秒级独立 oracle 时仍显示不确定性。

## 3. P0：重建面向人的中文报告，而不是把审计日志隐藏一下

- 使用**事实层 / 条件结论层 / 自然语言成品层 / 审计层**明确分离，不能用单个函数同时塞完整 chart、26卡的检查、几百条来源和markdown给Agent。
- 正式用户报告至少有：命盘总览、可核验排盘要点、主要结构与证据级别、性格／父母／兄弟姐妹／感情／子女／事业／财运／健康话题各自的证据覆盖状态、大运流年重点、基于已支持依据的行动性建议、重要局限。**不要求每节必须输出判断；无依据明确缺口，不填套话。**
- 审计正文（rule_ids、sha、完整 rule_evaluations、候选覆盖索引）必须与普通阅读版分离，按需获取；普通用户无需阅读开发调试词、模拟口径/硬件指纹，也不应把“审计 PASS”当命理准确。
- 如果完整自然语言成品需要大模型来写：**保留本地 corplay 的确定性离线事实/证据层**，由用户当前已启动的 Agent 根据可审 brief 生成自然语言并对每项结论绑定证据；不要静默新增付费推理 API、联网模型或常驻服务，不使用模型自己重新排盘。若没有模型生成，则必须把 deterministic readable report 的覆盖能力和不足明确声明，不能称专业完整断语。
- 原 Spec 003/004 设计可作为候选，但旧 2-gram 重叠、关键字点名和 [推断] 形式检查无法证明结论真实。保留有效防线并加语义/事实审查，禁止用调低阈值、删除无依据句子或造两份模板当高质量达标。

## 4. P0：彻底修复大型 MCP 输出截断（不得删信息冒称完整）

- 默认 MCP corplay_analyze / corplay_report 必须返回**短、有效、完整的总结**，建议整个序列化 tool response 在 16 KiB 内（基于当前客户端 50K预算留充足冗余；如实验支持更适合上限，报告实际测量），包含 status、facts摘要/指纹、coverage、实际告警、next_section/cursor 等明确状态。
- 完整报告按「章节／字段投影／cursor分页／范围读取」经现有4工具的可选参数或明确定义的新子接口获取。优先减少工具数量，不能为了形式把完整 JSON 同时嵌入 text 和 structuredContent 再翻倍；遵守当前 MCP 协议兼容要求。必须支持逐段验证无重/无漏、同一输入版本/同一事实hash、非法或过期cursor拒绝、尾页明确 complete。若使用本地缓存/文件，仅在用户授权的私有路径、短期、明确删除策略与无隐私日志；可优先无状态重算+稳定cursor。
- 对「全量输出」提供明确使用方式，可由用户明确要求才导出文件或逐页读取；不得默认将原始出生资料、无脱敏长期报告写入 GitHub/日志。过长结果应显示 truncated=false/true 与下一步可取回信息，不能在客户端无声丢失。
- 真实 ZCode 预算约50K；验收前必须用模拟更低预算（例如 16KB）验证默认不被截断，并在一位**用户已经启动的**实际客户端中复验。不得擅自启动 ZCode 或其他 Agent；Codex 可做 SDK 子进程测试但需标 SIMULATED，不能拿来冒称双客户端 PASS。

## 5. P0：真正检验解读质量（新增针对内容的独立门禁）

- 建立**公开合成命例**的可维护报告质量基准，至少覆盖不同性别、早晚子时/节气边界、不同流派、旺衰/格局候选、完全缺证据、冲突流派、胎元等可选项、已知日期边界，且不拿旧的“可能错误成品”直接做真值金标。
- 事实一致性是**机器硬门禁**：四柱/十神/藏干/性别/年份/运程/时间口径/计算字段必须与当前冻结事实吻合；每条引用有真实来源、适用条件与实际证据，缺失前提不出正向论断；禁止“看似有依据实则挂错引用”、把藏干漏算成完全不存在、与请求流派不符的跨系结论。
- 命理传统推断不是经科学证实的现实预测。人工 rubric 检查「结构与传统规则一致、引用与条件一致、是否承认反证、是否读得懂、是否有时间维度、是否避免空话」，不要用“应验率”或现实人生断言作为工程 PASS。敏感人生事实不得从虚构命例中杜撰。
- **形式门禁与内容门禁分开**：旧12/12与7/7保留，但给新评估至少四维：结构事实准确、证据忠实、命理条件连贯、中文可读性。凡未知/无证据/跨源矛盾必须显性保留，不能算 supported。提供至少10类故意错误的负例（错四柱、错性别、漏藏干、假来源、真实来源挂错断语、互斥流派混写、把 unknown 当 pass、假精确时间、健康诊断保证、模版空话、长输出截断等），确保评估真的能把坏报告判FAIL。
- AI-as-judge（Promptfoo/Ragas等）仅作为**可选**辅助；用户未批准付费 API 时不得依赖外部收费评估；先做零成本确定性检查 + 小规模专家/用户人工复核材料。自动分数不能等于独立专业验收。若自动判据本身截断导致假阳性/假阴性，必须 FAIL/NOT_RUN，不得默认 PASS。
- 同一批命例对比 V7 与 V8：按机器字段、报告章节、证据可核性、有效句/ unsupported数量、字节和读取次数给出 before/after；真实错误必须保留 RED 证据。不能仅凭文章更长就判质量提升。

## 6. P1：真实 Agent 协作与 Skill 交互

- Skill 指导当前 Agent：先获取四柱事实与状态、按领域/来源检索、取得每条可用证据、最后按用户需要合成结构化或人话报告；未取得的页面不得编造；能对话追问不确定的时辰/时区而不是擅自默认。
- 保留 corplay_paipan / corplay_analyze / corplay_evidence / corplay_report 四个正式工具名和独立离线 CLI；功能扩展须有兼容/迁移和版本声明，能运行旧公开合成案例。不要无必要加入八个相近工具。
- 当前 Mac 安装的 corplay2.0.0 / ZCode 配置完整保护。开发与大规模负例在 GitHub Actions 隔离 runner；产品候选另行构建、冻结新的 source commit/hash/版本，不覆盖 2.0.0 已冻结候选或复用相同名字造成 hash 混乱。
- **用户控制 Agent 调度**：用户已选择 Codex，但只有用户实际启动后才可写 primary_agent=Codex；Codex 不自动调用/切换 ZCode/Claude/DSH。Codex 本身真实 MCP 客户端验收必须有独立实际交互证据，SDK或进程测试不算第二真实客户端；没有证据继续 BLOCKED。

## 7. P1：外部调研与取舍（必须记录来源和适用性）

Codex 开工前从 GitHub / X / Reddit 查找可复现案例与现成方案，优先官方协议和工程文档、原始 Issue/PR，社区帖子仅作线索，不当规范。不能因找不到可靠 X 来源而捏造 X 帖子。

已检索、供进一步核验的起点：

1. MCP 官方规范： https://github.com/modelcontextprotocol/modelcontextprotocol/blob/main/docs/specification/2026-07-28/server/tools.mdx （structuredContent、outputSchema、resource_link和兼容性；注意 tool list 分页与工具输出分页并非同一机制）
2. MCP Client Best Practices： https://github.com/modelcontextprotocol/modelcontextprotocol/blob/main/docs/docs/2026-07-28/develop/clients/client-best-practices.mdx （progressive discovery / programmatic tool calling）
3. Anthropic 工具输出工程文章： https://www.anthropic.com/engineering/writing-tools-for-agents （分页、范围过滤、限制大结果）
4. MCP 响应过大 Issue： https://github.com/modelcontextprotocol/modelcontextprotocol/issues/2210 （客户端上下文溢出风险的真实报告）
5. Promptfoo RAG / agent evaluation： https://github.com/promptfoo/promptfoo/blob/main/site/docs/getting-started.md 和 https://github.com/promptfoo/promptfoo/blob/main/site/docs/configuration/expected-outputs/index.md （证据忠实度等评测，收费/不确定性需核实）
6. 提防自动评测器误判的真实 Issue： https://github.com/promptfoo/promptfoo/issues/9978
7. Reddit 匿名经验（非权威）： https://www.reddit.com/r/Rag/comments/1un4q5y/rag_faithfulness/ （裁判只看到截断证据导致错误判断）； https://www.reddit.com/r/Rag/comments/1unz46r/my_rag_bot_started_hallucinating_after_a_prompt/ （生成器内容变差但工程正常）。
8. X：对 MCP 大输出、RAG citation eval、分层报告进行针对性检索，只有找到可核验具体链接/代码时才列入报告；找不到就写 NOT_VERIFIED，不硬凑数量。

在工程报告记录：每来源 URL/日期/原问题/可迁移方案/潜在代价/拒绝理由；不要引入大型第三方运行依赖、付费 API 或重新搭云端。

## 8. 本轮验收和 DoD

- P0 首先交付**完整差距复盘与可运行基线**，包括确切的 V7 输出与上述原因；以后每次修改有 RED→GREEN 证据，不得把“检查运行 PASS”当产品成功。
- corplay_paipan 的冻结命盘事实、旧12/12、7/7、52/52、144/144相关适用门禁不得回归；原有两个 BLOCKED 不得假通过。
- MCP 与 CLI 的同输入同指定模式输出一致、schema/版本/错误/离线/隐私等负例通过；新功能的详细命理判断须明确标记 approved / research_only / insufficient_evidence，杜绝从未核数据推出确定人生预测。
- 可复核的普通用户报告不以规则日志填充，能准确输出已经得到支撑的本命要点、领域覆盖、带时间信息的运程重点；无支持则明说。深度应由**被证实有效的证据链**决定，不能仅按篇幅/章节数判 PASS。
- 默认 MCP 输出实测不超约16KiB且无不可见截断，分段/分页可完整取回，字段/引用/事实哈希不丢，工具连续调用、错误cursor、临时资料清理测试通过。
- 新质量基准对坏例有效拒绝，有零成本可复跑的 CI 与少量人工审查清单。没有使用未经批准的真实私人命例。
- 在三个干净OS可运行的情况下验证新版可安装候选；如某OS有真实阻塞标记 NOT_RUN/FAIL，不虚报。冻结 source/hash/artifact URL，更新 Agent 安装入口与报告，旧2.0.0/runtime及ZCode配置不动。
- 项目进度要按真实能力标记，如：ENGINE_PASS / RULE_COVERAGE_PARTIAL / READABLE_REPORT_PASS_SCOPED / CLIENT_LARGE_OUTPUT_PASS / FINAL_ACCEPTANCE_BLOCKED。不能在仍无综合判断证据时宣称“全维度专业命理报告已完成”。

## 9. 自动报告、磁盘与 Agent 额度（强制）

- 所有工程成果在既有 GitHub Issue #6 / PR #7 / 协调 PR #9。每次结束无论完成、失败、额度不足，必须**自动**提交详细工程报告：精确源码SHA和候选包SHA、文件清单、缺陷复现/根因、已试方案与取舍、正/负测试、真实输出样本、人工评审状态、未完成、外部文献调研和安全/版权风险；更新 FINAL-AUDIT、A-H、.handoff/LATEST.md，GitHub回读证据存在、Issue 留完整回执。
- 用户 Mac 有限空间，不在本机长期克隆仓、堆 node_modules/样本/缓存；优先隔离GitHub Actions，所有临时只删除**本任务自己创建且已确认不需要**的文件，不删原项目、用户资料、旧Wenzhen/corplay、ZCode运行时与备份。不得发布真实出生信息或凭据，磁盘审计无法实际读就写 NOT_VERIFIED。
- Codex 额度必须以实际可读值计，未知写 QUOTA_UNKNOWN。≤20%提前 GitHub checkpoint；≤15%停止新增开发/非必要测试，只做完整报告/安全交接/远端核验后停工。不可自行切换或启动别的 Agent。
- GitHub Issue 发布新任务**不代表 Codex 已执行**。Codex 实际接令后在 Issue 留接管回执，再直接完成有权限的工程修复，避免反复写后续任务书。

**用户最重要的验收问题：corplay 现在是否能产生与原产品目标相符、基于真实命盘事实和经过条件校验的深度中文分析，而不是只有工程成功的基础排盘/技术审计？必须以对照的真实输出和证据回答。**
