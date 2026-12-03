# corplay V8｜WZ-MASTER-001 最终工程报告

状态：REVIEW_REQUIRED / PARTIAL；提交 ChatGPT 整体审查，不是 ACCEPTED，不合并PR、不发正式Release。
首要问题的回答：已修复“MCP只回有限规则/技术审计、长结果截断”的工程链路，交付可读中文盘面与条件复核、完整分页与研究隔离。仍不能宣称达到全维度专业命理报告：旺衰、调候、喜忌与人生领域综合判断的大部分规则缺完整审核和条件评价器。

## 1. 身份与历史保护

- 唯一任务：Issue #6；工程PR #7；协调PR #9。用户实际启动Codex，未启动任何其他Agent。
- 起点工程 b91c7df9d42611002acc2c1be3716dc1f0aac2e1；协调6c40bde26e6b36c8b3d159911438b792e22fd753。
- 产品3.0.0；engine1.3.6；paipan/wenzhen旧合同与正确历法不改；analyze/report默认v2为显式breaking升级，legacy可兼容但不保证小页。
- 原corplay2.0.0、旧Wenzhen包/源码/报告/用户ZCode运行时及配置保留。新候选独立元数据CORPLAY-V8-CANDIDATE.json，不覆盖CORPLAY-CANDIDATE.json。
- 本报告的测试源码/冻结包与后续审计文档提交分开记录；不能拿最终元数据HEAD伪装成已执行CI的源码SHA。

## 2. 审计、RED与根因

详见CORPLAY-V8-AUDIT.md逐模块差距矩阵。
真实RED提交490b280fdfeb50d435114f26a7a6765e2178b85e；CI https://github.com/corwong1103-alt/bazi-offline/actions/runs/43252390791 预期exit1，男例analyze完整MCP结果172134bytes；report223551bytes。原JSON的compact/pretty/MCP口径分别记录，非混用。
根因：paipan固定caliber=wenzhen并丢弃reading；旧index仅zhuqiao分支计算strength/fortune/retrieve；product只是改工具名；service只用26卡和审计renderer；stdio整份JSON重复放text和structuredContent。ZCode50K截断来自其旧实际会话记录，EOF排空bug此前已修好，不是本次根因。
旧12/12、7/7主要检查形式、完整性/来源；不能证明未知条件变成pass、引用蕴含、自然语言推断或专业深度。

## 3. 实际改动与覆盖

- reading事实/claims/中文sections/timeline/research/audit分层；严格轨只使用有授权窄范围结论。
- 正官/七杀/印绶/财/食伤新增命盘落位与条件复核，缺旺衰承受力、制化轻重与排除条件仍unknown，不输出正向人生断语。
- 原文明列的沈氏甲日酉月正官格、癸日寅月伤官格仅作格名分类；限制流派，不扩展成成格、喜忌或事件预测。其他组合不外推。
- 969候选保留原锚点、逻辑、检索及coverage；旧全部reading可显式research分页取回，始终research_only，不批量批准。
- 普通中文报告16节，包含具体四柱/藏干/十神、领域相关落位、条件缺口、十二步大运、十个立春年与实际交运重叠、行动建议和限制。SHA/开发审计另取。
- 不继承旧fortune的3:1吉凶分数、按整年换运和岁运并临必凶。新时间层复用原大运、节气表和干支关系，只陈述计算结构；起运秒独立oracle仍缺。
- 默认完整结果短摘要；页按Unicode字符安全拆分，可无损还原每个JSON记录；游标绑定事实、core指纹、分析源、知识锁、请求/过滤/页大小，异常/过期/跨命例拒绝。
- MCP短text + 完整structuredContent，避免完整JSON翻倍；text-only客户端需CLI，规范SHOULD兼容取舍已明示。无缓存、无运行时落盘。
- CLI --full --markdown显式逐页重组完整人话报告，只输出stdout；四正式工具名保留。Skill指导读完、溯源、隔离流派和未审判断。
- 独立内容门禁检查四柱/性别/藏干/宫位/时间、引用身份/授权范围、已编码条件、年运关系和已知错误正文；不把分数当专家认证。

## 4. 真实对照与内容质量

同一公开合成请求before/after，完整样本与机器结果存evidence/v8及质量Artifact，未使用真实用户出生资料。不同性别、晚子on/off、立春前后1分钟、沈氏明列例型、朱鹊桥/梁湘润过滤、农历、真太阳时均覆盖。
旧两份公开人话稿作为反例而非金标：男例把巳中庚漏为“金完全没有”，女例把申中戊漏为“土全无”、时柱壬误写月柱，并含无条件子女/健康/贫富推断；新检查真实FAIL保留原稿。
内容负例包括错四柱/性别/藏干/正文/时间/口径/宫位、假来源、真来源挂错断语、跨派、unknown冒充pass、假精确时间、健康保证、套话、缺章、截断等17类。
自动结果只叫PASS_SCOPED；自然语言与传统专业人审NOT_RUN。Codex对真实生成样本做工程阅读检查，发现并修复重复标点、缺十二步大运正文及章节未绑定证据；这不作为独立专家验收。

## 5. 测试与平台

保留所有旧CI/冻结事实、52例、144例、12/12与7/7适用门禁；未改阈值或豁免。新增质量CI独立运行；低上下文为16KiB模拟，不冒称真实Agent。
两种真实客户端、起运秒独立oracle及本次新版本真实客户端取全页仍未获外部证据；用户控制启动，不自动接力。
最初源码24e66ba的Mac job排队；同代码的证据提交5c51f65完成三OS实际构建、安装、卸载/回滚和归档字节比较。最终冻结该三OS候选；此前Linux范围候选单独存档，不覆盖历史包。

### 精确版本与执行证据（最终冻结源码）

冻结源码：`5c51f65717259b68957454ebe913c72879058348`；Tree：`cbb27d3793d4880f8c68518b355e7d7a19cda682`；冻结分支：`codex/corplay-v8-3.0.0-final-source`。
候选：`corplay-3.0.0.tar.gz`，763033 bytes，100文件/3008643 bytes；SHA256 `fa4b13803a9afc8b7a405c775345a55212707376f5fc210b352bcad156a144db`；解压器SHA256 `8462f68c0dad65306882485fafe2440c1633f4c7b56554b54cb581fcaafafe0c`。
[下载]( https://github.com/corwong1103-alt/bazi-offline/actions/runs/43258977191/artifacts/13962771828 )；Artifact名`corplay-3.0.0-installable-candidate`；到期 2027-02-10T16:28:05Z。SOURCE.json和包内全部SHA256SUMS已在RAM逐项核验；Linux x64、Windows x64、macOS arm64三份tar.gz SHA完全相同。首轮24e66ba范围候选SHA3a23030362d624701c2dbbf3c66454dc46fbb7e7fd57fd82e293b8d99ea00b3d原样保留；最终包源码5c51f65为证据提交，运行文件无改动，仅SOURCE身份变化使归档SHA改变。

| 执行 | 结果 | 真实链接 |
|---|---|---|
| 新质量门禁 | 9/9公开合成命例；17/17类故意错误拒绝；旧两稿反例FAIL | [43258977217](https://github.com/corwong1103-alt/bazi-offline/actions/runs/43258977217) |
| 全量开发CI | PASS | [43258977190](https://github.com/corwong1103-alt/bazi-offline/actions/runs/43258977190) |
| WZ Master 7个job | baseline/contract/public_reference/unknown_time/SDK/TLS/container PASS | [43258977304](https://github.com/corwong1103-alt/bazi-offline/actions/runs/43258977304) |
| 冻结指针后严格发布 | FAIL：4个明确外部/人工阻塞；旧12/12与7/7仍PASS；冻结包重建SHA一致 | [43260247236](https://github.com/corwong1103-alt/bazi-offline/actions/runs/43260247236) |
| 实际安装候选 | Linux/Windows/macOS全部PASS，三份归档完全相同 | [43258977191](https://github.com/corwong1103-alt/bazi-offline/actions/runs/43258977191) |

首轮源码门禁完整JSON：[release-audit-source.json](evidence/v8/release-audit-source.json)。SDK和子进程均SIMULATED，不是第二真实Agent。

9例共831次分页（含各视图和完整审计/研究取回），无重无漏；最大保守双份JSON-RPC序列化上界11639bytes，小于16384；默认summary保守上界5990–6026bytes。实际stdio使用短text，测试另验证其完整页响应和CLI结果字段一致。此处明确是保守上界，不伪称捕获了每个真实客户端的字节。

原始corplay2.0.0在RED提交真实跑过的两例before与V8同请求after永久保存：[完整对照索引](evidence/v8/README.md)。新增其余7例before为保留未改旧renderer兼容输出，不冒称有对应历史客户端会话。49文件详细质量Artifact：[13962208134](https://github.com/corwong1103-alt/bazi-offline/actions/runs/43258977217/artifacts/13962208134)，ZIP SHA256 `f66156af2f81343c64a3f5d49df689db04e9383e69f810c6cd818405bc6f7eeb`。

复跑命令：`node tools/v8-baseline.mjs`、`node tools/v8-report.test.mjs`、`bash tools/ci.sh`、`node tools/accept.js`、`bash tools/ci.sh --release`、`node gateway/release-gate.mjs`。最后一项在4个阻塞未解除时必须exit1，不能当基础测试失败混淆。

主要修改文件：gateway/reading.mjs、reading-pages.mjs、reading-timeline.mjs、reading-conditions.mjs、reading-quality.mjs、reading-export.mjs、reading-response.schema.json、product.mjs、product-errors.mjs、mcp-stdio.mjs、release-gate.mjs、candidate-identity.mjs；bin/corplay.mjs；tools/v8-baseline.mjs/v8-report.test.mjs/build-package.mjs及产品升级回归；Skill、INSTALL、README、V8 workflow与候选归档；完整差异以源提交与起点compare为准。


## 6. 调研与取舍

真实来源、日期与适用性见CORPLAY-V8-RESEARCH.md。采用MCP渐进读取/输出schema、Anthropic分页/过滤、ALCE区分事实与引用质量、Promptfoo漏verdict不能判supported的教训。Reddit只作线索；X没有核验到直接相关来源，NOT_VERIFIED。无付费模型、向量库、长期服务器或新增第三方运行依赖。
无完整条件的领域不拿空话或模型幻想补齐；“有页码/有引用/有[推断]”均不自动证明判断成立。详情CORPLAY-V8-RULE-SCOPE-REVIEW.md。

## 7. 已知风险、未完成与用户处理

1. RULE_COVERAGE_PARTIAL：多数旺衰/格局/调候/喜忌/人生领域仍无完整批准条件，不能提供专业全维度定论；需要逐条来源、反证、流派和条件审查，不是下一张开发任务书才能继续。
2. 专业/用户内容人工复核NOT_RUN，材料CORPLAY-V8-HUMAN-REVIEW.md；交ChatGPT统一审查，不能以本轮工程自测代替。
3. 新版实际客户端分页复验、第二真实客户端、完整起运秒独立oracle仍BLOCKED。由用户本人决定加载/启动客户端；不修改ZCode、不调用其他Agent。
4. macOS已在最终冻结候选实际PASS；旧排队job状态不当作当前候选验证。未在用户Mac安装新版，仍保护现有ZCode/2.0.0。
5. JSON片段重组与无状态重算有额外调用/CPU成本；定向章节减少上下文。legacy全量仍可能超预算，明确仅显式导出。
6. Artifact有到期时间，源码/测试/样本/元数据长期在GitHub；未获授权不发正式Release。下文记到期信息，不承诺永久下载。
7. 所有传统解释不是科学现实预测；无疾病、财富、婚姻和人生事件保证。

## 8. 磁盘、隐私与额度

本轮工程仅GitHub API与隔离Actions runner；没有本机持久clone、node_modules、安装包、工程报告、命例缓存或MCP配置写入。下载的测试/包仅Python RAM中检查ZIP、tar、SOURCE与逐文件SHA，不解压到Mac磁盘、不执行本地候选。
磁盘实测 /System/Volumes/Data 239362496KiB总量；初读186646712KiB已用/18808996KiB可用，末读186696472KiB已用/18759248KiB可用（约17.89GiB），91%；不把系统可回收空间误称已释放。未删用户任何文件、旧runtime、共享缓存或备份；本任务新建持久工程文件0，清理项0。
本轮初读额度：五小时剩99%、周剩58%；2026-11-13 00:38:54（UTC+08）实际读数为五小时剩53%、周剩51%；最后回执继续以工具实际值为准。未到≤20%/≤15%线，未使用重置、未购买额度、未自动接力。未知值不推算成实际额度。

## 9. 回读与交接

源码、测试、样本、包、SHA、报告、Issue #6 / PR7 / 协调PR9 / FINAL-AUDIT / A-H / HANDOFF均须回读远端；最终工程和协调完整HEAD在最终回执记录。源代码冻结SHA、Artifact源码SHA与最终报告HEAD严格区分。
任务保持WZ-MASTER-001；状态REVIEW_REQUIRED / PARTIAL，等待ChatGPT整体审查及真实外部条件解除。不得宣称ACCEPTED或全产品PASS。

## 10. 执行中修正与可复核边界

版本升级初次触发旧coexist/safety测试的2.0.0/2.0.1固定值失败，已更新到当前3.0.0/3.0.1测试情景并在真实Windows/Linux再次通过；旧Wenzhen包重建哈希仍保留。源24e66ba之后只有证据/报告变更；候选校验器新增覆盖所有V8运行模块和INSTALL，防止文档提交掩盖运行输入改变。
部分Artifact临时签名链接到期、单次过大工具回读截断属于取证通道问题：刷新签名链接、分文件/仅选元数据读取后逐文件核验，没有用截断材料判PASS。未把下载令牌、临时URL或用户资料写入报告。
正式报告/元数据后续提交将由Issue最终回执记录完整远端SHA，避免报告把自身未知提交SHA虚写为已验证。

## 11. 最终候选与元数据身份

最终三OS已测源码 `5c51f65717259b68957454ebe913c72879058348`，冻结分支 `codex/corplay-v8-3.0.0-final-source`。源24e66ba与该提交之间只有28项docs证据变更，无运行或构建输入变化；两轮49份质量输出逐字节一致，RAM实测different_files=[]。最终报告后续HEAD是元数据提交，不冒充另一次运行源码。
当前候选元数据CORPLAY-V8-CANDIDATE.json；前一范围候选保留为CORPLAY-V8-CANDIDATE-SCOPED-24e66ba.json。包SHA `fa4b13803a9afc8b7a405c775345a55212707376f5fc210b352bcad156a144db`；ZIP SHA `84d5c30b51b49bb20146b763bd5ae8f958bc374dad2093fe4febb39d63d9d6a6`。最终包不是旧Wenzhen或2.0.0包，旧包/原SHA均不覆盖。

## 12. 冻结指针后再核验

审计提交 `8b67a3e0da0c31041428fe6430590b90631cd30e` 的严格发布 [43260247236](https://github.com/corwong1103-alt/bazi-offline/actions/runs/43260247236) 已实际从冻结源码5c51f65重建包：expected_client_fixture.package_sha256=fa4b13803a9afc8b7a405c775345a55212707376f5fc210b352bcad156a144db，commit_sha=5c51f65717259b68957454ebe913c72879058348，与下载候选一致。原12/12与7/7仍PASS；仅四个已明确BLOCKED项目导致exit1。[完整结果](evidence/v8/release-audit-post-pin.json)。不是以旧候选3a的测试替代最终fa包。
协调最终已上传HEAD `57bd784e1c67b35cea0c00b3b7762618e111a73c`；PR9仍未合并。工程最终报告HEAD与回读确认由Issue #6最后回执记录；本报告所属提交仅文档/证据，无包内运行输入变化。
