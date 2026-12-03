# corplay 交付阻塞清单与可交付定义（2026-12-01 接手基线）

> 事实来源：固定快照 `0bfff39`（CORPLAY-PROJECT-REPORT-2026-12-01）、`CURRENT-GATES.md`、
> 主任务书 `CORPLAY-LOCAL-MULTISYSTEM-TASK.md`、`.handoff/LATEST.md`，以及本次对
> `gateway/`、`systems/`、`data/`、`tools/` 的实际代码核对。
> 本文件只记录「现在能不能交付、差什么、怎么判定」，不改变原任务范围与门禁。

## 0. 结论

**当前不可交付。** 状态 `IN_PROGRESS / PARTIAL`，`release_candidate = null`。
计算与工程底盘已经可用（排盘、九术数结构计算、MCP/CLI/Web、安装/回滚、证据包），
真正的缺口集中在两处：**知识底库未按盘按题实际接入**、**综合决策层未闭环**。
此外还有 4 项必须由用户/外部完成的门禁（真实注册客户端、专业人审、第二客户端、秒级起运 oracle）。

## 1. 阻塞项（按严重度）

### P0-1 古籍知识库未全面接入（E/G）

- 现状：`data/classics/qiongtong.json` 原先只有 1 篇（丙生子月）seed；
  120 组调候组合只有 `data/rules/01-调候用神-穷通宝鉴-120.json` 的**查表结论**，没有原文。
- 影响：`src/read/guji.js` 的 `matchGuji()` 对 119/120 组合返回 `[]`，
  「按盘检索原文」实际不可用；下游 Agent 无原文可消费。
- 本次修复：新增 `tools/import-qiongtong.mjs` + 公版底本
  `data/sources/qiongtong-base.txt`，生成 120/120 条 `sections`：
  月级 101、组合月 8、季节总论 10、五行总论 1；每条带 `chapter`/`locator`/`granularity`/`shared_with`。
  由 `tools/classics-coverage.test.mjs` 与 `src/read/guji.test.mjs` 双重门禁锁定。
- 尚未完成：其余原范围书目（子平真詮、滴天髓、三命通会、渊海子平、梅花易数、增删卜易、
  紫微斗数全书、奇门、六壬等）仍只有卡片/摘录层，未做逐书正文接入与 120 组以外的条件映射；
  《穷通宝鉴》1937 評註影印本仅页锚，未做全 120 组合逐页校勘。

### P0-2 综合决策层未闭环（H）

- 现状：`gateway/reading-conditions.mjs` 有局部条件链（休王、长生、通根、正官/七杀/财/食），
  `QIONGTONG_EDITION_CHECKS` 只覆盖甲木 5 组（甲酉/甲戌/甲亥/甲子/甲丑）。
- 缺：旺衰综合裁决、格局成破救应、扶抑/调候/通关、用神喜忌、岁运与领域解释的可执行规则。
- 实测证据：真实注册基线 B02（甲酉）读完 17 页、B04（格局）读完 16 页后仍未能给出完整取用。
- 判定命令：`node gateway/reading-pattern.test.mjs`、`node gateway/rule-decisions.test.mjs`（现有用例只覆盖已编码条件）。

### P0-3 按题检索与召回未度量（G）

- 现状：`reading-retrieval.mjs` / `knowledge-research.mjs` 有检索通路，
  但没有冻结的独立标注分母，没有「核心检索召回 ≥95%」的实测。
- 影响：无法证明「按问题取文」有效，只能证明「能取到一些文」。

### P0-4 其余术数业务闭环未完成（I/J/K/L）

- 紫微：49 格条中 11 条运行时候选；四化 39/40（壬年化科流派差异）；庙旺 168/168 为映射对账，
  4 处电子版转录歧义未裁决；六领域宫位文本已接入但缺适用/排除条件。
- 合参：`compare-domains.mjs` 已分离结构前提，但 `agreement` 仍为 `null`，
  六域共同可比命题未补齐。
- 六爻：缺日干时部分排盘 + 追问；用神取舍/旺衰/反证未完成。
- 奇门/大小六壬：出行/失物主题有引文，问事条件与完整解释未完成。

### P0-5 真实业务验收未做（O）

- 30 题基准（B01–B10/Z01–Z05/C01–C03/M01–M04/Y01/L01/Q01/R01/S01/E01–E03）只在
  部分候选上做过局部回执；**没有任何一个最终冻结候选完成 30/30 真实注册 NL 验收**。
- 必须由用户本人启动已注册客户端（Codex/ZCode），开发者不能替代。

### P0-6 外部/不可自行完成项

| 项 | 状态 | 影响 |
|---|---|---|
| 真实注册客户端自然语言 30 题 | NOT_RUN | O 门禁无法 PASS |
| 专业命理人工审核 | NOT_RUN | E/H/I 只能到「已核条件」层 |
| 第二真实客户端 | NOT_RUN | O 门禁无法 PASS |
| 起运秒级独立 oracle | FAIL | 8 样本最大差 250.920 秒；D1 仅披露 |

### P1 工程与质量

- `src/read/guji.test.mjs`、`src/read/interpret.test.mjs` 原先把「无条文 → []」写死，
  属于 seed 时代的过期断言，本次已随 120 组接入更新为全量覆盖 + 逐字子串校验。
- 打包类测试（package/coexist/rename/portable/reproducibility/safety）要求工作树干净，
  未提交时必然 FAIL——这不是产品缺陷，但检查点必须先提交再跑。
- 数据清单 `data/manifest.sha256` 必须随 data 变更重生成：`node tools/verify-offline.js --write`。

### P2 规范

- 版本号仍停留在产品 3.0.0 / 引擎 1.3.6，CHANGELOG 未记录本轮变更；
  交付前需按 SemVer + Keep a Changelog 补条目，并写 ADR 记录「公版底本导入」决策。

## 2. 可交付定义（DoD）

一个候选只有全部满足以下条件才可标 `REVIEW_REQUIRED` 并提交整体审查：

| # | 条件 | 判定命令 |
|---|---|---|
| 1 | 全量模块自测与七组门禁 | `bash tools/ci.sh` 退出 0，7/7 |
| 2 | 120 组合古籍覆盖 | `node tools/classics-coverage.test.mjs` |
| 3 | 古籍检索 120/120 + 逐字子串 | `node src/read/guji.test.mjs` |
| 4 | 全量业务回归 | `bash tools/test-local.sh` 退出 0（含紫微 npm test） |
| 5 | 30 题基准 | `node tools/run-public-multisystem.mjs` + 真实注册回执 |
| 6 | 隔离安装 / doctor / 回滚 / 卸载 | `node tools/install-local.mjs` → `doctor-local.mjs` → dry-run 卸载 |
| 7 | 三通道同事实 | Web / CLI / MCP stdio 同一 facts_sha256 |
| 8 | 证据包可复算 | `corplay report --evidence-pack` → `corplay verify-evidence` valid |
| 9 | 工作树干净 + 远端回读 | `git status --porcelain` 空；push 后 `git ls-remote` 对照 |

## 3. 交付边界（本轮）

- **会做**：古籍底库接入、检索接通、决策链补齐、测试/门禁、代码/工程/项目链审查、GitHub 上传。
- **不会自称完成**：真实注册客户端、专业人审、第二客户端、秒级 oracle——一律 `NOT_RUN`/`FAIL` 单列。
- **不合并 main、不发 Release、不改用户全局配置**，只推 `feat/corplay-final-delivery` 分支与 Issue #6 回执。
