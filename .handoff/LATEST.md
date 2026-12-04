# Corplay2 四阶段优化 · 2026-12-04

- 本轮执行方：Codex，经用户确认由 DSH 交接。四阶段改动和本地门槛已完成，当前无执行中的修改。
- 分支：`feat/corplay-final-delivery`。共享记录见 [优化汇报](../docs/OPTIMIZATION_REPORT.md)，包含各阶段测试、兼容处理和外部门槛。
- 工程门槛 7/7，固定验收 12/12。Actions 处于禁用状态。注册客户端和传统专业审查仍待验证。
- 下一负责人由用户指定。后续工作从已推送分支和汇报恢复。

---

# WZ-MASTER-001 · 2026-12-02 DSH 接手最终交付检查点（10:00 更新）

status: IN_PROGRESS
delivery: PARTIAL
primary_agent: DSH（用户于 2026-12-01 16:45 指定接手最终交付）
branch: feat/corplay-final-delivery（不合并 main、不发 Release）
head: 1097f57

- 古籍底库：**9 部 / 24,495 段**（穷通宝鉴 120/120 + 8 部公版 + 紫微斗数全书）；
  逐书 SHA-256 fail-closed；主题索引 29 主题 / 118 段（逐字校验）。
- 按盘按题：BM25（b=0.3）+ 体系路由 + 主题加权 + 盘面定向；`corplay_knowledge`
  支持 question/pillars 与 topic；`analyze.evidence_pack` 有 `classic-passages` 与
  `decision-brief`。
- 判断层（仅朱鹊桥流派内，均带出处，不产出成破/取用裁决）：
  `zhuqiao-strength`（旺弱+扶抑，ZQ-STRENGTH-01..04 / ZQ-CJ-YONG-01）、
  `zhuqiao-timeline`（大运 12 步 + 流年 10 年：盖头/截脚、冲/刑/害、六合/三合、合化条件 a）、
  `geju-conditions`（格局条件索引 **95 条**，M/ZG/QS/CX/YX/SC，逐字校验）、
  `decision-brief.claim_checklist`（allowed/forbidden/required）。
- 公开仓：https://github.com/corwong1103-alt/corplay（默认分支 feat/corplay-final-delivery，
  全历史脱敏、无 PR refs）；旧仓 bazi-offline 因 PR refs 仍含旧提交而保持私有。
- 脱敏：真实生日→1993-05-12 02:00 / 1995-09-08 04:00；核心指纹 5ed213f4…
- Web 输入区（2026-12-03）：出生时间改为年/月/日/时/分五列选择；新增「时辰不确定」
  （引擎拒绝未知时辰，不冒充 00:00）；行式紧凑表单、胶囊/开关、更多设置折叠、经度条件显示。
  截图参考 corwong1103-alt/wenzhen；`web/server.test.mjs` exit 0，未做浏览器点击验收。
- 多 agent 协助（4 个）：紫微条件索引 37 条、召回诊断（死代码 + 三批 holdout 已污染）、
  代码审查（4 个 S1）、规则核查（岁运并临/合化 b/流月/胎元/起运/紫微化科）。
- 已修 S1：三刑双向表、午未化火、decision-brief 流派门控、unknown 误标 pass、
  旺衰重复条目、格局名统一、ANALYSIS_ID、检索死代码接线。
- 评测：30 题 runner **30/30 PASS**（cli_stdio，registered_client=NOT_RUN）；
  召回三批 holdout 均已被开发使用（T 80.0/93.3/86.7），**需新建第四批才能对外声称**。
- 门禁：`bash tools/ci.sh` 7/7；`node tools/accept.js` 12/12；`test-local.sh` exit 0；
  安装/doctor/MCP/卸载、Web API、证据包 CLI 校验均实测通过。
- 未完成/阻塞：格局成破与取用裁决（需专业规则+人审）、其他流派、合化条件 b、
  岁运并临口径（有出处但两读）、流月/流日（无出处）、真实注册客户端、第二客户端、
  专业人审、召回归一化验证。

---

# WZ-MASTER-001 · 2026-12-01 Codex 底本与本机回归检查点

status: IN_PROGRESS
delivery: PARTIAL
primary_agent: Codex
registered_candidate: a006a46455eee01016ef82c0b8a06617ed66a844
source_checkpoint: aae67c0f599420f6ebebac1943e72bfca8bea1bd

- 甲酉、甲戌、甲亥、甲子、甲丑已接入 1937 年底本页锚和部分事实筛查。成局、制化及完整取用保持未知。详见 [底本校读](../docs/wz-master/evidence/local-multisystem/codex-20261201/SOURCE-QIONGTONG.md)。
- 隔离源码 2e083eabf3073d80cd105db0eb8726f10d067e1a，Node 22.23.5，安装同锁紫微依赖后运行 tools/test-local.sh 退出 0，紫微 20/20。本机原始日志 /private/tmp/corplay-codex-regression.iiRU6w.full.log。首轮隔离复验漏配紫微依赖并因 E_NOT_SUPPORTED 停止；补齐后通过。甲丑 aae67c0 的 reading-pattern.test.mjs 通过，其全量随最终同一候选执行。
- [当前验收矩阵](../docs/wz-master/evidence/local-multisystem/codex-20261201/CURRENT-GATES.md)保留原门禁。全部剩余范围延续下列接管主线，未提请整体审查。

---

# WZ-MASTER-001 · 2026-12-01 Codex 实际接管检查点

status: IN_PROGRESS
delivery: PARTIAL
primary_agent: Codex
registered_candidate: a006a46455eee01016ef82c0b8a06617ed66a844
source_checkpoint: 8ba8ace0efb3bbdbd0ea351a0f3a3e1bc9df2f5d

13:49:10 +08 Codex 实测五小时剩余 96%，周剩余 99%。已快进至审查交接 d68b36d 并确认注册端加载 a006a46。已取代表性真实工具轨迹，定位八字成破与原典缺口，修正合参观点字段并完成专项红绿验证。五仓 Actions 回读均关闭。证据见 [接管实证](../docs/wz-master/evidence/local-multisystem/codex-20261201-takeover/README.md)。

余项沿下列审查接力主线继续。最终冻结包与完整本机回归、同候选业务验收、独立检索召回、120 组合原典和决策补全、其余术数及起运边界仍待完成。当前仍使用原注册包，合参修复未进入该包。无需改旧安装即可沿用既有注册与回滚证据。

---

# WZ-MASTER-001 · 2026-12-01 用户指定 Codex 接力 / 检查点22审查

status: USER_SELECTED_CODEX_PENDING_ACK
delivery: PARTIAL
primary_agent: NONE
next_agent: Codex
previous_agent: ZCode
previous_checkpoint: 2dd6b8fa33e6ebb36ce65060523620f532aff6e3
tested_candidate: a006a46455eee01016ef82c0b8a06617ed66a844
quota: UNKNOWN
agent_start_switch_policy: USER_ONLY

ZCode 检查点22报告已读，13:2x 观测5h剩51%、周32%，按报告已停止新增开发（不是15%触线）。用户指定下次由 Codex 继续同一[完整主任务](../docs/wz-master/CORPLAY-LOCAL-MULTISYSTEM-TASK.md)，不修改范围、不拆单。先同步最新远端及确认无并发开发。保留所有有效工程证据、旧安装与本机资料。当前仅接力派发，未启动 Codex，实际额度 UNKNOWN。

## 已核销及审查纠偏（不重复开发）

- a006a46 Mac 隔离安装、doctor、B01 Web/CLI/stdio 原始回执的 facts_sha256 49fddb85…、analysis_sha256 9e99cfdb23d9446f6261f233768f99f11c17c9c4c5a8a11c55c7ac86c21d3d42 一致；Web 证据导出报告86记录 valid:true。工程回归退出0为执行报告，非本次独立复跑。紫微运限宫名错索引已修；R01失物已加入伏吟条件及元首反例，不能视为已完成元首盘失物判断。M04补跑与Z05重复统计已更正。
- [30题对账](../docs/wz-master/evidence/local-multisystem/zcode-20261201-benchmark/README.md)是3ffb4b2 stdio直连 + 后续若干修复版本回执，不是同一 a006a46 的完整30题真实注册NL；不要将30/30局部判据PASS当产品通过。12条knowledge-lock一致证据来自b895726，证明锁一致而非古籍原文/适用结论全部正确。保留这些证据，不重跑不受影响的单元项。
- 起运已实测120节气、同锚点10/10折算。8例方向/节名一致的最大差250.920秒；两同分钟边界差9.84/9.91年，D1披露已完成，秒级等价FAIL仍在。保留问真兼容，不未经授权覆盖旧算法，继续原任务的独立口径验证及边界风险处置。
- 1937底本PDF33（甲酉）已目验，不能等同120组合正文核验；本机底本已存在，不重复找同版。Windows/Linux N/A。
- 代码审查 compare-domains.mjs：agreement 由各自前提是否有任一pass的布尔相等决定，shared_conclusion永远insufficient_evidence。两个不同命题同时成立/不成立不代表传统观点一致或矛盾。仅保留此为结构前提对照；不要让Agent误读consistent/divergent，明确分离领域观点和前提状态。有共同可比命题及双方独立来源/适用条件才作观点对照，否则如实不足。B04/B05/B09等局部unknown通过不证明完整旺衰取用。原任务H/G/J仍有可执行产品缺口，不能称全部外部阻塞。

## 续接唯一主线

1. 用户自行重启Codex后核对 corplay_wz_master_001 已实际加载 a006a46（包6b935647…、核心f332c3b8…、B01分析摘要如上），而非旧进程。以30组预登记普通中文问句走真实注册MCP→动态古籍→条件/反证→完整Agent人话→事实/原文/推论核验，存真实轨迹和完整报告。对当前已知缺口先用代表性样本定位再修复；最终同一冻结候选完整适用业务验收。开发者已见旧11留出题判据，不宣称真正盲测；保持原30组，并以独立未用于调参的补充验证/人工审核核实泛化（不扩产品范围）。独立核心召回分母、≥95%及原门禁必须实测，不把自评/锁一致当金标。
2. 连续完成原任务剩余八字旺衰/格局成破救应/调候扶抑用神喜忌/岁运，以及《穷通宝鉴》原范围120组合的合法底本核验与可用条件，区分专业审核、可执行条件和研究证据；不发明权重。合参六领域真实解释、紫微剩余适用条件、六爻用神旺衰与其他现有问事（元首失物等）按原任务及实际案例销项，不新增术数；有依据则完整解释，确无证据则明确具体原因。起运边界按上项核验。
3. 最终Mac同冻结源/知识/依赖完整回归，原各入口/安装/回滚与证据门禁保留，复用未变化的有效证据。第二真实注册端由用户启动并授权配置，未跑单列；专业人审及两组同源裁决等真正外部阻塞单列。统一更新CURRENT-GATES、FINAL-REPORT、MANIFEST、PROJECT_STATUS、handoff、协调仓库，逐子项列真实证据/状态及影响，纠正旧历史矩阵的“全可执行范围完备”误导；保持历史，不自行ACCEPTED/合并/发布。

真实Codex额度20%提醒、15%停新增开发及非必要测试，保全推送回读；不启动其他Agent、不新增付费、五仓Actions关闭、仅当前Mac、保护用户配置。全部可执行范围连续完成后一次整包REVIEW_REQUIRED；原门禁不删。当前用户仅指定Codex为下次执行者。

---

# WZ-MASTER-001 · ZCode 检查点 22 / 检查点 21 整改与最终整包（2026-12-01）

status: REVIEW_REQUIRED
delivery: PARTIAL（可执行范围完备；真实注册客户端自然语言基准与专业人审单列）
primary_agent: ZCode
checkpoint_head: a006a46455eee01016ef82c0b8a06617ed66a844
final_candidate: a006a46455eee01016ef82c0b8a06617ed66a844（包 6b935647…，前缀 /tmp/corplay-zcode-20261201/final/candidate-a006a46，doctor PASS；B01 指纹重固定 analysis_sha256=9e99cfdb…，facts 49fddb85 不变）

- 记录时间 2026-12-01 13:3x +08。额度：glm-plan-usage 13:2x 观测 5h 剩 51%、周窗剩 32%（lite，最低窗口），未触线；本检查点后停止新增开发。
- 整改①（30 题对账）：上轮实为 29/30 ID（Z05a/b 同题两子例、M04 未跑）——M04 已补（Agent 不调工具追问+产品 E_DIVINATION_INPUT 负例），README 增 30 题逐题对账表并更正统计（历史保留）。
- 整改②（起运更正）：250.920 秒=8 个方向与节名均相同样本最大端到端差（year-crossing-reverse），非例 B；例 A/B 独立口径分别为 2033-12-02 19:41:56.760 / 2034-01-03 06:59:50.400（差约 9.84/9.91 年）；pillars.js 新增 D1 局限 caveat（用户可见披露，算法未动）；秒级等价维持 FAIL。
- 整改③（合参+引用）：compare-domains 证据级 consistent/divergent（basis 指明依据与方向）+ 缺侧指名缺据（紫微同宫前提扩至五域，短语逐字对照）；差分测试含正例/双方向反例/不足例；12 条实际引用与 knowledge-lock 交叉核验 12/12 一致（citation-lock-verification.json）。
- 整改④（整包验收，仅本 Mac）：a006a46 冻结+全新隔离安装 doctor PASS；B01 同样本三通道（真实浏览器 Web 表单提交/继续阅读/导出证据包→verifyEvidencePack valid:true 86 记录；CLI；MCP stdio）identity/observations 全等、指纹 9e99cfdb 一致；corplay_wz_master_001 注册回读已指向最终前缀（旧前缀保留可回滚）。真实注册客户端自然语言基准 NOT_RUN——须用户重启客户端加载新注册（最小操作：重启 Codex；ZCode 端如需实测须用户确认后改 ~/.zcode/cli/config.json 的 corplay 入口并重启）。
- 整改⑤（单份交付）：MANIFEST/最终报告检查点 22 节/本文件/Issue #6 回执为唯一当前整包结果，旧证据分列保留。
- 核心引擎指纹因 D1 披露行重固定：5d6398ca… → f332c3b8…（算法未变，rename/coexist 测试与 PROJECT_STATUS 同步）。干净树全套 test-local.sh 退出 0；五仓 Actions 回读 false。
- 请 ChatGPT 以最终报告「检查点 22」节 + benchmark README（含 30 题对账更正）为审查入口。NOT_RUN 单列：真实注册客户端 NL 基准（用户重启后）、专业人审/底本校勘、召回分母、两组同源人裁、独立起运逐秒 oracle。Win/Linux N/A。

---

# WZ-MASTER-001 · ZCode 检查点 21 / REVIEW_REQUIRED 重提交（2026-12-01）

status: REVIEW_REQUIRED
delivery: PARTIAL（可执行范围完备；外部阻塞项单列）
primary_agent: ZCode
checkpoint_head: b89572630327cc28cadb610b8c1495449b49a096
final_candidate: b89572630327cc28cadb610b8c1495449b49a096（包 4420d67f…，隔离前缀 /tmp/corplay-zcode-20261201/candidate-b895726，doctor PASS）

- 记录时间 2026-12-01 12:44 +08。额度：glm-plan-usage 官方插件 12:44 观测 5h 窗口剩 72%、周窗剩 37%（lite），未触线但周窗为最低窗口，收束后停止新增开发。
- 30 组 BENCHMARK V1 同候选（3ffb4b2 安装）复验完成：28 例 PASS + 2 例发现真实缺陷（紫微 timing_scope 宫名错索引；大六壬失物无产品桥接）——两缺陷在 `6b2e7ec` 修复并红绿测试锁定；证据与 37 份原始回执在 evidence/local-multisystem/zcode-20261201-benchmark/。
- 《穷通宝鉴》1937 影印本 PDF33 目验（丁→丙→庚次序+癸透制丁/丙透无癸分支与 edition_check 一致）；起运分钟/秒边界收口（问真兼容 D1 分钟口径测试钉定，独立逐秒路径保持对照层，CALENDAR.md 处置决定）。
- 最终冻结候选 `b895726` 新隔离前缀安装 doctor PASS；B01 指纹重固定 `7aed2319…`（facts 49fddb85 不变，差异源于两修复进入分析响应路径）；Z05a/Z05b/R01 修复安装级回执 PASS。干净树全套 test-local.sh 退出 0。五仓 Actions 回读 false。
- NOT_RUN 保持（不冒认）：真实注册客户端重载（第二真实客户端）、专业人审/底本校勘、检索召回分母、两组同源正本人裁、独立起运逐秒 oracle。Win/Linux N/A（用户取消）。
- 请 ChatGPT 以工程报告「REVIEW_REQUIRED 重提交（2026-12-01）」节 + zcode-20261201-benchmark/README.md + codex-20261201/CURRENT-GATES.md 为审查入口。执行 Agent 保持 ZCode 在线但停止新增开发，按审查结论处置。

---

# WZ-MASTER-001 · 2026-12-01 ZCode 实际接管回执（第四次 ZCode 接手）

status: IN_PROGRESS
delivery: PARTIAL
primary_agent: ZCode
agent_session_acknowledged: true
previous_checkpoint: aa678531805401a2393eb3cbf3a0e07836537a59
tested_candidate: 3ffb4b2447631ec2ca50b1311aef5f2a4a7a6491

- 记录时间 2026-12-01 12:16 +08。用户指定 ZCode 接手，已 ff-only 快进至 aa67853，工作树仅历史未跟踪输出（原样保留）。
- 实际额度：glm-plan-usage 官方插件脚本（凭据 ~/.zcode/glm-plan.env），2026-12-01 12:0x +08 观测：5 小时窗口已用 4/2000（剩 99.8%）、周期窗口已用 5775/10000（剩 42%），plan lite，最低窗口 42%，未触 ≤20%/≤15% 线。
- 版本核验：候选 3ffb4b2 隔离前缀 /tmp/corplay-final.6xO8DK/candidate-3ffb4b2（包 SHA 2383d3ae…，doctor 155 文件）。经同一 mcp-stdio 入口复跑 B01：facts_sha256=49fddb85…、analysis_sha256=e5895058086fd31a730bed45c6d3478900b810f521ac30a1a87b28774bfac2ee，与 MAC.md 预期指纹逐位一致——确认本轮测试对象是 3ffb4b2，不是旧版本。ZCode 会话自身 `corplay` 注册仍指向旧 2.0.0（用户配置不动、不测旧版）；本轮业务复验全部经候选注册端同入口 stdio 完成，真实注册客户端重载保持用户门禁，不冒认。
- 五仓 Actions 回读全部 enabled=false。Codex 注册表 corplay_wz_master_001 回读指向新候选前缀；旧前缀与基线保留。
- 续接（原任务全部剩余）：①30 组基准同候选复验（19 开发集重跑 + 11 留出集首跑）→ ②八字旺衰/格局/取用/喜忌/岁运决策补全 → ③《穷通宝鉴》1937 影印本正文/条件/反证核验 → ④起运分钟/秒边界处置（保留问真兼容口径+独立口径正反例登记）→ ⑤紫微余宫位、六域合参、问事证据桥接（大六壬失物）→ ⑥当前 Mac 最终安装与完整回归 → ⑦统一最终报告 + 一次 REVIEW_REQUIRED。
- 本条为实际接管回执，未修改产品源码。

---

# WZ-MASTER-001 · 2026-12-01 用户指定 ZCode 接力

status: USER_SELECTED_ZCODE_PENDING_ACK
delivery: PARTIAL
primary_agent: NONE
next_agent: ZCode
previous_agent: Codex
agent_start_switch_policy: USER_ONLY
previous_checkpoint: 113e7102a1f81c228d6fcc13fb41f8ff092f531b
tested_candidate: 3ffb4b2447631ec2ca50b1311aef5f2a4a7a6491
quota: UNKNOWN

Codex 12:07:32 +08 实测5小时剩15%、周剩87%已按规则停工。用户指定 ZCode 接续同一个最终优化完整任务。原[主任务](../docs/wz-master/CORPLAY-LOCAL-MULTISYSTEM-TASK.md)不改、Mac 单机范围不改；先读[当前矩阵](../docs/wz-master/evidence/local-multisystem/codex-20261201/CURRENT-GATES.md)、[注册端实际失败及修复](../docs/wz-master/evidence/local-multisystem/codex-20261201/REGISTERED-CODEX-FIRST.md)、[Mac候选](../docs/wz-master/evidence/local-multisystem/codex-20261201/MAC.md)、[起运对照](../docs/wz-master/evidence/local-multisystem/codex-20261201/CALENDAR.md)、[底本](../docs/wz-master/evidence/local-multisystem/codex-20261201/SOURCE-QIONGTONG.md)和 BENCHMARK.md。回读最新远端及本地实际状态，保护旧配置、现用前缀和本机1937年影印资料；不并行编辑，不重做已通过工程与参考调研。

接力第一步：用户启动 ZCode 后确认注册真实 MCP 指向最新候选，按实际注册配置核验源码、包摘要及 B01 analysis_sha256 e5895058086fd31a730bed45c6d3478900b810f521ac30a1a87b28774bfac2ee（如新源码则重新固定预期），勿测旧进程。当前 Codex 旧会话的18组基线调用不是通过数，不是新候选复验；30组预登记及11组留出集、独立金标与召回指标均继续。先复验已修实际失败，连续处理完整旺衰/格局/用神/岁运及《穷通宝鉴》120组合所需底本、条件/反证；再按原矩阵核销紫微、六域合参和现有问事（尤其大六壬失物），完整验证报告。独立120节气、10组折算已实测；分钟/秒级边界2例及约十年差异必须明确保留原问真兼容口径，评估独立精确口径及正反例，不未经授权覆盖既有算法或冒认逐秒通过。全部原适用门禁和30例复验保留，第二真实客户端须实际同候选验证且由用户控制启动，Codex 基线不能冒充新版通过；专业审核/版权/可靠底本等真实阻塞单列。只在当前Mac完成交付，Windows/Linux N/A。不拆单、不新增术数、不重复开发、不擅自降低门禁。依据实际新证据持续核销并一次提交 REVIEW_REQUIRED，不自行 ACCEPTED。

接管及检查点用真实 ZCode 额度源（glm-plan-usage）观测最低适用窗口；≤20%提醒，≤15%立即停止新增开发/非必要测试，保全、推送、回读及交接后停止。UNKNOWN不编造。五仓 Actions保持关闭并核验，不新增付费、不启动其他Agent、不覆盖旧安装/用户配置。当前仅用户选择接力，尚未实际启动或确认ZCode额度。

---

# WZ-MASTER-001 · 2026-12-01 12:07 +08 Codex 额度暂停

status: PAUSED_QUOTA
delivery: PARTIAL
primary_agent: NONE
previous_agent: Codex
next_agent: USER_SELECTED
work_branch: feat/corplay-local-multisystem
pre_pause_head: 4c388d208482d2d003cfbcf22c19966debcab878
tested_candidate: 3ffb4b2447631ec2ca50b1311aef5f2a4a7a6491

- Codex 本会话限额事件 12:07:32 +08，5 小时窗剩 15%，周窗剩 87%。20% 提醒已发，遵守用户 15% 门槛，停止新增研究、开发和非必要测试。仅提交、推送及远端核对。Agent 启停与选择由用户完成。
- 基线有 18 组实际注册调用，有通过也有失败；B01 完整 102 页、306 片段还原 86 记录，跨盘游标被拒。30 组预登记及 18 个历法字段参照已保存。新候选完整 Node 22.23.5 工程回归退出 0，在 Mac 已隔离安装、doctor 和网络拒绝的 CLI 实跑；新候选的真实注册复跑未发生。业务、引文完整度、知识评分、第二真实客户端及专业审核尚未达整体交付，不能提交 REVIEW_REQUIRED。
- 临时用户批准注册 `corplay_wz_master_001` 已指向新前缀；旧候选前缀保留。回滚只将这一项指回隔离基线。恢复时先读[主任务](../docs/wz-master/CORPLAY-LOCAL-MULTISYSTEM-TASK.md)、[当前矩阵](../docs/wz-master/evidence/local-multisystem/codex-20261201/CURRENT-GATES.md)及[Mac 复验](../docs/wz-master/evidence/local-multisystem/codex-20261201/MAC.md)。核实实际可用额度及用户控制的客户端重载后，核对新指纹，再继续 30 组同一候选注册复验与具体整改。
- 五仓 Actions 最新回读关闭。工程与协调分支保留历史。资料扫描留在本机资料隔离区；GitHub 仅含有权分发的资料、页锚、哈希与合成证据。

---

# WZ-MASTER-001 · 2026-12-01 Codex 接管检查点

status: IN_PROGRESS
delivery: PARTIAL
primary_agent: Codex
work_branch: feat/corplay-local-multisystem
dispatch: f9c8f3215cbed96db8d48c06bbc4a3e0adf11684

已核对工程远端、安装同提交隔离候选，回读五仓 Actions 全关；用户已重启，当前聊天发现 CORPLAY 并完成 18 组基线真实注册调用。预登记 30 例，取得 1937 年《窮通寶鑑評註》扫描并登记书目、哈希和所见页锚。额度与技术范围见[基线](../docs/wz-master/evidence/local-multisystem/codex-20261201/BASELINE.md)。保持 20% 提醒/15% 停工门槛、仅用户启停其他 Agent。基线实测、原始轨迹、失败和局部修复见[注册端证据](../docs/wz-master/evidence/local-multisystem/codex-20261201/REGISTERED-CODEX-FIRST.md)。下一步继续解决旺衰与格局取用、合参与问事缺口、底本和独立金标，并在同一冻结候选注册端完整复验。

独立节气及折算对照已实跑，详情见[对照报告](../docs/wz-master/evidence/local-multisystem/codex-20261201/CALENDAR.md)。

当前可用 Mac 复验证候选为 `3ffb4b2447631ec2ca50b1311aef5f2a4a7a6491`，已装独立前缀，用户已授权的临时注册已迁移目标，当前会话仍是旧 MCP 进程，需要用户控制的重载。新候选含条件合参、问事、按记录分页和离线清单修复。曾于 11:59 +08 观测真实 Codex 五小时窗剩 32%、周窗 89%。无用户配置全量替换；回滚只将该临时注册指回基线前缀。

12:05 +08 实际额度 5 小时剩 19%、周剩 87%，已发提醒。最新候选精确提交本地工程完整门禁退出 0，注册端重载未完成，未越级将整体标为 REVIEW_REQUIRED。

---

# WZ-MASTER-001 · 2026-12-01 用户指定 Codex 最终优化与验收

status: USER_SELECTED_CODEX_PENDING_ACK
delivery: PARTIAL
primary_agent: NONE
next_agent: Codex
agent_start_switch_policy: USER_ONLY
previous_agent: ZCode
previous_checkpoint: 6eb899d28f0e7a543f00b24d8173b6f751386bbe
tested_source: c8038bfb49bcac1e0f12544361459f3e6add9a0e
quota: UNKNOWN
work_branch: feat/corplay-local-multisystem

用户批准在同一主任务完成最后优化与真实业务验证；当前 Mac 个人安装为唯一平台，Windows/Linux N/A；原范围缺失古籍（优先《穷通宝鉴》）按 Z-Library 书目线索和合法底本来源实际补齐，登记出处、权利及版本，版权不明不分发。完整任务见 [主任务最新首节](../docs/wz-master/CORPLAY-LOCAL-MULTISYSTEM-TASK.md)。30组独立业务基准、真实注册 Agent、八字知识决策与古籍、紫微合参及现有问事、独立起运、Mac 干净安装及统一验收，原门禁除跨平台不删。继承所有已实测成果，不重构、不拆单、不新增术数；修复紫微四化报告表述及协调状态。用户确认 ZCode 停止开发后自行启动 Codex；不擅自启动其他 Agent。20%提醒/15%停工保全、五仓 Actions关闭、无新增付费、全部成果远端回读。当前仅文档派发，不是实际接管、运行或验收。

---

# WZ-MASTER-001 · ZCode 检查点 20 / REVIEW_REQUIRED 提交（2026-11-30）

status: REVIEW_REQUIRED
delivery: PARTIAL（可执行范围完备；外部阻塞项单列）
primary_agent: ZCode
checkpoint_head: c8038bfb49bcac1e0f12544361459f3e6add9a0e

- 记录时间 2026-11-30 21:4x +08:00。A–P 逐项验收矩阵与外部阻塞清单已写入工程报告（REVIEW_REQUIRED 节）；MANIFEST execution_status=REVIEW_REQUIRED。全可执行范围完成、干净树全套门禁退出 0（本检查点前最后一次复跑留档）。额度：21:22 观测 5h 剩 53%、周剩 44%（lite），未触线。
- 请 ChatGPT 独立整体审查：以工程报告 REVIEW_REQUIRED 节验收矩阵为准，逐项核对证据路径；外部阻塞六类已单列（真实注册 Agent 双客户端、独立起运秒、专业人审/底本校勘、Win/Linux、调候原文层、制化轻重评分），不冒认通过。
- 执行 Agent 保持 ZCode 在线但停止新增开发；后续按审查结论处置。

---

# WZ-MASTER-001 · ZCode 检查点 19（2026-11-30 · B 紫微运限取文）

status: IN_PROGRESS
delivery: PARTIAL
primary_agent: ZCode
checkpoint_head: 494600e577e7bf11e325bed44596e104baf227e0

- 记录时间 2026-11-30 21:3x +08:00。B 批次运限取文落地（494600e）：corplay_ziwei 响应新增 timing_scope——当前大限/流年所在宫支、宫名（iztro horoscope @ 参考日）+ 卷三限运口诀三条逐字引文（ZW-YS-01/02/03，oldid 2268626，L107/L110/L118）；解读合同禁限运吉凶断语。差分验证：同盘参考年 2026 vs 2032 → 大限宫申→未、流年午→子翻转；引文齐备。
- 实测：提交后干净树全套退出 0（新增 timing_scope 断言组）。
- 额度：glm-plan-usage 官方插件脚本，21:22 观测 5h 剩 53%（已用 47%）、周剩 44%（lite），未触线；持续小步。
- 续接：G 全闭环收束——汇总 A/B/E/K-L/N 各批状态 → 统一最终报告 + 验收矩阵 + REVIEW_REQUIRED + ChatGPT 整体审查（下一步唯一主线）。A 余项（制化轻重/旺衰评分器）、底本人工校勘、真实注册 Agent、跨平台、独立起运秒均维持登记 NOT_RUN/BLOCKED 或证据层缺口。

---

# WZ-MASTER-001 · ZCode 检查点 18（2026-11-30 · 修复与整包验收）

status: IN_PROGRESS
delivery: PARTIAL
primary_agent: ZCode
checkpoint_head: 6981e1381790e960c4622632881162eb0c3524e0

- 记录时间 2026-11-30 21:2x +08:00。用户三项审计指令落地（e98dd2c+本证据提交）：
- **①紫微读表修复+重跑**：修掉纯数据行截断与双重累加两处解析缺陷；内建子宫三元组硬验证（天机=庙、紫微=平和、太阳=落陷）与 14 主星全配守卫；重跑 168 格=168/168 一致、0 分歧、0 未对拍；131 伪差撤销，v1 报告标注废弃保留；测试移除预设数量。
- **②八字解读修正+反例**：按 roots-peers 工具输出更正样例（两处通根：年柱辰乙、时支未乙；比劫印星另列），README 带修前修后注记；反例测试锁定（两根精确、午酉非根、永不再现「三处」）。
- **③整包验收**：干净隔离安装固定版本（product 3.0.0/engine 1.3.6）；同一样本 CLI/MCP stdio/Web 回环三通道 facts_sha256 与 observations 全同（49fddb85…）；梅花同卦换题（升之泰，合作→MH-QIUMOU-01 / 出行→MH-CHUXING-01）；doctor exit=0；卸载按 --preserve-extras 文档行为执行（校验文件移除、可选依赖保留）。
- 总报告（本批次一份）：evidence/local-multisystem/zcode-20261130-finalrun/REPORT.md，含修前修后、实测版本、通过项清单与未跑/受阻项表。
- 实测：提交后干净树全套退出 0。额度：20:47 观测 5h 剩 98%（新窗）、周剩 54%；21:1x 消耗中未触线。
- 续接：B 紫微运限续批 → G 全闭环收束 → 统一 REVIEW_REQUIRED + ChatGPT 整体审查。NOT_RUN 五项保持真实（真实注册 Agent、独立起运秒、专业人审、Win/Linux、底本人工校勘）。

---

# WZ-MASTER-001 · ZCode 检查点 17（2026-11-30 · ⑤庙旺异本批次）

status: IN_PROGRESS
delivery: PARTIAL
primary_agent: ZCode
checkpoint_head: 15b8b66022f490365c4a3e83aa1401e69ffe2fbd

- 记录时间 2026-11-30 20:1x +08:00。⑤庙旺异本核验批次完成（15b8b66）：从钉定卷二快照解析「庙/旺/得地/利益/平和/不得地/落陷」七级十二支总表（单字星缩写、转排电子版的多行缓冲合并；3 处转录冲突逐条登记不静默修正）→ data/quotes/ziwei-brightness.json（stored_sha256 完整性+打包）。iztro 2.6.5 全网格对照（168 对可达组合全覆盖）：147 可比中 **16 合 / 131 分歧**——卷二七级总表与 iztro 六级亮度为系统性异本口径，逐格登记于 evidence/local-multisystem/zcode-20261130-brightness/comparison.json（两侧均不改）。口径注记：卷二「落闲」枚举与七级总表为同书两种口径并存；本登记仅比对 14 主星。
- 实测：提交后干净树全套退出 0（含 brightness 层完整性/辰行抽查/131 分歧登记断言）。
- 额度：glm-plan-usage 官方插件脚本，19:58 观测 5h 剩 40%（已用 60%）、周剩 57%（lite）；接近未触线，20:52 窗口将重置；持续小步。
- 续接：B 紫微余项（运限/星曜组合领域解释续批）→ G 端到端收束 → 全闭环后 REVIEW_REQUIRED + ChatGPT 整体审查。A 闭环余项（制化轻重/旺衰评分器）为证据层缺口维持登记。NOT_RUN 五项保持。

---

# WZ-MASTER-001 · ZCode 检查点 16（2026-11-30 · A 闭环第二批）

status: IN_PROGRESS
delivery: PARTIAL
primary_agent: ZCode
checkpoint_head: 38d3d80914f177f9b96a27f36498ae1d1befdbe7

- 记录时间 2026-11-30 19:1x +08:00。03A 第二批（38d3d80）：①救应观察——正官格破格在场时逐字记录救应候选（比肩/劫/印，引用 ZQ-JP2-YUNCHENG-10 pdf:263「有比肩庶几有解」作 locator），救应是否成立保持 unknown；无破格则不出该块。②喜忌条件式链 xiji-conditional——以 pdf:186 扶抑方向句（「干弱则求气旺之藉，有余则欲不足之营」）为规则基础，旺衰未核前帮扶向与克泄耗向**两向并列**，不择一、不定论；调候候选按 BZ-RULE-000048 批准次序标记优先（表命中 pass/未覆盖 unknown）。两链均并入 bazi-integrated（unknown 计数增至 12 项逐条保全）。③调候原文层扩库：维基文库查无《窮通寶鑑》书目（revid MISSING）→ SOURCE_PENDING 如实登记，不冒认。
- 途中两个实现事故已当场修复：rescue 注入重复声明（去重）、visibleGans 无 i 属性用 PILLAR_POS 反查。
- 实测：提交后干净树全套退出 0（新增 A-loop 2 断言组：救应观察/两向喜忌/综合链纳入）。
- 额度：glm-plan-usage 官方插件脚本，18:47 观测 5h 剩 51%（已用 49%）、周剩 59%（lite）；接近但未触 ≤20% 线；窗口 20:52 重置。
- A 闭环剩余真实缺口：制化轻重（pdf:214/303）的量化判据属专业裁决范畴（底本+人审 NOT_RUN），喜忌定论依赖旺衰评分器（证据层缺口）。A 可执行范围在已批证据边界内接近完备。
- 续接：A 收尾确认 → ⑤卷一格条庙旺异本 → B 紫微余项 → G 端到端 → 全闭环 REVIEW_REQUIRED + ChatGPT 审查。

---

# WZ-MASTER-001 · ZCode 检查点 15（2026-11-30 · A 闭环可执行范围完成）

status: IN_PROGRESS
delivery: PARTIAL
primary_agent: ZCode
checkpoint_head: 1d48eef16cf384f1cd10e3c5b366eb41ab72ef55

- 记录时间 2026-11-30 19:0x +08:00。续作指令 03A 可执行范围首批完成（c658d5b+0cc4364）：调候查读链（120 表 lookup_only+差分+流派隔离）、整盘综合链 bazi-integrated（八链汇总+pattern 名目+岁运关系 years_summary+unknown 逐项保全+核验字段）、useful 节接线、综合解读样例与引用核验表（chain evidence README 追加）。A 闭环交付形态=计算事实+取格名目+调候候选+旺衰观察+岁运关系+综合记录+unknown 清单，全部经差分与隔离测试。
- A 仍余（真实缺口，非计算缺口）：成破救应制化的更多批注证据批次（渊海 L263 段已用于正官破格；救应句证据层待扩）、喜忌受限表述的规则化、调候原文引文层扩库（当前仅丙子月种子）。按 03A 于下一批次继续。
- 实测：提交后干净树全套退出 0。额度：18:3x 观测 5h 剩 62%、周剩 61%（lite）；19:0x 复读 5h 剩 55%、周剩 60%，未触线。
- 续接：A 余项批次 → ⑤卷一格条庙旺异本 → B 紫微余项 → G 端到端收束 → 全闭环后 REVIEW_REQUIRED + ChatGPT 整体审查。

---

# WZ-MASTER-001 · ZCode 检查点 14（2026-11-30 · A 八字闭环第一批）

status: IN_PROGRESS
delivery: PARTIAL
primary_agent: ZCode
checkpoint_head: c658d5b388d32e7223f37baae0730d6bf3a98058

- 记录时间 2026-11-30 18:4x +08:00。续作指令 03A 首批（c658d5b）：调候查读链（穷通宝鉴 120 表引擎数据层，干支键直查，lookup_only 范围；候选给表定值、成立与否保持 unknown；BZ-RULE-000048 调候先于强弱次序为批准依据；朱鹊桥流派隔离）；整盘综合链 bazi-integrated（汇总八条已核链的 status/unknown 计数/引用为一条结构化综合记录——不新增断语，证据缺口逐项保留并索引）；useful 节展示表定候选。差分验证：甲酉 vs 甲寅候选不同；样张综合链含 zhenguan-pattern 名目、8 项 unknown 保全。甲酉表值字符串形态已归一。A 闭环尚余：岁运链（yuanhai-timing 已有）与综合链的显式联通、格局成破救应制化的更多批注证据、喜忌的受限表述——按 03A 要求继续本模块直至可执行范围完成。
- 实测：提交后干净树全套退出 0（新增 A-loop 断言组）。
- 额度：glm-plan-usage 官方插件脚本，18:3x 观测 5h 剩 62%、周剩 61%（lite），未触线。
- 本条为检查点，未提交整体审查。

---

# WZ-MASTER-001 · ZCode 检查点 13（2026-11-30）

status: IN_PROGRESS
delivery: PARTIAL
primary_agent: ZCode
checkpoint_head: b8118ce4fc9c6ff8fd285b208a5e320627c8fde0

- 记录时间 2026-11-30 17:4x +08:00。接力项③增量（b8118ce）：六爻用神主题扩至六类——增刪卜易用神章（oldid 2100700 钉定，哈希已在层内）新增父母/兄弟/子孙三条逐字引文；主题映射加婚姻（男占以妻财为用，注明口径）/子女/父母/兄弟；多主题并列保持 ambiguous 不静默择一；用神引文并入 classical.quotes 统一消费。测试：婚姻→妻财条/子女→子孙条/歧义负例全过。另外修 sync manifest（zengshan 层哈希）并补交链路测试断言。
- 实测：提交后干净树全套 tools/test-local.sh 退出 0。
- 额度：glm-plan-usage 官方插件脚本，17:0x 观测 5h 剩 98%、周剩 69%（lite）；17:4x 窗口余量下降中，未触线。
- 续接：④八字完整旺衰取用调候岁运（最大项）⑤卷一未覆盖格条与庙旺异本③剩余问事算例；外部门禁保持。
- 本条为检查点。

---

# WZ-MASTER-001 · ZCode 检查点 12（2026-11-30）

status: IN_PROGRESS
delivery: PARTIAL
primary_agent: ZCode
checkpoint_head: 6d50a1deee470aa381d49e697b796f90e87358ab

- 记录时间 2026-11-30 17:2x +08:00。接力 18f03fe 项①+②落地（6d50a1d）：从钉定卷二快照抽取四个缺口宫位正文节（一命宫 94 条诸星入命诀、三妻妾 9、四子女 12、十二父母 12，行号精确锚点与 Codex 官禄/财帛锚同一文件坐标系；完整性哈希重同步）；ziweiPalaceText 域映射扩至六域；corplay_compare 六域双侧证据——每域同时携带八字领域条件（conditions，含 checks/citations）与紫微宫位引文（palace_passages，research_only 逐字带锚）。实测样张：性格/父母/事业/财运/婚恋/子女中 ≥4 域命中真实引文（官禄·天府、财帛·天相、妻妾·紫微、子女·天梁）；诚实状态保留（no_matching_passage）。测试断言 locator/卷二前缀/四新域覆盖。
- 实测：提交后干净树全套 tools/test-local.sh 退出 0。
- 额度：glm-plan-usage 官方插件脚本，17:01 观测 5h 剩 98%（新窗口）、周剩 69%（lite），未触线。
- 续接：③其余问事语义与独立算例增量 ④八字完整旺衰取用调候岁运 ⑤卷一未覆盖格条与庙旺异本；外部门禁保持。
- 本条为检查点，未提交整体审查。

---

# WZ-MASTER-001 · ZCode 实际接管回执（2026-11-30 · 第三次）

status: IN_PROGRESS
delivery: PARTIAL
primary_agent: ZCode
previous_checkpoint: 18f03fe717a41ef3a11b5f523413fc427ebf22a6
agent_session_acknowledged: true

- 记录时间 2026-11-30 17:0x +08:00。用户在本会话明确指示继续接管；已 ff-only 快进至接力头 18f03fe。Codex 停工点 c746b2e、实测源 3dc02e9 确认存在；继承九路意图映射、问题驱动取文、11 组禁网对照、49 条卷一行锚、火铃四组对照等全部已核成果。
- 实际额度：glm-plan-usage 官方插件脚本（凭据 ~/.zcode/glm-plan.env），2026-11-30 17:01 +08 观测：5h 窗口已用 58/2000（剩余 98%，窗口 15:52 后新开）、周期已用 3195/10000（剩余 69%），plan lite，最低窗口 69%，未触 ≤20%/≤15% 线。
- 远端核验：五仓 Actions 回读全部 enabled=false、无活动运行。共享工作区无已跟踪改动，未跟踪历史输出原样保留。
- 续接（按 Codex 交接清单）：①四个未接入的紫微领域取文 ②合参六领域各侧完整条件与反证 ③其余问事语义与独立排盘算例 ④八字完整旺衰取用调候岁运 ⑤卷一未覆盖格条与庙旺异本。外部门禁保持：底本授权/校勘、专业裁决、真实双注册 Agent、独立起运秒、Windows/Linux。
- 本条为实际接管回执，未修改产品源码。

---

# WZ-MASTER-001｜用户指定 ZCode 接力（2026-11-30）

status: USER_SELECTED_ZCODE_PENDING_ACK
delivery: PARTIAL
primary_agent: NONE
previous_agent: Codex
next_agent: ZCode
user_switch_decision: START_ZCODE
agent_start_switch_policy: USER_ONLY
work_branch: feat/corplay-local-multisystem
previous_checkpoint: c746b2e2c1644b37b97b5f78349cba0cdd7bdc11
tested_source: 3dc02e9234026b01886709c5acda689ab3131862
reference_checkpoint: 81249a8f4b00e56e08eea0c4d275455452a94081

Codex 于 16:46:30 +08 实测五小时剩15%、周期剩55%，已按规则停工保全。用户指定 ZCode 连续完成同一完整主任务的全部剩余内容。ZCode 尚待用户实际启动，当前实际额度 UNKNOWN。接管回读最新远端、保护本机已有未提交工作，核对完整任务、AGENTS、MANIFEST、下方历史交接及本轮实际证据；避免并发修改及重复开发。继承已实现的九路意图映射、问题驱动取文、11组禁网 CLI/MCP 对照、Web 主题差分、事实/引用回执校验、打包修复与安装、古籍和知识卡机器复核、49格例电子正行锚、11个候选及火铃对照。

唯一完整任务：[现行主任务](../docs/wz-master/CORPLAY-LOCAL-MULTISYSTEM-TASK.md)，fc65443b3bbe2ca04592894f66126698d6c5ccdb 的业务调用链优先合同及原 A–P、15项交付和全部门禁不变。按原任务连续完成全部余项，业务调用链仍优先：真实用户问句自动工具选择与参数处理、计算、动态检索、条件反证、实际 Agent 综合人话及事实引用核验；不能以关键词路由+手工传参、固定引文或简要结构解释冒充注册 Agent 全自动业务验收。重点完成八字旺衰取用调候岁运、紫微余四领域取文及卷一剩余格条适用条件/庙旺异版、合参六领域双方证据与实际综合对照、六爻完整用神旺衰取舍反证、其他问事语境及独立算例；原定知识资产/卡片底本权利与专业审查、独立起运秒级、真实双注册客户端、跨平台、安装及最终整体验收均保留。复用已核成果，不能将机器清洗正文/页锚核对冒称原本人工校勘。真实外部阻塞明确登记，继续全部可执行原范围，不新增需求、不分单、不重写已通过模块、不降低原门禁。全部可执行范围完成后才提交一次 REVIEW_REQUIRED 整体审查，不自行 ACCEPTED 或发布。

接管及每次较大操作/检查点通过真实 ZCode 额度源（已有 glm-plan-usage 插件）读取适用窗口最低剩余，记录来源与观测时间。≤20%提醒并准备交接，≤15%立即停止新增开发和非必要测试，仅安全保全、提交、推送、远端回读及交接后停止。UNKNOWN 不编造，不盲目大量开发。保持五仓 Actions 关闭并核验，无新增付费；只由用户启动/切换 Agent，不擅自启动其他端，不覆盖旧安装及用户配置，不自动合并/发布。所有成果存 GitHub，保护真实私人数据。

本条仅更新执行指向，不修改原任务书或运行源码，不是实际 ZCode 接管回执。

---

# WZ-MASTER-001 · Codex 额度停工保全（2026-11-30）

status: PAUSED_QUOTA
delivery: PARTIAL
primary_agent: NONE
next_agent: USER_SELECTS
work_branch: feat/corplay-local-multisystem
tested_source: 3dc02e9234026b01886709c5acda689ab3131862
previous_test_evidence: 46b75e7
reference_checkpoint: 81249a8f4b00e56e08eea0c4d275455452a94081

- 2026-11-30 16:44 +08 实测最低窗剩 20%，已提醒。16:46:30 +08 官方 Codex 额度五小时剩 15%、周期剩 55%，停止新增开发和测试。以下仅为安全保存、GitHub 回读和交接；无人继续写共享工作区。
- 从 ZCode 的 6f03120 续作。九路正常问句到真实 CLI 和 MCP stdio 11 对一致，已消费真实结果并附解读；紫微/合参、六爻、梅花、奇门和小六壬按实际问题、结构取证。浏览器实测同盘换题取得不同原文及来源。CLI 回执原请求重算，拒绝跨题、改事实和伪引文。
- 实际隔离安装发现旧工程包漏四个引文层；已补齐，固定源 3dc02e9 离线安装、医生检查、只读 2,003 行索引重建及禁网时 11 对重跑一致。全套本机命令退出 0，7/7、固定 12/12、本地 Web/证据包 7/7、紫微 20/20。便携装卸已复验；真实注册 Agent NOT_RUN。
- 154 项、3,589 篇现有清洗文本和 1946 条卡/旧判据正文与来源登记已逐项机器核验，权利及底本校勘未冒认；卷一 49 条正行锚、11 条候选结构、本轮火铃四组对照及大六壬原书正反例已存证。原有未跟踪本机输出保留。五仓 Actions 关闭，0 活动，未合并或发布。
- 待继任连续执行同一完整任务。四个未接入的紫微领域取文、合参六领域各侧完整条件与反证、其余问事语义和独立排盘算例、八字完整旺衰取用调候岁运、本轮未覆盖的卷一格条与庙旺异本须继续。原始资料盘未挂载，授权和底本逐条校勘、专业裁决、真实双注册 Agent、独立起运秒级证据及 Windows/Linux 仍待。最新已验本机源码可作续接基线，原安装、发布和复审门禁不放宽。再次开始由用户决定；整体 ChatGPT 审查未提交。

[完整任务参考](../docs/wz-master/CORPLAY-LOCAL-MULTISYSTEM-TASK.md) · [证据目录](../docs/wz-master/evidence/local-multisystem/codex-20261130-topic/README.md) · [工程总报告](../docs/wz-master/CORPLAY-LOCAL-MULTISYSTEM-FINAL-REPORT.md)

---

# WZ-MASTER-001 · Codex 接管与业务链续作（2026-11-30）

status: IN_PROGRESS
delivery: PARTIAL
primary_agent: Codex
work_branch: feat/corplay-local-multisystem
takeover_head: 6f0312027b4ce2682496682c3992cea5384e98b1

用户确认 ZCode 保全并停止后，Codex 快进至最新交接。保留共享工作区原未跟踪输出。官方接管读数为五小时剩 99%、周期剩 68%；五仓 Actions 均关闭且活动运行 0。

已续作梅花问题驱动取文，八字研究轨正官条件及反证，六爻两主题用神候选，紫微格例按盘面取文与卷三来源订正，以及小六壬算例的同输入约束。 [直接 CLI、差分及当前 Agent 解读证据](../docs/wz-master/evidence/local-multisystem/codex-20261130-topic/README.md)

真实注册 Agent、专业审核及其余原任务门禁保留。继续同一主任务，不提交阶段评审。

增量实测源 `aabe29f853245f95b8f54edb66d228daceae336f`。完成问事回执重算、八字/紫微/合参问题入口、奇门和小六壬按问题与实际盘面取文、六壬独立算例、49 条电子版逐条行锚和新增紫微候选结构、四组火铃顺数对照。九路自然语言路由及 CLI / MCP 11 对同值，另实测本地网页同盘切换合作/出行。154 项 3,589 篇合并校验及 1946 条正文/来源页锚机器复核已上传；详见本轮增量证据。参考分支已更新至 `81249a8f4b00e56e08eea0c4d275455452a94081`。

---

# WZ-MASTER-001｜用户指定 Codex 接力（2026-11-30）

status: USER_SELECTED_CODEX_PENDING_ACK
delivery: PARTIAL
previous_agent: ZCode
primary_agent: NONE_PENDING_USER_SWITCH
next_agent: Codex
user_switch_decision: START_CODEX
agent_start_switch_policy: USER_ONLY
work_branch: feat/corplay-local-multisystem
previous_checkpoint: ee4529f598c6d6c284138f33d96ddf609ec28648
tested_source: 3894fb415297552f34a7af71e17c5bfceaf685b1

用户明确指定 Codex 接力同一完整主任务。最新实际 ZCode 检查点11记录 IN_PROGRESS/PARTIAL，历史额度61%/74%；未确认 ZCode 已停止或当前额度，用户须先停止上一执行者并保全最新本机进度，再启动 Codex，禁止并发修改共享工作区。Codex 尚未启动，实际额度 UNKNOWN；接管时回读最新远端、本机未提交工作、完整任务、AGENTS、MANIFEST、最新报告及实际业务证据。继承所有已经完成的引文层、64卦、梅花体用互卦、路由和 Skill，按实际影响增量回归，不重复开发。

唯一主任务：[完整任务书](../docs/wz-master/CORPLAY-LOCAL-MULTISYSTEM-TASK.md)，现行修订 fc65443b3bbe2ca04592894f66126698d6c5ccdb，原范围及所有门禁不变。继续原任务全部剩余事项，业务调用链仍最高优先。最新证据 [真实业务链](../docs/wz-master/evidence/local-multisystem/zcode-20261130-chain/README.md)：引文层已接入，但部分为固定组合，实际用户问题驱动检索、完整自然语言传统解释、六爻增删卜易用神层、双体系六领域综合、真实注册 Agent 端到端尚未完整验证。继承检查点11其余古籍/知识卡审核、紫微卷一余31条及火铃/亮度、问事独立金标准、原定多术数、安装/统一入口及完整验收工作。不是新增或拆分任务，不修改任务书；不把引文层或结构解读视为完整业务通过，不降低原门禁，外部条件如实登记并继续全部可执行内容。全部可执行原范围完成后提交一次整体审查。

Codex 接管及各检查点读取自身真实适用额度窗口，取最低剩余；≤20%提醒、准备交接；≤15%停止新增开发及非必要测试，仅安全保全、提交、推送、远端回读和报告后停止。UNKNOWN 不编造，不盲目大量开发。ZCode 历史额度不适用于 Codex。五仓 Actions 保持关闭并核验，不新增付费，不自动启动其他 Agent，不覆盖历史安装/用户配置，不自动合并发布。全部成果保存在 GitHub。

本条仅修改执行指向，非实际启动、停工回执或源码变更。以下为历史实测记录。

---

# WZ-MASTER-001 · ZCode 检查点 11（2026-11-30 · 九术数引文层全通）

status: IN_PROGRESS
delivery: PARTIAL
primary_agent: ZCode
checkpoint_head: 3894fb415297552f34a7af71e17c5bfceaf685b1

- 记录时间 2026-11-30 14:0x +08:00。业务调用链接力全部术数贯通：周易引文层（64 卦逐页 revid 钉定快照，可复现管线 tools/build-zhouyi-quotes.mjs；卦辞+爻辞逐条；解析含全角逗号爻题与无冒号卦辞变体，存储保真原文）→ 易经取卦辞、六爻按动爻位取爻辞（震九四「震遂泥」实测）；奇门煙波釣叟歌与小六壬玉匣記引文层入库（小六壬古籍算例与测试样例同例同果=天然金标准）；紫微口诀/格例引文层（卷二+卷三双钉，哈希与既有 pin 互证）挂入 corplay_ziwei 响应。九术数引文全部带 stored_sha256 完整性校验与打包；唯一子级缺口=六爻用神层增刪卜易（pending_layers 如实标注）。真实运行证据追加至 evidence/local-multisystem/zcode-20261130-chain/README.md（四链 CLI 实跑+引文逐字+本人解读+核验）。
- 实测：提交后干净树全套 tools/test-local.sh 退出 0（含 divination-chain 与 Zhouyi layer 两组新断言）。
- 额度：glm-plan-usage 官方插件脚本；13:4x 观测 5h 已用 39%、周期已用 26%（lite）；本段持续施工后窗口余量下降中，15:52 窗口重置；未触 ≤20% 停工线，若触线立即只保全推送交接。
- 续接：卷一余 31 条处置核验与火铃/亮度跨版；K–M 六问事口径独立金标准与反例（小六壬已有同例金标准，其余五口径待逐一定义）；N/O 统一接口端到端与 Windows/Linux 登记；全部可执行范围闭环后 REVIEW_REQUIRED + ChatGPT 整体审查。待用户输入：两组同源正本人审（不阻塞）。NOT_RUN 保持。

---

# WZ-MASTER-001 · ZCode 检查点 10（2026-11-30 · 业务调用链）

status: IN_PROGRESS
delivery: PARTIAL
primary_agent: ZCode
checkpoint_head: b85ff1b9b3f34249b95569dfe5e4fd95869798e2

- 记录时间 2026-11-30 13:1x +08:00。接力 9c5a624（业务调用链优先）已执行：9c842f7+a084400 共用机制——NL 意图路由（capabilities.mjs：互斥词负例、并列即澄清、缺参必问不造数）；古籍语义正文链接（classical-links.mjs：引文层 stored_sha256 完整性校验，篡改/缺失即拒出正文）；梅花补齐互卦与体用（卷一互卦起例+觀梅/牡丹占斷曰用法归纳：静卦为体、动爻所在为用，双占例交叉验证）；问事报告新增 classical/verification/interpretation_brief 节；SKILL.md 重写为统一 NL 业务链+九术数路由表。真实链路证据（evidence/local-multisystem/zcode-20261130-chain/）：梅花 8盆/辰时经真实 stdio 进程（升之泰，互兑震，体坤用巽，5 条引文带节锚）+ 八字检索驱动样例 + 六壬门类引文样例；篡改负例（移走引文层→E_INTERNAL，零补文）；全部由执行 Agent 本人解读并逐条 grep 核验引用。引文层待入库：易经/六爻/奇门/小六壬（quote_layer_pending 如实返回+钉定底本坐标）。全套门禁在干净树退出 0（c1-suite4）。
- 额度：glm-plan-usage 官方插件脚本：12:30 观测 5h 剩 78%、周剩 77%；13:4x 复读 5h 剩 61%（已用 39%）、周剩 74%（已用 26%），未触线；窗口 15:52 重置。
- 续接：紫微/易经/六爻/奇门/小六壬引文层按同一格式入库→逐链真实证据；卷一余 31 条处置核验；K–M 六问事独立金标准；N/O 端到端；全闭环后 REVIEW_REQUIRED + ChatGPT 整体审查。待用户输入：两组同源正本人审（不阻塞）。NOT_RUN 保持。

---

# WZ-MASTER-001｜业务调用链优先执行（2026-11-30）

用户明确要求解决实际业务链断层并一次完成完整任务。现行主任务 [完整任务书](../docs/wz-master/CORPLAY-LOCAL-MULTISYSTEM-TASK.md) 更新于 fc65443b3bbe2ca04592894f66126698d6c5ccdb；[AGENTS](../AGENTS.md) 更新于 ca9a1ea9f26b5df7295dfc0380a3f39eda17b584。原 A–P、15项交付和全部原知识、独立计算、专业及端到端验证要求保持有效，旧有限范围缩减合同仍撤销。

下一操作必须先实测并修复实际自然语言→对应术数工具/口径→计算→基于结果检索对应合法古籍正文→条件/反证→实际 Agent 人话解读→事实引用核验。八字、梅花先验证，立即复用机制到紫微、合参及其余六问事范围（共8术数和合参），不中断、不分单。已确认断点：问事 gateway/divination-research.mjs 只 structuralReport 与固定链接；八字 deep 仅条件元数据；紫微和合参缺知识驱动解释。任务书内已给完整路由表、代码定位、样例、负例及每体系验收日志要求。先修链路，不等全库审完；链路贯通后连续完成原定其余全部工作，再一次性完整验收。禁止用直接 tools/call 测试、固定古籍链接、元数据或结构模板冒充完整业务验证。真实注册 Agent 测试必须由普通问题触发，保留实际调用及引用证据；不可得的外部条件如实 BLOCKED/NOT_RUN，不降门禁。

当前执行者继续原任务，用户未要求换 Agent。本条是派发优先级更新，不是运行回执；最近实际 ZCode 检查点9的状态和额度仅为历史。若仍在运行，安全同步新合同并调整下一操作；若停工，由用户启动。保持20%提醒、15%停工保全及真实额度核查、Actions关闭、无新增付费、用户控制启停、保护已完成成果。不要重复架构、知识审计或已有效测试，不新增无关范围。以现行合同完成全部可执行原范围后才交整体审查。

---

# WZ-MASTER-001｜用户纠偏：恢复全部必要开发与验证（2026-11-30）

**此条是任务合同纠正，不是 Agent 启停回执。** 用户明确指出只要求减少不必要的开发，不允许删掉原定必要工作与验证。撤销此前 90eaf562 有限范围缩减及旧“11例/7项唯一终点”的指令。已恢复原完整任务全文及 A–P、15项交付、原业务质量与验收门禁；[现行唯一主任务](../docs/wz-master/CORPLAY-LOCAL-MULTISYSTEM-TASK.md) 提交 d9539d739bad74e27d2da8256d865aef36402a37，[AGENTS](../AGENTS.md) 提交 33300afb615009e6ff72e0bba94507e281755a0d。

立即重新读取现行合同，继承全部已有成果。先以合法古籍实际正文、既有规则及当前 Agent 综合解释打通可核验分析链，再完成原定知识资产审查（154本及原目标来源）、977卡/969旧判据逐条迁移和正文来源审核、49格例逐项核验与必要规则实现、原定八字/紫微/合参/其他术数范围及完整验证。复杂理论不强行代码化，明确条件仍需程序判断、正反例及来源证据。复用已通过的审计/算法/测试，批量处理重复结构工作；不可省略必要校勘、独立计算、内容专业审核或验收。不得将原必做项擅自转为 backlog。没有来源/平台/人工条件的真实外部阻塞按原门禁登记，继续其他可执行工作，不冒认通过。范围按原任务锁定，不新增需求或重复开发；只提交一次整体审查。原11个样例可复用，但不是充分验收。旧缩减合同和以下与之冲突的指令均作历史，不再执行。

用户未要求更换 Agent。最近实际 ZCode 检查点9及额度仅为历史；若正在运行，读取本纠偏后调整下一操作，若已停工由用户启动。接续按真实额度20%提醒、15%停工保全，不启用 Actions 或付费，不自动启动其他Agent。未核实实时状态、不覆盖本机已有工作。

---

# WZ-MASTER-001｜用户紧急纠偏：现行任务范围冻结（2026-11-30）

**此条是用户授权的执行纠偏，不是 Agent 启停回执。** 最近一次 Agent 实际状态与额度仍以下方最新检查点为准。用户没有要求更换执行端。

现行唯一任务：[有限范围完整产品交付合同](../docs/wz-master/CORPLAY-LOCAL-MULTISYSTEM-TASK.md)，修订提交 90eaf5623677e0b25488fb665a6008e83412cabd；[AGENTS.md](../AGENTS.md) 同步修订。原 A–P 全量续作、卷一余31条逐格核验、全量知识卡校勘和规则化等旧派发命令已撤销，以下历史交接只用于继承成果和实测证据，不再作为工作清单。

当前 ZCode 若仍在执行，立即读取修订并调整下一操作，先停止与冻结验收无关的知识扩充；保留已有进度。实际额度按原20%/15%规则；当前若已停工，仍只由用户启动。无需重新派发或换 Agent。

**唯一产品终点：** 现有8术数、合参、MCP/CLI/Skill/本地 Web 的真实知识正文→条件/反证→当前 Agent 综合解读→可溯源报告，以11个固定合成业务样例和 V1-01–07 验收。有限范围通过即冻结交审，外部条件无法完成如实登记，不能用知识覆盖率、未实现格例、人审、其他平台等无限续作。不能伪造通过；原正式发布限制保留。未完成知识扩充仅归档 backlog，不自动执行。其余细节以主任务为准。

---

# WZ-MASTER-001 · ZCode 检查点 9（2026-11-30）

status: IN_PROGRESS
delivery: PARTIAL
primary_agent: ZCode
checkpoint_head: 5b844e56579e7962c10ae184cde892d194147083

- 记录时间 2026-11-30 12:0x +08:00。检查点 8 之后增量：E/G 批次 3 同源疑似人工裁决档案（`81e998c`+修复 `5b844e5`）——两组（天乙贵人、华盖）各产出 markdown 档案：frontmatter 并排、正文逐字 diff、页锚与来源 SHA、机器正本建议；editorial_decision 字段结构性保持 null（机器不代填），裁决人须在 PASS2 填 editorial_decision/decided_by。档案在 docs/knowledge/same-source-review/。MANIFEST 登记 knowledge 处置面。
- 额度：glm-plan-usage 官方插件脚本，12:0x +08 观测 5h 窗口剩约 88%、周期剩约 79%（lite），未触线，周期用量在爬升，后续批次保持小步。
- 实测：修复后干净树全套 `tools/test-local.sh` 退出 0。
- 本段（二次接管）累计推送：39b55a1 回执 → 3b5d5ec R-1 检索贯通 → 07b2f30 检查点7 → 1d518c4 V1-2 卷一11条 → 0bd807e 检查点8 → 81e998c+5b844e5 E/G批次3。全部远端回读一致。
- 续接（按序）：卷一余 31 条处置核验（引文/定位补齐）与火铃/亮度跨版；K–M 六问事口径独立金标准与反例；N/O 统一接口端到端与 Windows/Linux 缺口登记；全部可执行范围闭环后 REVIEW_REQUIRED + ChatGPT 整体审查。等待用户输入：两组同源正本的人工裁决（editorial_decision）。NOT_RUN 保持：真实注册 Agent、独立起运秒、人工专业审核。

---

# WZ-MASTER-001 · ZCode 检查点 8（2026-11-30）

status: IN_PROGRESS
delivery: PARTIAL
primary_agent: ZCode
checkpoint_head: 1d518c4f2110db6dfae24f3de5dab1334a6644c1

- 记录时间 2026-11-30 11:4x +08:00。检查点 7 之后增量：V1-2 卷一余 42 条中 11 条「转指批注」项逐项处理（`1d518c4`）——抓取钉定版卷一（oldid 13706661，SHA256 与既有 pin 一致 619818cc…）：日月同临（丑宫日月坐命）、巨机居卯（卯宫机巨坐命）两格从「十二宫诸星得地合格诀」分宫句取结构条件转 runtime candidate（干支加分句记为待影印本核，不入结构条件）；紫府朝垣批注句「巳位天机天相临」与卷二安星诀组合不可能性冲突（机相永不同宫），如实记为电子版异文待影印本核，不编码；其余 8 条逐条钉批注引文+定位保持非 runtime。卷一 runtime 7→9；criteria 支持多星同宫（stars_all）。差分测试：真实验证盘（1970-04-28 丑日月命、1970-03-22 卯机巨命）触发、异支/非命宫不触发。MANIFEST 登记 volume_one 处置面。
- 实测：提交后干净树全套 `tools/test-local.sh` 退出 0（含紫微 patterns 8/8、web 5/5、证据包 3/3、条件引擎 26/26）。
- 额度：glm-plan-usage 官方插件脚本，11:4x +08 观测 5h 窗口剩 93%、周期剩 80%（lite），未触线。
- 续接：E/G 批次 3（同源正本人审裁决档案）；卷一余 31 条处置核验；火铃/亮度跨版；K–M 六问事口径独立金标准；N–P 收尾。NOT_RUN 保持：真实注册 Agent、独立起运秒、人工专业审核、Windows/Linux。

---

# WZ-MASTER-001 · ZCode 检查点 7（2026-11-30 · 第二次接管）

status: IN_PROGRESS
delivery: PARTIAL
primary_agent: ZCode
checkpoint_head: 3b5d5ec2ad45a633aa8b776ffb8439f0ccb4d0ce

- 记录时间 2026-11-30 11:1x +08:00。二次接管后首个增量：R-1 检索→分析正文贯通（`3b5d5ec`）——回应接力只读源码复审的最高优先项。lookupReadingKnowledge 增 deep 模式（附命中已批卡的结构化锁元数据：标题/用途/强度上限/条件/排除/页锚；卡片正文仍不入严格轨）；章节正文按领域标注本盘检索命中与逐卡判定状态（月令主气主题投旺衰章、领域卡投对应章），检索结果第一次真实驱动正文；evidence_pack 以独立 deep 记录承载（浅记录保持与 corplay_analyze 全等，Codex 契约不破坏）。差分命例测试：酉月辛官 vs 寅月比劫两盘翻转检索主题、career 章引用与 deep 证据；朱鹊桥流派隔离零命中。
- 实测：提交后干净树（固定 Node 22.23.5）`tools/test-local.sh` 退出 0——CI 7/7、固定验收 12/12、web/server 5/5、证据包 3/3、紫微 18/18、条件与研究引擎 26/26、新增 retrieval 差分组全过。MANIFEST tested_source=`3b5d5ec`。
- 额度：glm-plan-usage 官方插件脚本，10:52 +08 观测 5h 窗口剩 99%（刚重置）、周期剩 81%（lite），未触线。
- 续接（按 Codex 交接清单）：E/G 批次 3（同源正本人审入口、可分发正文研究包）；紫微卷一余 42 条与火铃/亮度跨版；六领域专业证据；K–M 六问事口径独立金标准；N–P 收尾。NOT_RUN 保持：真实注册 Agent、独立起运秒、人工专业审核、Windows/Linux。

---

# WZ-MASTER-001 · ZCode 实际接管回执（2026-11-30 · 第二次）

status: IN_PROGRESS
delivery: PARTIAL
primary_agent: ZCode
previous_checkpoint: 25d8ab7c6a712331a46fb899da2095746801d7f4
agent_session_acknowledged: true

- 记录时间 2026-11-30 10:5x +08:00。用户在本会话明确指示继续接管；已 ff-only 快进至接力头 `25d8ab7`，Codex 停工点 `e0c22e4` 与实测源 `4bf6531` 均确认存在。
- 实际额度：读取来源为本机 glm-plan-usage 官方插件脚本（凭据 `~/.zcode/glm-plan.env`，与客户端 builtin:bigmodel 一致）。观测 2026-11-30 10:52 +08：5 小时窗口已用 18/2000（剩余 99%，窗口刚重置）、周期窗口已用 1904/10000（剩余 81%），plan level=lite，最低窗口 81%，未触 ≤20%/≤15% 线。上一 5h 窗口耗尽系前段 ZCode/Codex 连续施工所致，与本次读数无关。
- 远端核验：五仓 Actions 权限回读全部 enabled=false、无活动运行；协调仓 `codex/wz-master-001-coordination` head=`57bd784`（与本分支此前记录一致）。修订版任务书（2026-11-30 整改修订）已重读。
- 接手审查发现的优先序已确认：检索→分析正文贯通（reading-retrieval 仅 rule_ids、未驱动正文）为本增量第一优先；随后按 Codex 交接清单推进 E/G 批次 3、H–J 剩余、K–M 独立金标准、N–P 收尾。
- 工作区保护：沿用共享检出但不清理任何未跟踪验证文件；本增量测试输出存独立目录 `~/.local/state/corplay-local-v9/20261130-012427/zcode2-20261130-1052/`。
- 本条仅记录接管与续接指向，未修改产品源码。

---

# WZ-MASTER-001｜用户指定 ZCode 接力（2026-11-30）

status: USER_SELECTED_ZCODE_PENDING_ACK
delivery: PARTIAL
primary_agent: NONE
previous_agent: Codex
next_agent: ZCode
user_switch_decision: START_ZCODE
agent_start_switch_policy: USER_ONLY
work_branch: feat/corplay-local-multisystem
previous_checkpoint: e0c22e4c0d165836ae3296eed0fc0fd450e32e91
tested_source: 4bf65316a30c7d5cbc49cbd217d6685e3b110b3f
reference_head: dbc7118e45dac3077c44be655cd250b99d4e8bbc

Codex 10:28:48 +08 已按真实 5 小时剩余15%、周期69%停工并保全；用户明确指定 ZCode 继续。ZCode 尚未实际接管，额度 UNKNOWN，须用户本人启动后确认。接管先回读最新远端、原完整任务、下方交接、MANIFEST、工程报告、证据、参考及协调仓状态；保护共享检出和未跟踪验证文件，后续在隔离检出测试，不清理旧工作区或配置。重新核验五仓 Actions 关闭，无付费服务。

唯一权威完整任务：[CORPLAY-LOCAL-MULTISYSTEM-TASK.md](../docs/wz-master/CORPLAY-LOCAL-MULTISYSTEM-TASK.md)，包含 2026-11-30 全面整改修订与原 A–P 任务。持续执行全部剩余内容，不新开任务，不按模块停工，不重复已实测的 UI、封包或架构。Codex 已建立本地 UI、索引、证据包及离线安装基础，但未完成知识驱动成品。最新只读源码复审：reading-retrieval.mjs 仅从月令主气与天干十神查批准目录，每词 limit=4，返回 rule_ids 而非正文或反证；reading.mjs retrieval 只在 summary/evidence_pack 计算，尚未证明检索结果真正驱动全部正文；search.mjs 大部分库存仍 metadata_only，授权正文仅有限段落；compare-domains.mjs 六域仍 insufficient_evidence。优先将实际合法语义正文/条件/反证与分析消费贯通，保留严格和研究轨隔离，按原任务继续完成八字、紫微（卷一余42条逐项处理、火铃/亮度等）、合参、问事独立算例与解释、其余术数可行性及全部安装/Web/CLI/MCP/Skill/业务验收。不得把卡片计数、引用 ID 或全绿测试当成完整解读；实际差分命例验证检索、条件、报告联动。底本未挂载及人工正本裁决不能冒认；合法替代来源和其他可执行工作继续。真实客户端、独立起运秒、专业人审、最新 Windows/Linux 缺口保持真实 NOT_RUN/BLOCKED；不擅自启动其他 Agent，不降低门禁。

ZCode 接管及各检查点通过真实额度来源读取最低适用窗口（此前 glm-plan-usage 读数仅历史）；≤20%提醒并缩小批次、准备交接；≤15%立即停新增开发及非必要测试，仅保全、提交、推送、回读及交接。UNKNOWN 不编造，保全并取得可核验额度，不盲目开展大量工作。不购买或绕过额度。所有成果 GitHub 持续提交、远端核验，全部可执行范围完成并内部测试通过才 REVIEW_REQUIRED 提交 ChatGPT 整体审查。用户控制启动切换，禁止自动合并/发布/覆盖旧安装。

本条仅任务派发；不修改产品源码，不代表 ZCode 已运行。

---

# WZ-MASTER-001｜Codex 额度停工交接（2026-11-30）

status: PAUSED_QUOTA
delivery: PARTIAL
primary_agent: NONE
previous_agent: Codex
next_agent: USER_SELECTS
work_branch: feat/corplay-local-multisystem
tested_source: 4bf65316a30c7d5cbc49cbd217d6685e3b110b3f
reference_head: dbc7118e45dac3077c44be655cd250b99d4e8bbc

官方 Codex 会话 rate_limits 在 10:26:27 +08 返回 5 小时剩余 20%、周期 70%，已向用户提醒。10:28:48 +08 返回 5 小时剩余 15%、周期 69%，立即停止新增开发和测试，只保全、推送和远端回读。用户决定下一执行端，不启动其他 Agent。Issue #6 保持开放。

最新实测源通过本地 7/7、固定验收 12/12、紫微专项 18/18、Web/证据包 5/5 和隔离安装闭环。另以 macOS 进程级禁止网络完成 10 组合成 CLI/MCP stdio 对拍。已核定安装包 SHA、143 个封包文件以及新旧独立前缀。最后提交为项目状态、手册及证据更新。

续接同一分支与本任务。优先完成：
1. E/G：保留两个同源疑似组；具备锁定底本时逐页对照后填人工裁决。补齐可分发的正文研究包、逐卡验据与反证覆盖。
2. H–J：八字成破救应、调候和岁运的可复核链；紫微卷一余 42 条、火铃、亮度及跨版差异；六领域各自专业证据与可以比较的范围。印绶电子本条件仅属研究轨。
3. K–M：六个问事口径的独立金标准、解释及反例。其他术数按已登记的底本、算法和版权条件处理。
4. N–P：保持本地 UI、MCP、CLI 与 Skill 的现有统一入口；补最新 Windows/Linux、用户启动的真实双客户端、完整起运秒级独立 oracle 和专业/用户验证。全部可执行范围闭环后才把同一 Issue 转为 REVIEW_REQUIRED。

[工程报告](../docs/wz-master/CORPLAY-LOCAL-MULTISYSTEM-FINAL-REPORT.md) · [安装、断网及测试证据](../docs/wz-master/evidence/local-multisystem/codex-2026-11-30/README.md) · [回滚](../docs/backup/ROLLBACK.md)

原有工作区未跟踪的验证输出在早期回归中被测试脚本重生成，后续隔离测试避免继续影响该工作区。现用安装配置、已有远端历史保留。临时清理命令被自动审批拦截，临时检出和测试目录继续保留。

---

# WZ-MASTER-001｜Codex 接续执行记录（2026-11-30）

status: IN_PROGRESS
delivery: PARTIAL
primary_agent: Codex
previous_agent: ZCode
actuation: USER_STARTED_CODEX_AND_CONFIRMED_ZCODE_STOPPED
work_branch: feat/corplay-local-multisystem
takeover_head: d1c4ea737bc2146433fe5c95ca3791113e788f71
tested_source: 4bf65316a30c7d5cbc49cbd217d6685e3b110b3f

用户本人启动 Codex 并确认 ZCode 停止此任务后接手。回读五仓 Actions 均为 disabled、活动运行 0。所有源码、证据和交付保持本 Issue #6，沿用已验证历法核心和既有分支。

- 2026-11-30 09:48 +08 的 Codex 官方会话 rate_limits 回执：5 小时剩余 98%，周期剩余 83%。额度按后续读取最低窗口计算，≤20%提醒、≤15%只保全和上传。没有使用其他 Agent 或收费服务。
- 全量测试源 `9872951` 在 macOS arm64、Node 22.23.5 上通过 CI 7/7、固定验收 12/12、紫微专项 18/18、Web/API 与证据包用例。更晚的安装实测源 `f7352d1` 在未占用临时前缀离线安装 iztro 2.6.5，doctor 核验 141 文件并发现 8 个可用工具。
- 本地验证先前曾在共享检出重跑，测试脚本重生成了未跟踪验证输出（含 portable-result.json）。已改用独立检出保存后续测试输出。远端历史证据及已有已跟踪文件完整保留。
- 10:26 +08 读取官方额度 5 小时剩余 20%、周期 70%，已提醒并准备保全。最新安装验证源 `4bf6531` 已通过隔离安装、doctor、十组合成离线工作流及安全卸载。该源的隔离全量回归随后退出 0。工程记录区分实测代码和后续文档提交。
- 详见 [当前工程记录](../docs/wz-master/CORPLAY-LOCAL-MULTISYSTEM-FINAL-REPORT.md)。本记录是持续施工检查点，仍有源码、覆盖、外部验证和评审待做。

---

# WZ-MASTER-001｜用户指定 Codex 接力 · 完整产品整改（2026-11-30）

status: USER_SELECTED_CODEX_PENDING_ACK
delivery: PARTIAL
previous_agent: ZCode
primary_agent: NONE_PENDING_USER_SWITCH
next_agent: Codex
user_switch_decision: START_CODEX
agent_start_switch_policy: USER_ONLY
work_branch: feat/corplay-local-multisystem
dispatch_task_commit: e1b2e6f037d8b5e645b3173805417259d770b2ce
reference_decision_commit: 83f344c3062dea12e1a355b9462623c00a71b2f4
head_before_dispatch: e1b2e6f037d8b5e645b3173805417259d770b2ce

**唯一完整任务书**：[CORPLAY-LOCAL-MULTISYSTEM-TASK.md](../docs/wz-master/CORPLAY-LOCAL-MULTISYSTEM-TASK.md)。已整合全项目整改、知识工程、分析编排、多术数、本地 Web UI、MCP/CLI/Skill、安装维护、完整测试及验收，保留原任务全文及范围。所有剩余工作一次连续执行，不新开阶段任务，不等待逐模块审核。先读最新原任务修订、下方 ZCode 全部历史检查点、MANIFEST、工程报告、参考决策及现有源码。接管时回读最新远端、本机未提交变更和 Actions 权限，用户停止 ZCode 后才编辑同一工作区。未核实旧 Agent 是否仍在运行，不声称已停止或 Codex 已启动。

额度规则：Codex 读取实际适用窗口与周期额度，取最低剩余值；≤20%提醒并准备交接，≤15%立即停新增开发及非必要测试，只保全/提交/推送/远端核验及报告后停止。UNKNOWN 不编造，不盲目大批开发。ZCode 接力同规则。禁止购买额度、付费服务、重新启用 Actions 或自行启动/切换其他 Agent。只有用户实际启动才回执 IN_PROGRESS。全部可执行范围完成并通过内部测试后才 REVIEW_REQUIRED，真实外部缺口如实保留。既有源码、旧候选、备份和配置均保留。

本条是 ChatGPT 根据用户授权更新任务指向，不是运行回执、源码实现或最终验收。

---

# WZ-MASTER-001 · ZCode 检查点 6（2026-11-30）

status: IN_PROGRESS
delivery: PARTIAL
primary_agent: ZCode
checkpoint_head: 464fe283e2e611c3e691d45987713e7a8ea6e2a8

- 记录时间 2026-11-30 07:4x +08:00。检查点 5 之后两个增量：E/G 批次 2 同名卡裁决（`cb249a3`）——10 组全部裁决：8 组跨来源变体（来源 SHA 不同，按流派隔离并存保留）；2 组同源疑似（天乙贵人、华盖：同 SRC 同页但正文哈希不同、两次独立导入），登记 INTAKE_DUPLICATE_SUSPECT 并建议原导入为正本，不自动合并；核验器断言组全覆盖/分类合法/路径有效/无提前合并。I-3 卷三格例（`464fe28`）——ZW-QS-P0003 紫府得辅弼（紫府同垣+三方辅弼）、P0004 羊陀夹忌（化忌坐命+羊陀分邻，卷三申宫庚年原例形状）两条 candidate 结构记录，断语不入输出。MANIFEST tested_source=`464fe28`，ziwei patterns 登记 4 条 candidate 规则。
- 实际额度（glm-plan-usage 官方插件脚本）：5 小时窗口剩余 95%、周期窗口剩余 82%（lite），未触线。
- 测试：全部增量提交后干净树 `tools/test-local.sh` 全绿；紫微 patterns 4/4（含新增卷三组）。
- 已推送提交序列（全部回读一致）：… 65650d3 → 5cd096c → 7953b45 → cb249a3 → 464fe28。
- 续接（按序）：E/G 批次 3（同源疑似正本人工裁决入口、候选卡正文逐字核验抽样）；N/O 统一接口、Skill 与本地端到端；P 全过后 REVIEW_REQUIRED + ChatGPT 整体审查。NOT_RUN 保持：真实注册 Agent、独立起运秒、人工专业审核。

---

# WZ-MASTER-001 · ZCode 检查点 5（2026-11-30）

status: IN_PROGRESS
delivery: PARTIAL
primary_agent: ZCode
checkpoint_head: 5cd096c0b922f2710a4b83f4713fe1959ad70ded

- 记录时间 2026-11-30 07:0x +08:00。检查点 4 之后增量：E/G 批次 1 迁移清单机器审计（`5cd096c`）——`tools/knowledge-audit.mjs` 对 1946 条（977 KB + 969 朱鹊桥）做 ID 唯一性、blob 双向覆盖、26 张批准卡与 knowledge-lock card_blob_sha 交叉核对、朱鹊桥锚点完整性；冻结清单 `kb-card-blobs.jsonl` 与既有 lock 互证一致。**发现并登记 10 组同名标题卡**（如「地支六合」批准卡 000006 与候选卡 000136/000258，来自不同 SRC），登记不合并；卡片正文逐字核验明确不在本遍范围（AUDIT-PASS1.json not_in_scope 字段）。MANIFEST tested_source=`5cd096c`。
- 实际额度（glm-plan-usage 官方插件脚本）：5 小时窗口剩余 95%、周期窗口剩余 82%（lite），未触线。
- 测试：全部增量提交后干净树 `tools/test-local.sh` 全绿（新增 knowledge-audit 组含篡改检测负例）。
- 已推送提交序列（全部回读一致）：8dfd73d → aa19456 → 54ccd60 → 75165f2 → 7ccb5e6+704aea3 → b0607cd → 21573d9 → 053489b → a9dcbed → 72c3c03+91a0263 → 65650d3 → 5cd096c。
- 续接（按序）：E/G 批次 2+（同名卡逐组人工/来源裁决、候选卡正文逐字核验抽样批次）；紫微完整格局集与火铃递进；N/O 统一接口、Skill 与本地端到端；P 全过后 REVIEW_REQUIRED + ChatGPT 整体审查。NOT_RUN 保持：真实注册 Agent、独立起运秒、人工专业审核。

---

# WZ-MASTER-001 · ZCode 检查点 4（2026-11-30）

status: IN_PROGRESS
delivery: PARTIAL
primary_agent: ZCode
checkpoint_head: 91a0263c254d217d7e42c09b88934a6ffae12c34

- 记录时间 2026-11-30 06:3x +08:00。检查点 3 之后增量：L-1 大六壬九宗门取传阶梯（`72c3c03`+README `91a0263`）——按《六壬指南》卷一（oldid 10229185）实现伏吟/返吟/八专盘面预检 + 贼克（重审/元首）→ 比用 → 涉害（见机/察微口径）→ 遥克（蒿矢/弹射）→ 别责 → 昴星；覆盖扫描断言 12 类门全部可达、三传皆有效支；六壬大全涉害计数法与指南口径差异、无依课括注差异均已登记；unknown 保留。MANIFEST tested_source=`91a0263`，daliuren version=liuren-zhinan-gates.v1。
- 实际额度（glm-plan-usage 官方插件脚本）：5 小时窗口剩余 95%、周期窗口剩余 82%（lite），未触线。
- 测试：全部增量提交后干净树 `tools/test-local.sh` 全绿；六壬 4/4、紫微 14/14、reading-pattern 八组、compare-domains 组全过。
- 续接（按序）：E/G 两组候选卡逐条核验与迁移矩阵续作；紫微完整格局集与火铃递进；N/O 统一接口、Skill 与本地端到端验收（真实注册 Agent 仍 NOT_RUN）；P 全过后 REVIEW_REQUIRED + ChatGPT 整体审查（Issue #6 标准回执格式）。
- 已推送提交序列（全部回读一致）：8dfd73d 接管回执 → aa19456 H-1 → 54ccd60 I-1 → 75165f2 H-2 → 7ccb5e6+704aea3 I-2 → b0607cd 检查点2 → 21573d9 J-1 → 053489b H-3 → a9dcbed 检查点3 → 72c3c03+91a0263 L-1。

---

# WZ-MASTER-001 · ZCode 检查点 3（2026-11-30）

status: IN_PROGRESS
delivery: PARTIAL
primary_agent: ZCode
checkpoint_head: 053489b1024d7714a82df3964491da31166abcad

- 记录时间 2026-11-30 06:0x +08:00。检查点 2 之后三个增量已推送回读一致：J-1 双体系领域对照（六领域结构事实、无一致性主张、术语不互混自检）`21573d9`+打包修复；H-3 财格与食神观察（卡片口径触发+破格要素；印绶格取格句缺引文层，SOURCE_PENDING）`053489b`。检查点提交更新 MANIFEST（tested_source=`053489b`）。
- 实际额度（glm-plan-usage 官方插件脚本）：5 小时窗口剩余 95%、周期窗口剩余 82%（lite），未触线。
- 测试：每增量提交后干净树 `tools/test-local.sh` 全绿（现为八组 reasoning-pattern 断言 + compare-domains 组）。经验教训两次复犯：**必须先提交再跑套件**（build-source 防脏树护栏会误报 5 个 package 测试失败）。
- 重要发现（已记录在证据）：卷二「定十二宫星辰落闲」枚举与 iztro 2.6.5 亮度系统性不一致（如七杀@辰 iztro「庙」）；电子引文层缺财格/食神/印绶取格原句。
- 续接（按序）：L 大六壬其余取传与独立验证；E/G 候选卡逐条核验续作；紫微完整格局集与煞曜递进（火铃递进口径未编码）；N/O 统一接口与端到端；全过后 REVIEW_REQUIRED + ChatGPT 整体审查。NOT_RUN 保持：真实注册 Agent、独立起运秒、人工专业审核。

---

# WZ-MASTER-001 · ZCode 检查点 2（2026-11-30）

status: IN_PROGRESS
delivery: PARTIAL
primary_agent: ZCode
checkpoint_head: 704aea39da2484398db8c2db88969144198e13c8

- 记录时间 2026-11-30 05:xx +08:00。四个增量已推送并回读远端一致：H-1 八字旺衰观察+正官格 `aa19456`；I-1 紫微独立安星 oracle `54ccd60`；H-2 七杀格两条径 `75165f2`；I-2 落闲口径+石中隐玉 candidate `7ccb5e6`+`704aea3`。本检查点提交更新 MANIFEST（tested_source=`704aea3`，execution_status=IN_PROGRESS）与工程报告。
- 实际额度（glm-plan-usage 官方插件脚本，凭据 `~/.zcode/glm-plan.env`）：03:36 至 04:4x 多次观测，5 小时窗口剩余 95–98%，周期窗口剩余 82%，plan lite，未触 ≤20%/≤15% 线。
- 测试：每次提交后在干净树复跑 `tools/test-local.sh` 全绿（CI 7/7、固定验收 12/12、新增 reading-pattern 六组与紫微 oracle 五组全过）；紫微 npm test 14/14。注意 build-source 的防脏树护栏要求先提交再跑套件。
- 增量要点与未编码缺口见工程报告「ZCode 接力增量」节及两份证据 README。核心口径：未知保持 unknown、无批准卡页的原文只作定位、iztro 亮度/壬科分歧记录不调和、吉凶断语不入输出。
- 续接：印/财/食伤格、紫微完整格局集与煞曜递进、J 领域合参、L 大六壬其余取传、E/G 候选卡逐条核验。NOT_RUN 保持：真实注册 Agent、独立起运秒、人工专业审核。

---

# WZ-MASTER-001 · ZCode 实际接管回执（2026-11-30）

status: IN_PROGRESS
delivery: PARTIAL
primary_agent: ZCode
previous_checkpoint: 1333f3cb455c01490f225e11289b5f20dbba512e
agent_session_acknowledged: true

- 记录时间 2026-11-30 04:0x +08:00。用户已在本会话明确启动 ZCode 并指示接管，本条为实际执行回执。
- 实际额度：读取来源为本机 `glm-plan-usage` 官方插件脚本（凭据 `~/.zcode/glm-plan.env`，与客户端 builtin:bigmodel 一致）。观测 2026-11-30 03:36 与 03:5x +08 两次：5 小时窗口剩余 98%→95%（已用 50→108/2000），周期窗口剩余 82%（已用 1827→1885/10000），plan level=lite，最低窗口 82%，未触 ≤20%/≤15% 线。会话中途账户由 GLM-5.4（individual）切至 GLM-5.3-Flash（start），切换后已复读并以上述切换后读数为准。无法读取时标 UNKNOWN 的规则继续有效。
- 远端核验：工程分支 HEAD `1333f3c`、参考分支 `research/upstream-references` `62310f7`、协调仓 wenzhen `feat/corplay-local-multisystem` `ec7a08c` 均与交接指向一致。五仓 Actions 权限回读全部 enabled=false，无活动/排队运行。
- 本机环境：Codex 工作区 `~/.local/state/corplay-local-v9/20261130-012427/work-bazi-offline` 无已跟踪改动、无 stash，仅 4 项未跟踪历史证据（boundary-reference-parity.json、portable-result.json、public-reference-parity.json、v8-evidence/），原样保留不提交。工作区已 ff-only 快进至 `1333f3c`。固定 Node 22.23.5 工具链复用 Codex 的 `toolchain/node-v22.23.5-darwin-arm64`，磁盘可用约 39 GiB。
- 基线回归（本机复现，源码 `1333f3c`）：`bash tools/test-local.sh` 退出 0 —— CI 7/7 组、固定验收 12/12、规则/检索/摄取 16/16、沈氏/梁湘润/渊海推理与流派隔离 PASS、MCP stdio 全项 PASS；`systems/ziwei npm test` 8/8。与 Codex 停工回执数值一致。日志存 `~/.local/state/corplay-local-v9/20261130-012427/zcode-20261130-0336/`。
- 续接范围（按原主任务顺序，不重做 A–D 与已完成部分）：H 八字重点来源卡补证 → 旺衰/格局成破/救应制化可执行规则与反例；I 紫微独立排盘对照、煞曜口径、完整格局；J 双体系领域合参；L 大六壬其余取传与问事规则独立验证；E/G 古籍底本与候选卡逐条核验续作；N/O 统一接口与本地端到端；全过后标记 REVIEW_REQUIRED 并提交 ChatGPT 整体审查。真实注册 Agent、独立起运秒、人工专业审核保持 NOT_RUN，不冒充。
- 本条仅记录接管与基线复验，未修改产品源码。

---

# WZ-MASTER-001 · 用户指定 ZCode 接力（2026-11-30）

status: READY_TO_PICK_UP / USER_SELECTED_ZCODE_PENDING_ACK
delivery: PARTIAL
previous_agent: Codex
primary_agent: NONE
next_agent: ZCode
user_switch_decision: START_ZCODE
agent_start_switch_policy: USER_ONLY
task_id: WZ-MASTER-001
work_branch: feat/corplay-local-multisystem
previous_checkpoint: c1f6a08885de7bf5f3a8a2cf8a737a93f807b823
last_fully_tested_source: 2d6a9ecda9f5fdb433f9efa3a8c0974706505c2f
reference_commit: 62310f78952ca4d4016db094cb9b28607681ab15

用户明确指定 ZCode 接力。Codex 上次真实额度为五小时剩余14%、周期剩余83%（2026-11-29T19:24:49.591Z），已按规则 PAUSED_QUOTA。ZCode 尚未启动，实际额度未知，不得声称已经接管。

**唯一权威完整任务**：[CORPLAY-LOCAL-MULTISYSTEM-TASK.md](../docs/wz-master/CORPLAY-LOCAL-MULTISYSTEM-TASK.md)。先读本文件下方 Codex 完整交接、[工程报告](../docs/wz-master/CORPLAY-LOCAL-MULTISYSTEM-FINAL-REPORT.md)、[产品清单](../CORPLAY-MANIFEST.json)、[最新测试证据](../docs/wz-master/evidence/local-multisystem/public-workflows/README.md) 及参考分支。确认远端最新 HEAD、本机未提交内容与固定 Node 22.23.5，保留历史版本、配置、备份与回滚。Actions 五仓据 Codex 回执为 false；接管时重新回读，不得启用或推送触发收费工作流。

**连续执行要求**：本次不是新任务，也不是仅修八字、紫微或某个阶段。按原完整主任务 A–P 继续全部未完成范围：古籍与规则工程、八字完整分析、紫微独立核验、双体系合参、其余术数、统一接口及安装维护、本地端到端与最终验收。第三组仍按原任务的证据/可行性标准处理。已完成部分只做必要回归，不重做。阶段检查点不是停工点；局部证据、授权或真实客户端阻塞应记录并继续其他可执行工作。不要为通过测试而降门禁、编造来源或将研究功能提升为已验收。全部可执行范围完成及内部测试后才提交 ChatGPT 整体审查；外部验收缺口保留真实状态。未经用户授权不合并、不发布、不替换原有客户端配置、不调用其他 Agent。

**ZCode 额度硬限制**：
- 接管前读取真实额度，记录可用来源、统计口径、观测时间、剩余百分比；对任何已知适用额度窗口取最低剩余值。不得将上下文长度、请求数或 Codex 额度当作 ZCode 剩余额度。
- 每次开始较大改动/测试前及每次检查点重新检查，额度接近阈值时缩小工作批次。剩余 ≤20% 提醒并准备保全；≤15% 立即停新增开发和非必要测试，只做最小安全保存、提交、推送、远端 SHA 回读及交接，然后停止。
- 如不能可靠读取真实额度，标记 UNKNOWN，先保存已有进度，向用户索取可核验额度；不得假设有额度而开始大批开发。不购买、不重置、不绕开额度、不调用可能产生额外付费的服务。
- 持续小步提交，交接写入 .handoff/LATEST.md 并保留带时间的历史记录；必须含实际额度、已验证源码 SHA、完成及剩余范围、测试/失败、许可、资源、回滚和下一操作。推送后验证远端，失败不冒充成功。额度耗尽前完成保全。
- 停工标记 PAUSED_QUOTA / PARTIAL，primary_agent=NONE，等待用户决定下一 Agent；Codex/ZCode 不得自行启动对方。用户亲自启动 ZCode 后才回执 IN_PROGRESS。

本条仅更新任务派发与接力指向，不修改产品源码，不代表 ZCode 已运行，不构成最终验收。

---

# WZ-MASTER-001 · 额度停工交接

- 交接时间 2026-11-30 03:25:41 +0800
- 当前 Agent Codex，2026-11-29T19:24:49.591Z 实测五小时剩余 14%、周期剩余 83%，已触发 ≤15% 停工线。执行状态 PAUSED_QUOTA，工程状态 PARTIAL。用户独立决定接续 Agent，未自动启动任何其他 Agent。
- 工程分支 feat/corplay-local-multisystem。最后完整实测提交 2d6a9ecda9f5fdb433f9efa3a8c0974706505c2f，随后提交只保存验证和交接，当前分支 HEAD 以远端回读为准。参考分支 research/upstream-references 已核 62310f78952ca4d4016db094cb9b28607681ab15。
- 已完成的增量与文件：gateway/ 增加可选紫微、双盘、问事与检索接入；八字读入渊海生旺反证和区间条件；systems/ 固定紫微与各限定口径；knowledge/ 含规则、检索和原文摄取；tools/ 接入本地诊断与公开样例；docs/ 和 CORPLAY-MANIFEST.json 保存证据、许可和支持状态。见同一分支新增提交。
- 技术验收：本地 7/7、固定 12/12、专项 16/16、紫微 8/8、十项 CLI／MCP 对照通过。隔离安装、诊断及卸载复验。五仓 Actions 为 false，无活动运行。真实注册 Agent、人工专业审查、Windows 和 Linux 系统复核为 NOT_RUN。
- 明确剩余：逐条核验重点古籍与两组候选卡、建立八字旺衰／格局成破／救应与制化的正式推理；紫微独立排盘对照、煞曜口径、完整格局及合参；大六壬其余取传、其他问事规则与独立验证；最后进行真实注册 Agent、独立起运秒和人审验收。第三组其余术数保持参考分支记录的研究范围。未提交 ChatGPT 最终审查。
- 权利与范围：现有授权及 MIT 锁定依赖据许可文件。古籍版权与底本待逐条核实。ctext 两个线索访问权限问题此前已记录，课程素材按研究层隔离。
- 本机：隔离依赖和证据仍在 ~/.local/state/corplay-local-v9/20261130-012427/，包含本地备份。已卸载本轮用于验证的安装，不覆盖旧运行时及 Agent 配置。恢复见 docs/backup/ROLLBACK.md。
- 续接首先读取本条、原主任务书、CORPLAY-MANIFEST.json、工程报告及公开样例回执。从八字重点来源卡补证和紫微独立样例开始，按原主任务继续，不重做已完成的备份、安装或架构。

---

# WZ-MASTER-001 · 本地多术数开发检查点

- 记录时间 2026-11-30 03:23:02 +0800
- Agent Codex；额度实测 UTC、5 小时剩余百分比、周期剩余百分比 2026-11-29T19:22:33.212Z	20	84
- 主任务状态 PARTIAL。当前为开发检查点，尚未提交 ChatGPT 整体审查。
- 工程分支 feat/corplay-local-multisystem。上一已上传报告 059bb8fb73e64c0faf0797795e0dc1481f703843；本次新增领域检索源码 6b8c9addd193650bd502a2b30e09e76b79950fe3。
- 固定参考分支 research/upstream-references 已回读 62310f78952ca4d4016db094cb9b28607681ab15，登记第三方采用和 154 书、3,589 章路径核验。完整底本、授权、OCR 质量、同名异版核对仍在审查范围。
- 已实现八字来源反证、岁运分段比较、结构化规则评价、SQLite 元数据与短词检索、JSONL 原文许可摄取、诊断。可选紫微和双盘、易经／六爻／梅花／奇门／大六壬／小六壬均有研究入口。
- 本机验收源码 f351f96f818475365900e37e23ccef4f45e577ea，工程 7/7、固定验收 12/12、研究专项 15/15、紫微 8/8。CLI/MCP stdio 的 10 项公开合成例等价由 1cbf1d1030ae54518a9fe7a198415b098db8335d 验证。领域检索新增后独立复验 4 项及 10 项公开合成例。
- 待完成范围：高价值八字知识卡逐条来源条件、旺衰与成破救应／制化闭环、紫微校勘及独立对照、合参领域判断、大六壬剩余取传路径、其他术数规则覆盖。真实注册 Agent、独立起运秒参考、人工专业内容验收为 NOT_RUN。
- 本机备份与工作区仍在 ~/.local/state/corplay-local-v9/20261130-012427/。原运行时和客户端配置保持；隔离安装测试已卸载。回滚见 docs/backup/ROLLBACK.md。
- 续接先读现有完整主任务书、CORPLAY-MANIFEST.json、docs/wz-master/CORPLAY-LOCAL-MULTISYSTEM-FINAL-REPORT.md 及公开样例回执。将已核高价值古籍卡逐条转为条件规则并用独立实例作反证，再核验双核心综合解读。保留各术数流派与证据缺口，准备真实注册客户端和专业审查的验收输入。

---

# WZ-MASTER-001 · 八字条件推理续作

- 记录时间 2026-11-30 01:56:52 +0800
- 当前 Agent Codex。额度实测（UTC、5 小时剩余百分比、周期剩余百分比）2026-11-29T17:56:22.108Z	70	92
- 状态 PARTIAL。工程分支 feat/corplay-local-multisystem，最新源码 8774479749c244e0d0da41a5c861c005ad5e58cf。
- 按固定知识锁核对第 52、53、48 卡。新增 reasoning 分页并接入 Skill。沈氏取格与扶身限制、梁湘润调候原例分别输出，未知的旺衰、用神与成破保留。
- 当前 Codex 对话直接调用 stdio 和 CLI 做了证据查询及解读。已注册客户端和人工专业审核为 NOT_RUN。本机默认配置与原运行时未改。隔离安装复验后已卸载本轮测试包。
- 测试详见 docs/wz-master/evidence/local-multisystem/shen-reasoning。完整本地入口的测试源码为 02d3212d9bb0ce23cf2f4c453e7be2755268b4a4，后续源码独立复验范围见回执。
- 继续在八字范围核对旺衰、成破救应与年运制化的来源条件和反例。当前仅完成窄范围规则链，尚未进入完整解读验收或紫微实现。
- 必读原主任务书、固定知识锁、工程报告、上一条交接。既有备份和回滚见 docs/backup。

---

# WZ-MASTER-001 · CORPLAY Local-first 交接

- 时间 2026-11-30 01:37:46 +0800
- Codex 额度记录（UTC 时间、5 小时剩余、周期剩余）2026-11-29T17:37:14.939Z	79	93
- 状态 PARTIAL。A 已关闭并回读，B 已备份并用公开合成例回滚，C/D/E 为初步审查，F/G/H 已实现本地测试安装工具、MCP 类型修正与八字研究分页。
- 工程分支 `feat/corplay-local-multisystem`。已测试源码 `5fe1868572661e4ae9253b9f668cc7660592ebec`，上一工程回执提交 `eb25b8c039f63088fc870967c6409dce38ba3bdf`。参考分支 `research/upstream-references`，`72ec538dc2b86bc48f1f83e9ca4423f3fb967c8a`。
- 改动涉及 gateway、tools、安装文档、备份清单、知识迁移清单、产品清单和测试回执。完整内容见工程报告及 Git diff。
- 已验证五仓 Actions 权限、29 条远端分支备份、两个候选备份标签、隔离恢复、Node 22.23.5 测试、UTC+08 schema、原局和年运研究判据分页、源码安装和回滚。
- 真实客户端、独立起运秒对照、专业解读仍待验证。ctext 线索 HTTP 403。课程语料及第三方底本权利继续隔离。
- 本机工作目录 `~/.local/state/corplay-local-v9/20261130-012427/` 保存隔离工具链、镜像、备份和验证文件。原有安装及客户端配置保持。
- 续接时读取主任务书、产品清单、工程报告和参考清单。优先在固定知识版本核对旺衰、格局、成破与救应卡，逐条记录来源和反例后接入可执行规则，继续八字完整工作流及紫微候选审查。
- 优先文档 `docs/wz-master/CORPLAY-LOCAL-MULTISYSTEM-TASK.md`、`docs/backup/PRE-REFACTOR-BASELINE.json`、`docs/wz-master/CORPLAY-LOCAL-MULTISYSTEM-FINAL-REPORT.md`。其他 Agent 由用户启动。

---

# corplay 工作流专项复审｜2026-11-13（UTC+08）

**当前结论：REWORK_REQUIRED｜排盘到知识检索、Agent分析与人话成品的主流程未贯通。**

审查者：ChatGPT；主任务仍WZ-MASTER-001 / Issue #6 / PR #7。审查基线 `82a03f1683b17f962022d35d307c6236a88b16b2`。本次仅新增审查报告、诊断脚本/结果及状态记录，未修改运行代码、未重建或替换候选、未启动其他Agent。

- 默认分析实际未调用旧候选检索；研究模式可检索692条、精选80条，但16节正文与严格模式完全相同。
- evidence只接受规则/语料ID，返回元数据；没有按问题/主题查知识及取回完整规则正文的通路。
- 直接检索在没有旺衰结果时仍可返回本命候选，不能把全部规则机器化作为接通工作流的前提。
- 先修复“排盘facts → 按主题/流派检索 → 原文及条件取回 → 当前Agent分析 → 可溯源人话报告”，再扩展覆盖。保留来源等级与旧计算合同，不把候选一键升级为正式断语。
- [完整审查](../docs/wz-master/CORPLAY-WORKFLOW-GAP-AUDIT-2026-11-13.md)；[实际诊断结果](../docs/wz-master/evidence/workflow-audit-2026-11-13/result.json)。云端源码级诊断通过98份源文件blob核对；不是实际客户端或专业质量验收。
- 工程执行尚未由本次审查启动；primary_agent=NONE，next_owner=用户 / ChatGPT统筹。既有外部验收缺口保持，但不作为知识检索断层的根因。

---

以下保留原交付记录，不能代替本次工作流复审结论：

# WZ-MASTER-001｜corplay V8交接

task_id: WZ-MASTER-001
status: REVIEW_REQUIRED
delivery: PARTIAL
primary_agent: Codex
agent_session_acknowledged: true
next_agent: ChatGPT
user_switch_decision: RESUME_CODEX
recommended_next_agent: NONE
repo: corwong1103-alt/bazi-offline
work_branch: codex/wz-master-001
source_commit: 5c51f65717259b68957454ebe913c72879058348
source_tree: cbb27d3793d4880f8c68518b355e7d7a19cda682
frozen_ref: codex/corplay-v8-3.0.0-final-source
audit_checkpoint_commit: 5c51f65717259b68957454ebe913c72879058348
pr_url: https://github.com/corwong1103-alt/bazi-offline/pull/7
package_sha256: fa4b13803a9afc8b7a405c775345a55212707376f5fc210b352bcad156a144db

完整交付：[CORPLAY-V8-FINAL-REPORT.md](../docs/wz-master/CORPLAY-V8-FINAL-REPORT.md)，[A-H](../docs/wz-master/A-H-REPORT-2026-11-13-V8.md)，[候选](../docs/wz-master/CORPLAY-V8-CANDIDATE.json)，[完整样本](../docs/wz-master/evidence/v8/README.md)。旧交接保留在Git历史和旧版本报告。

已完成：断链审计/真实RED、分层与研究隔离、条件/来源链、中文16节及12步运/逐年实际时间、默认有界分页/完整重组/异常游标、独立内容与旧反例门禁、CLI全文导出、Skill与安装说明、新独立候选和哈希核验。
未完成：完整专业旺衰/喜忌/人生分析证据审查；专业/用户人审；用户亲自启动的新版客户端取全页与第二真实客户端；完整起运秒独立oracle；Mac三OS验证已完成，用户Mac新安装仍未执行。不能通过模型补猜或SDK假冒解除。

测试：9公开合成例、17类坏报告、2份旧坏稿、831分页、最大保守上界11639bytes；旧12/12和7/7不降低且PASS；严格发布4项BLOCKED。CI完整链接见总报告。
隐私：公开合成输入；Mac持久工程写入0、配置改动0、用户文件删除0；包只RAM核验。
额度：最后实际值与最终远端HEAD由Issue最终回执记录；未触≤15%停工线；不自动启动任何其他Agent。

下一步：ChatGPT按总报告与真实样本整体复核当前有限能力及缺口；用户本人决定是否加载已冻结新包到某个真实客户端，保留旧ZCode/2.0.0。不要重新开发已经通过的历法，不改旧阈值、不覆盖旧候选。

实际额度快照：2026-11-12 16:38:54 UTC，五小时剩53%，周剩51%；未触停工线。
最终冻结指针审计提交：8b67a3e0da0c31041428fe6430590b90631cd30e；严格CI https://github.com/corwong1103-alt/bazi-offline/actions/runs/43260247236；冻结包重建哈希一致，4个外部/人审阻塞保留。协调HEAD 57bd784e1c67b35cea0c00b3b7762618e111a73c。
