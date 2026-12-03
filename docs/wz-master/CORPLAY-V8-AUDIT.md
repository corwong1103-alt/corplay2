# corplay V8 可复现审计与能力差距

任务 WZ-MASTER-001；用户实际启动 Codex 接替 ZCode。本轮起点工程 b91c7df9d42611002acc2c1be3716dc1f0aac2e1，协调 6c40bde26e6b36c8b3d159911438b792e22fd753。历史报告与候选不覆盖。SOP V1.2；不启动其他Agent、不修改ZCode配置。

## 修复前真实基线

源码 [490b280fdfeb50d435114f26a7a6765e2178b85e](https://github.com/corwong1103-alt/bazi-offline/commit/490b280fdfeb50d435114f26a7a6765e2178b85e) 为只增加复现脚本和RED测试的提交。
[真实失败CI](https://github.com/corwong1103-alt/bazi-offline/actions/runs/43252390791)，[完整原始样本](https://github.com/corwong1103-alt/bazi-offline/actions/runs/43252390791/artifacts/13961305062)，artifact ZIP SHA256 15070230c305bff3925c231623c1d777dd28c521a470e49c3a7aff20d13e5fc0，2026-12-12到期。
复跑：在该提交执行 node tools/v8-baseline.mjs；node tools/v8-report.test.mjs 预期 exit1，analyze 172134 >16384。

| 公开合成命例 | paipan紧凑JSON | analyze紧凑JSON | report紧凑JSON | analyze MCP结果 | report MCP结果 |
|---|---:|---:|---:|---:|---:|
| 2020-06-15 12:30 男 |15933|82368|107997|172134|223551|
| 1990-02-04 23:30 女 晚子on |16504|80933|106761|169048|220865|

MCP字节包含isError/content/structuredContent，不含外层JSON-RPC少量开销。ZCode历史50K model-byte限制来自其实际报告；本次复现为新公开合成数据，字节不可与历史pretty/normalized口径混用。

## 模块差距矩阵与根因

| 模块 | 预期 | 起点实际与丢失信息 | 本轮处理/证据 |
|---|---|---|---|
| gateway/paipan.mjs normalizePaipanRequest/paipan | 正确事实进入分析 | caliber固定wenzhen；只暴露pillars/yun/extras/resolved/provenance，不暴露reading | 冻结保留；新reading层消费同一事实，研究显式另走cast(zhuqiao)，核对四柱完全相同 |
| src/index.js cast | 旺衰→岁运→综合→古籍 | 仅caliber=zhuqiao且strength.ok才调用fortuneList/liuyue/analyze/life/retrieveAll；wenzhen分支相应字段为null | baseline记录两个口径的实际reading；research视图保留全部旧reading |
| gateway/product.mjs | corplay分析入口 | 只是把corplay_*映射wenzhen_*；report只换标题 | 3.0.0/v2明确短摘要/分页；legacy别名与显式legacy视图保留旧合同 |
| gateway/service.mjs | 条件化综合与用户报告 | analyze只evaluateRules26；report把全chart、26检查、SHA、冲突和markdown全塞一起 | 不重写旧service；新分事实/claims/章节/timeline/research/audit |
| gateway/rule-evaluator.mjs | 审核范围与条件一致 | 5条窄定义/查表/起运方法，3条结构配对；其余完整条件unknown；000050证据冲突隔离 | 原策略保留，不偷渡969；claims完整条件/反证/来源按需读 |
| src/read/strength.js judgeStrength | 可核的令地势 | 注释称月主气比劫得令，代码ZI_DANG还含印；规则meta中例外文字写劫/比，实际仅劫财；derived/ambiguous须保留 | 研究限定，不直接提升为已审核旺衰；不改动已验证排盘核心 |
| src/read/geju.js / tiaohou.js | 格局/调候条件正确 | geju为本地顺序优先级，含三合优先与沈氏月令法有冲突；调候120表查找不是综合取用 | 不强行合并；候选分别保留原prov与位置，正式取用insufficient_evidence |
| src/read/fortune.js | 实际时序与条件解释 | 年干支近似年序；大运按startYear归整年，非交运时刻；3:1评分、岁运并临直接凶未有完整批准链 | 新timeline复用原大运和节气表，立春年/半开重叠区间；不继承吉凶分数 |
| src/read/retrieve.js | 逐scope检索与证据 | 969 records；match为自动关键词/标签，页级anchor不能证明完整条件已编码；coverage仅检索覆盖 | 研究轨完整取回本命/大运/流年候选与coverage；不把数量当批准率 |
| src/read/analysis.js/life.js/sixkin.js/guji.js/interpret.js | 分领域传统解释 | 存在旧解释，但条件批准状态、流派和出处强弱不同；网关未接入，不能一并视为已审 | 研究视图保留原结果，正式主题逐项展示盘面及不足 |
| src/out/render-brief/report/final 等 | 自然语言成品 | 旧brief供模型写稿；final依赖外部reading输入，不是新版MCP自动成品生成 | 本地确定性章节+现有Agent按证据组织中文；CLI显式完整导出，不接收费模型 |
| gateway/report-audit.mjs | 内容真实可读 | 重新运行同一renderer作exact-integrity比较，无法证明专业深度或引用蕴含 | 旧完整性门禁保留；独立reading-quality检查事实、授权scope、条件链、时序、正文事实；人审NOT_RUN |
| MCP stdio | 客户端读全 | 完整JSON同时text与structuredContent双写；EOF排空此前已修好，非本次截断根因 | 新结果短text+有界structuredContent；无状态游标，Unicode片段无损重组，legacy明确不保小页 |
| specs003/004/005、tools/accept.js | 人话且结论正确 | 关键字/[推断]/2-gram/格式与provenance检查只能覆盖各自窄范围；12/12、7/7无法验证条件蕴含和真实分析深度 | 两套旧门禁继续阻塞；新增独立内容门禁和故意错误；不改原阈值 |

## 969与26的真实差别

baseline从实际文件读取 meta.total=969，records.length=969；示例有key/book_page/pdf_page/source_id/logic/exceptions/conflicts/anchor以及自动match标签。26是另一冻结知识库 approved registry（知识提交7f380123ae9ab92e002347bfdaca406c07c9d0b9），不是969条任选26条后的缩略版本。source有页码不意味着规则前提、反证、流派冲突都已审核。
旧strength/geju/tiaohou/fortune/领域推断目前research_only；现行严格轨只可说具体事实与已批准的有限定义/结构。不得宣称“完整专业命理能力恢复”。

## 覆盖与判定

计算事实：四柱、十神、藏干、月令、原大运、节气年和区间；保留可选extras的原始验证状态，不统一升级。
批准判断：条件满足的窄定义/结构，保留明确scope与来源。条件unknown不支持结论。
研究：旧令地势/格局/调候/扶抑喜忌、六亲、人生阶段与969检索；未核不能进入正式断语。
性格、父母兄弟、婚恋、子女、事业财运、健康分别给盘面入口和证据缺口；没有足够依据不作完整判断。人工阅读/传统专业一致性复核仍NOT_RUN。
