# corplay V8｜WZ-MASTER-001 当前审查状态

2026-11-13（UTC+08）｜Codex由用户实际启动。**REVIEW_REQUIRED / PARTIAL / FINAL_ACCEPTANCE_BLOCKED**。

- 当前产品3.0.0；正确排盘核心1.3.6/fingerprint 5d6398cac6a6b578bc7d4eec3159a1f6c7d553d430072048ad3b01fa3b5f6283保持；冻结源码 5c51f65717259b68957454ebe913c72879058348。
- 默认v2短摘要；用户章节/条件/来源/大运流年/研究/审计分页；普通全文CLI --full --markdown。969候选research_only；沈氏两个原文明列格名窄范围实现，其他综合判断不冒充已核。
- 新内容9例、17类负例、两份旧人话反例、831次分页、16KiB模拟PASS_SCOPED；真实新客户端与专业人审NOT_RUN。
- 旧12/12与7/7均保留并PASS；严格发布仍因真实双客户端、起运秒独立oracle、新专业人审和实际新客户端完整页复验4项BLOCKED而FAIL。
- [总报告](https://github.com/corwong1103-alt/bazi-offline/blob/codex/wz-master-001/docs/wz-master/CORPLAY-V8-FINAL-REPORT.md)；[完整before/after](https://github.com/corwong1103-alt/bazi-offline/blob/codex/wz-master-001/docs/wz-master/evidence/v8/README.md)；[候选元数据](https://github.com/corwong1103-alt/bazi-offline/blob/codex/wz-master-001/docs/wz-master/CORPLAY-V8-CANDIDATE.json)；[安装/调用](https://github.com/corwong1103-alt/bazi-offline/blob/codex/wz-master-001/INSTALL_FOR_AGENT.md)。
- 包SHA256 fa4b13803a9afc8b7a405c775345a55212707376f5fc210b352bcad156a144db；Linux/Windows/macOS真实通过且三份归档相同。旧2.0.0候选/历史证据/ZCode配置保留，不自动安装或切换。
- 仅GitHub持久交付，Mac没有工程文件写入；后续由ChatGPT整体审查，任何Agent启动/切换由用户本人决定。

---

以下为历史记录，不代表V8当前验收：

# corplay 当前总审查入口

2026-11-12｜当前corplay权威状态

- **corplay 2.0.0 / REVIEW_REQUIRED / INSTALLABLE_CANDIDATE_READY**；引擎仍1.3.6，MCP/CLI适配器2.0.0，最终验收BLOCKED。
- **ZCode 实装与真实 MCP 调用（2026-11-12）**：用户 Mac 安装`~/.local/share/corplay/corplay-2.0.0`（92文件/2,970,193bytes）；ZCode 会话`sess_d0eeb27b-e255-493f-b4ec-751fb5ebd2f5`实际调用`mcp__corplay__corplay_paipan/analyze/report/evidence`；四柱`己亥 丁丑 丁巳 庚子`、fingerprint`5d6398ca…`、facts digest`39791d12…`均从实际返回复算一致。analyze/report被ZCode 50,000 model-bytes预算截断，保留前缀与CLI逐字节相同。
- [当前新候选](https://github.com/corwong1103-alt/bazi-offline/actions/runs/43220567374/artifacts/13944633297)：SHA256 `49d8e08238b553919e111859f2048c3c8c4ccf8d8f0d2a70166e9226b19304ec`，748,344bytes；Runtime92文件/2,970,193bytes；三OS CI PASS；到期2027-02-10T12:43:48Z。
- 当前源`218996158ecd137409c9b01539b41ae14c7c9950`，Tree`fc99f03341897f55ee8a7ce2c3f88e4ead9476e6`；上一冻结候选`9dbeac6a…`/run43206074458与旧Wenzhen`275efcd7…`/SHA`26b7ff71…`保留不变；元数据[CORPLAY-CANDIDATE.json](https://github.com/corwong1103-alt/bazi-offline/blob/codex/wz-master-001/docs/wz-master/CORPLAY-CANDIDATE.json)。
- 统一入口：MCP server/注册名corplay，四工具；CLI `bin/corplay.mjs`；Skill `SKILL.md`/`skill/corplay/SKILL.md`/`skills/corplay/SKILL.md`。Agent安装入口`INSTALL_FOR_AGENT.md`。
- 核心src/data/contracts/vendor/批准锁零变更；计算指纹与facts digest与冻结包相同；旧新Runtime输出逐字节一致。P1仅修包内README旧命令、新增Agent入口与标准Skill布局，新候选重建并三OS测试。
- ZCode配置仅新增`mcp.servers.corplay`（备份`config.json.bak.corplay-20261112-203440`）；未改其他server/provider/permission/hooks，未启动其他Agent。
- BLOCKED：`two-real-agent-local-install`（ZCode为一种真实客户端证据；第二种不同Agent未启动）、`normalized-start-second-independent-oracle`。未发布Release/未合并/未公开。
- 完整报告：[ZCODE-V7-REPORT-2026-11-12.md](https://github.com/corwong1103-alt/bazi-offline/blob/codex/wz-master-001/docs/wz-master/ZCODE-V7-REPORT-2026-11-12.md)。


<details><summary>以下为历史Wenzhen产品/执行与审计记录，保持原名；当前入口以上方corplay为准</summary>

# WZ-MASTER-001 当前总审查入口

2026-11-12 · V6.0 当前权威状态

- 当前：**REVIEW_REQUIRED / INSTALLABLE_CANDIDATE_READY**；最终完整验收 **BLOCKED**，不是 FINAL_ACCEPTED。执行者 Codex，用户/ChatGPT 下一步整体审查。
- 唯一任务：[WZ-MASTER-001 / Issue #6](https://github.com/corwong1103-alt/bazi-offline/issues/6)，不另立阶段任务；[完整 V6 报告](https://github.com/corwong1103-alt/bazi-offline/blob/codex/wz-master-001/docs/wz-master/V6-CLOSEOUT-2026-11-12.md)、[用户两客户端操作指南](https://github.com/corwong1103-alt/bazi-offline/blob/codex/wz-master-001/docs/wz-master/USER-CONTROLLED-CLIENT-TEST.md)。
- 产品：GitHub 私有分发、本地 MCP stdio 四工具 + CLI 四工具 + SKILL.md；无需云端、域名、OAuth、Docker 常驻或额外费用。
- [实际候选包](https://github.com/corwong1103-alt/bazi-offline/actions/runs/43189917023/artifacts/13929379439)：`wenzhen-1.3.6.tar.gz`，产品/引擎1.3.6，MCP适配1.0.1，CLI适配1.0.0；包SHA256 `26b7ff71aa747ce7afee532c808fdc609dfbe815df8cafb0e31649eb25cb9282`。
- 冻结源 Commit `275efcd7ad09e2339c1f65c436e79344f04d433f`，Tree `961ef25d0ac9b85e956a7080c003bcdef0cc0050`；当前报告提交与源码身份分开；`codex/wz-candidate-1.3.6-275efcd7` 已回读固定到该源。
- Runtime 89 文件、2954560 bytes；包743827 bytes；Node>=22；Linux x64 / macOS arm64 / Windows x64 安装、安全、四工具逐字段一致 **PASS**。Windows 使用随包外层 Artifact 的 Node UTF-8 解压器，不能声称原生tar通用兼容。
- 原旧CLI **12/12**、开发/无跳过严格门禁 **7/7**、独立公开参考 **52/52**、冻结交运 **144/144**均重新通过；候选CI [43189917023](https://github.com/corwong1103-alt/bazi-offline/actions/runs/43189917023)、CI [43189917046](https://github.com/corwong1103-alt/bazi-offline/actions/runs/43189917046)、Master [43189916910](https://github.com/corwong1103-alt/bazi-offline/actions/runs/43189916910)。
- 严格完整发布 [43189917462](https://github.com/corwong1103-alt/bazi-offline/actions/runs/43189917462) **FAIL**：39 PASS、1 N/A、2 BLOCKED，0 意外FAIL。真实不同Agent/独立stdio回执 **NOT_RUN/BLOCKED**；归一化起运完整秒独立oracle **BLOCKED**。SDK和协议脚本不是实际Agent。
- 正式 Release/Tag **未发布/未创建**；PR未合并。所有 Agent 配置、启动、恢复、切换只由用户本人操作；本轮无本机安装/持久工程文件或其他Agent启动。
- Candidate [CANDIDATE.json](https://github.com/corwong1103-alt/bazi-offline/blob/codex/wz-master-001/docs/wz-master/CANDIDATE.json) 冻结实际发布物；报告/回执提交后严格门禁仍重建该源并核验哈希、Tree、祖先及打包输入，防止审计提交身份漂移。

最终报告提交后[严格门禁43191781875](https://github.com/corwong1103-alt/bazi-offline/actions/runs/43191781875)已实际复建冻结275efcd7候选，同包SHA，39PASS+1N/A+2BLOCKED；[CI43191782009](https://github.com/corwong1103-alt/bazi-offline/actions/runs/43191782009)及[Master43191782032](https://github.com/corwong1103-alt/bazi-offline/actions/runs/43191782032) PASS。永久结果见evidence/v6/final-verification.json和release-audit-final.json；末次纯报告证据提交[skip ci]不冒充新HEAD已测试。

本轮所有错误、根因、修复尝试、正反测试、已知风险、额度/磁盘审计、源码/Artifact身份详 V6-CLOSEOUT-2026-11-12.md。没有以旧绿CI代替本轮验证；审计提交后的最终pin重建/CI结果见Issue最终回执及evidence/v6/final-verification.json。


<details>
<summary>以下全部为历史记录（不作为当前执行者、产品形态、Windows测试、门禁或授权状态）</summary>





## V5.1 修复轮（2026-11-12，ZCode）

按 ChatGPT 独立审查修复：真实客户端验收器改为本地 MCP stdio（包哈希/版本/指纹/事实/Commit/安装路径/四工具/证据链接，1 正例+16 负例）；安装改为 staging+校验+备份+原子切换、失败回滚、拒绝外来启动器；卸载以 SHA256SUMS 为所有权清单、遇用户文件退出码 2 不删；版本分离为 product/engine/CLI/MCP 适配器并机器可读；MCP 未初始化返回 -32002、1 MiB 行上限。新增 `package-safety` 门禁。仍 BLOCKED：两位真实 Agent、秒级参考。Windows NOT_RUN。

## V5.0 产品形态变更（2026-11-12，ZCode）

产品改为 GitHub 分发的可安装 Agent 工具：MCP stdio + CLI + SKILL.md + Release。已实现并自测：`gateway/mcp-stdio.mjs`、`bin/wenzhen.mjs`、`skill/wenzhen/SKILL.md`、`tools/build-package.mjs`、安装/卸载器；包 734 KB、安装 2.87 MB、CLI/MCP 一致、卸载无残留。指纹改为只覆盖运行时输入，仓库与安装包一致。`production-authorization` 记 `N/A`；新增 `local-release`；`two-real-agent-clients` 改为本地安装；秒级仍 `BLOCKED`。详见 `PRODUCT-V5-LOCAL-TOOL.md`。

## V4.0 补充（2026-11-12，ZCode）

云端资源实测已加入严格门禁：启动 79 ms、峰值 RSS 186 MB、并发 8 全 200、重启后 OAuth 令牌 401。据此推荐 512 MB 常驻；Staging 首选 Fly.io（$3.69/月，个人组织 <$5 豁免，需绑卡），方案见 `STAGING-HOSTING-PLAN.md`。协调 PR #9 的 handoff 已同步。公网端点/ChatGPT 真实调用/第二 Agent 仍 `NOT_RUN`。

## V3.0 补充（2026-11-12，ZCode）

本机环境审查与执行位置分配已完成，报告见 `LOCAL-ENVIRONMENT-AUDIT.md`、`LOCAL-CLOUD-EXECUTION-AUDIT.md`、`LOCAL-DISK-AUDIT.md`。新增 `gateway/deployment/preflight.mjs`（部署前置校验，含负例）。未安装任何新工具、未部署、未删除用户资产；任务临时文件清理 ≈3.0 MB。E/G 仍 BLOCKED（缺公网端点与真实客户端）。

## 后续修订（2026-11-12，ZCode 接管轮次）

本节只记录状态变化，不覆盖上面的 Codex 原始审计。

- **B 行旧成品门禁：已从「FAIL」转为真实 PASS**。根因不是成品质量，而是 `out/reading` 按隐私规则不入库，干净检出的第 3 组永远 SKIP，导致 `L2-05` 必然失败。修复为：`tests/fixtures/public-reading/` 提交两份**公开合成**成品（虚构生辰，12 板块，逐句挂依据或标推断），`tools/ci.sh` 第 3 组无条件验收（少于两份即 FAIL）。本机 `bash tools/ci.sh` = `PASS（7/7）`，清空 `out/reading` 模拟干净检出仍 `PASS（7/7）`；`node tools/accept.js` = **12/12 PASS**。阈值、七项检查、旧 `tools/accept.js` 判定逻辑均未改动。
- **H 行 OpenAPI/evidence 文档余项：已关闭**。新增 `contracts/v1/evidence.request.schema.json`（含 `additionalProperties:false`、`uniqueItems`、`pattern`、二选一互斥），`openapi.json` 改为 `$ref`；新增 `gateway/openapi-consistency.test.mjs` 把文档 schema 与 `toolDefinitions()` 逐字比对，并在 `schema-test.py` 加真实 Draft 2020-12 正负例；`wz-master.yml` contract 作业已纳入。
- **未变化**：起运秒级独立参考、两位真实 Agent、生产授权、剩余 High 风险与数据权利仍为阻塞；状态仍为 `IN_PROGRESS`，不是 `REVIEW_REQUIRED`。
- 接管回执与完整记录：[TAKEOVER-ZCODE.md](TAKEOVER-ZCODE.md)。

## 最终停工回执｜PAUSED_QUOTA（本轮未完成总任务）

官方get_usage_limits实际5h used85% / remaining15%，周used29% / remaining71%。已立即停止新增开发、研究及非必要测试；只执行本次最小安全GitHub保全/状态同步/远端SHA验证。primary_agent=NONE；next_agent=USER；recommended_next_agent=DSH仅供用户选择，**没有启动/调用/检查任何其他Agent或其凭据**。用户下次明确启动/恢复某位执行者后，继续同一WZ-MASTER-001。

已验证代码1db53221525ddf3906babfc7f5291226272b878d；完整审计/永久证据检查点5672e32fa1e82ce5658dae42fde5a024c59ecc14；本停工元数据提交以远端PR/Issue最终SHA回执为准，commit使用[skip ci]避免新增非必要测试。代码测试证据保持WZ Master43141347240 PASS、CI43141347258开发PASS、Strict43141347228 FAIL。未全部完成，**不标REVIEW_REQUIRED或ACCEPTED**。

断点：旧CLI成品及原七项门禁、起运完整秒独立依据、仅用户可启动的两位真实Agent、生产授权/剩余High与版权评审、OpenAPI evidence文档同步。L4/L5日期补证已通过，不重新把已解决问题当未完成。完整A–H表与下一步骤见下文/FINAL-AUDIT。

# WZ-MASTER-001 工程审计与连续执行检查点

2026-11-12 +08:00；Primary Codex；**IN_PROGRESS / PARTIAL / PRE_QUOTA_CHECKPOINT**。这不是最终整体验收通过，不是REVIEW_REQUIRED，也未合并或上线。用户明确保留旧CLI与新工具两套门禁，完整发布两者均须达标；不得替换/降低旧标准。所有Agent启动、恢复、切换仅用户本人操作。

## 版本与远端身份

- 工程：[PR #7](https://github.com/corwong1103-alt/bazi-offline/pull/7)，codex/wz-master-001；本轮恢复基线fa042664672f702639397b1dd90af17729121cff；main仍以fd3e48caf800ecd71938d5b1dba80dfa0e84d4cd为验收基线。
- 最新已完整验证代码head：**1db53221525ddf3906babfc7f5291226272b878d**；ENGINE **1.3.6候选**；后续报告提交与此代码版本区分。当前远端文档head以PR和Issue最新SHA回执为准。
- Actions检出PR临时merge **8ed82bb84eb04aea0657041226e7725ba0a01253**；已回读两Git对象，代码head与merge的tree均 **47a4dba65b0e08e414d530bdd01c7f82e615b06f**，文件内容相同。不能把merge SHA当工作分支HEAD。
- 引擎指纹 **b9c3ac6125698138d86b04f7af5f30f2f87e4e323dcbd10b92ef3d7cad30bdb9**；白名单synthetic-2020-male-001 facts SHA256 **39791d12d23c738ee95fb09242c17e15017061195e0a6ea4ba9b2d63f47a747c**。
- 协调：[wenzhen PR #9](https://github.com/corwong1103-alt/wenzhen/pull/9)，codex/wz-master-001-coordination；政策与已验证恢复快照2c6b2ad45754caf22729c3fde5fc933dfb090f5f，包含当前V1.2与历史记录。源SOP默认分支d734f62fb79138534c7119a407956b60571e45d8。
- KB main **7f380123ae9ab92e002347bfdaca406c07c9d0b9**，corpus main **8aa712eefee69d635533bde233618cb8a938cad6**：本轮重新读取默认分支确认未变、未修改。

## A–H状态与成果

| 项 | 状态 | 已完成与剩余 |
|---|---|---|
| A | DONE_SCOPED | 版本化请求/四响应/错误；真正Draft2020-12正负例；固定+08，无IANA/DST；显式闰月/精度/流派；未知/缺小时拒绝；未实现能力明确限制 |
| B | IN_PROGRESS | 144冻结集、20旧golden、33理论边界、52独立公开合成参考；修复core/CLI字符串缺时间补零、交节整分钟起运选节、两宫出处误归、旧十神派生逻辑矛盾；L4/L5机器门禁。旧成品门禁仍失败；完整归一化起运秒参考未建立 |
| C | DONE_SCOPED | 四工具同引擎，严格核心完整性、稳定JSON、数据/代码/Schema指纹、出处和脱敏错误；受损字段/来源/未知规则/多余断语拒绝。客户端审计元数据不污染被证明的指纹 |
| D | DONE_PREVIOUSLY | 沿用已真实外部dispatch的两白名单case；新PR云端继续验证run/attempt/SHA/case/manifest与回算。未重新从零开发；不接受任意私人生辰inputs |
| E | IMPLEMENTED_DEPLOY_BLOCKED | HTTPS与MCP2025-06-18同核心；初始化/参数/协议头校验，token/scope/Origin、限流、大小、超时、worker隔离、health/metrics；非root只读资源受限容器。没有获准公网端点、OAuth自动接入或生产授权 |
| F | IMPLEMENTED_BOUNDED | 26批准卡逐项条件/用途/流派/排除决定；5定义/查表/起运方法配方及3种结构配对，未出现则不匹配，未知综合条件不补猜。BZ-RULE-000050正文/元数据审核冲突隔离。6项冲突矩阵仅导航、未完成状态保留；3条corpus仅导航，不复制全文。完整中文基础盘与来源、局限、逐卡决定、两份合成报告完整性样本 |
| G | PARTIAL / USER_CLIENTS_BLOCKED | HTTP/MCP/官方SDK/HTTPS/并发/限流/恶意输入/重复/回滚合成测试；严格回执校验当前fingerprint/facts/用户启动与证据。真实不同Agent客户端0，SDK不是实际Agent。仅用户可启动/连接两位客户端 |
| H | IN_PROGRESS | 依赖版本+哈希、构建清单、容器与漏洞扫描、运维/回滚/权利边界、永久证据包和共享交接；完整发布FAIL，需继续剩余工作后才最终REVIEW_REQUIRED |

## 已核验结果（同一已验证代码）

- [WZ Master 43141347240](https://github.com/corwong1103-alt/bazi-offline/actions/runs/43141347240)：7/7作业SUCCESS（baseline、contract、unknown_time、sdk、tls、container、public_reference）。
- [CI 43141347258](https://github.com/corwong1103-alt/bazi-offline/actions/runs/43141347258)：开发门禁SUCCESS；它仍如实报告旧Group3缺成品为SKIP/PARTIAL，不代表发布通过。
- [Strict Product Release 43141347228](https://github.com/corwong1103-alt/bazi-offline/actions/runs/43141347228)：**FAIL**；33项中28通过，2失败、3阻塞。旧tools/accept.js **11/12 FAIL**，唯一不达标行是L2-05；旧release七组要求无SKIP，仍失败。
- 原144盘四柱/命宫/身宫/交运/十二步大运100%；派生357/357；52公开参考（16+36、52组不同出生时刻/性别/晚子设置）关键冻结字段100%。参考不涵盖全域、不是现实预测实证。
- L4边界/未知时辰、L5算法出处与参考日期门禁PASS。旧20条日期初始未知并真实失败，随后从2026-10-15同期报告/日志找到20/20同ID同四柱证据；只确认会话日，不用Git日期或捏造EXIF。删除/替换日期仍失败，见GOLDEN-DATE-RECOVERY.md。
- 当前容器固定Node22.23.5-trixie-slim digest68c76cfad89921b927eae28ba21407475e29d0ce450afcdbe70c1532db042b64；zlib1g固定安全更新1:1.3.dfsg+really1.3.1-1+deb13u1；npm/yarn移除。云端容器验证真实版本、非root、只读、4工具、MCP、52/52参考。
- Grype0.121.3同一2026-11-11数据库：旧bookworm有Critical2/High59；迁移+zlib补丁后 **Critical未检出、High58、Medium58、Low14、Unknown10、Negligible49**，共189条匹配。剩余风险未忽略、不声称无漏洞或全部可利用。
- HTTPS用受信任临时证书测试四API/MCP工具与鉴权；不受信证书明确拒绝。SDK1.32.2锁定依赖，仍SIMULATED。
- 两份公开合成工具报告完整性PASS：输入身份、核心事实、版本、批准规则决定、限制和原样Markdown均校验；错人/篡改/伪造负例拒绝。**不替代旧人话报告质量门禁。**
- 起运显示诊断52/52与完整计算时间存在精度通道差异，结果标DIAGNOSTIC_ONLY_NOT_ACCEPTANCE，不当作52次“算法错误”或秒级通过。公开v15_3两结果页只使用qiyunarr[0..3]加年/月/日/小时，出生秒先丢弃；未取得后端完整秒语义，详QIYUN-SEMANTICS.md。

## 永久证据（不依赖短期artifact）

完整machine release-audit、build-manifest、52行精度诊断、全部189条漏洞匹配索引已回读后版本化于[evidence/2026-11-12-code-1db53221](evidence/2026-11-12-code-1db53221/PROVENANCE.md)。release artifact13909104814 ZIP SHA256=0aea00739e43c9b3b35e359ad273d04b91967091b6a3829f1ccb6c38076487ba；容器artifact13908784635及其ZIP哈希见该索引。所有ZIP只在RAM处理，没有Mac工程文件。

重要RED→修复证据：日期字符串43132198553；26卡43132707193；独立边界30/32失败43133278730→36/36；协议配置43134534286；来源Schema43134636075与前缀数组漏验43135281839；指纹隔离43135139902；真实回执谓词43135379006；报告完整性43135907700；两宫误归43136330069；旧十神定义43137929745；冲突隔离43138874315；日期恢复43140929103。原失败参考保留，无阈值下调。

## 仍未完成，下一步不得跳过

1. **旧CLI真实成品与旧七项门禁**：需继续按现有spec/constitution完成真正的公开合成成品及对应解读包，满足禁词、精确本人溯源、跨报告重复率、身份、自证、12个有效板块及对象、逐句归属和行级2-gram。不得用新工具七类完整性检查替代，不编凑12段或自动批准969候选来刷绿。用户已明确拒绝替换方案。
2. **完整起运秒级依据**：现有H5显示实现不是服务器秒级oracle；继续独立补证/分清渠道，不恢复整小时截断破坏已100%交运文本，不擅自把尾项解释为已验证真值。
3. **真实双Agent**：需用户本人启动/连接两个不同兼容客户端；同批准端点、同版本/源Commit、同公开合成例，对照完整facts digest与fingerprint，上传实际证据及用户回执。执行者不得代启动、查接力凭据或模拟用户操作。
4. **生产授权与剩余风险**：无域名/云凭据/预算/公开上线/私人资料授权；只交付私有可部署候选。剩余High与发行商no-fix状态、OAuth限制、云端轮换/灾备/监控、现代转录/点校本及站点资料再分发权限均待明确评审。历史Git可能保留早期已移除报告，不擅自重写/强推历史。
5. **文档余项**：OpenAPI evidence请求内联描述仍需与实际MCP严格schema同步（additionalProperties/uniqueItems/pattern等）；运行服务实际拒绝更严格，已有负例。不要凭文档宽松描述放宽代码。
6. 继续同一WZ-MASTER-001，不新开任务、不重做A/C/D；完成全部获准工程和完整证据后才标REVIEW_REQUIRED，由ChatGPT一次整体审查；当前未达到该状态。

## 本轮授权、隐私与额度

SOP V1.2；本轮由用户明确恢复Codex，未调用/启动DSH、ZCode或任何其他Agent，未检查其凭据。用户已明确选择保留两套门禁，决议在ACCEPTANCE-CHANGES.md和Issue #6。

GitHub-only：GitHub API提交、Actions临时runner构建/测试，公共静态源码/合成响应及artifact仅RAM读取；未克隆、未向Mac/Vault写工程、报告、缓存、古籍副本，未删除用户原有资料。未购买资源、未公开部署或push镜像、未使用真实个人命例/凭据。

本检查点官方额度最近观测：5h剩余19%、周71%，进入提前保全区，未触≤15%时不虚报已停工。若后续实际≤15%，只做最小安全提交/状态更新/远端验证并PAUSED_QUOTA，primary_agent=NONE，next_agent=USER；推荐DSH仅供用户决定，不能自动启动。后续停工回执优先于本段观测。


</details>


</details>
