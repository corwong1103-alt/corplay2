# corplay 当前交接

2026-11-12｜当前corplay权威状态

- **corplay 2.0.0 / REVIEW_REQUIRED / INSTALLABLE_CANDIDATE_READY**；引擎仍1.3.6，MCP/CLI适配器2.0.0，最终验收BLOCKED。
- **ZCode 已在用户 Mac 真实安装并真实调用 MCP**：`~/.local/share/corplay/corplay-2.0.0`，92文件/2,970,193bytes；ZCode 会话 `sess_d0eeb27b-e255-493f-b4ec-751fb5ebd2f5` 实际发出 `mcp__corplay__corplay_paipan/analyze/report/evidence`；四柱`己亥 丁丑 丁巳 庚子`、fingerprint`5d6398ca…`、facts digest`39791d12…` 均从实际返回复算一致。
- [当前新候选](https://github.com/corwong1103-alt/bazi-offline/actions/runs/43220567374/artifacts/13944633297)：SHA256 `49d8e08238b553919e111859f2048c3c8c4ccf8d8f0d2a70166e9226b19304ec`，748,344bytes；Runtime92文件/2,970,193bytes；三OS CI PASS；到期2027-02-10T12:43:48Z。
- 当前源`218996158ecd137409c9b01539b41ae14c7c9950`，Tree`fc99f03341897f55ee8a7ce2c3f88e4ead9476e6`；上一冻结候选`9dbeac6a…`/run43206074458与旧Wenzhen`275efcd7…`/SHA`26b7ff71…`均原样保留。元数据[CORPLAY-CANDIDATE.json](https://github.com/corwong1103-alt/bazi-offline/blob/codex/wz-master-001/docs/wz-master/CORPLAY-CANDIDATE.json)。
- P1已修：包内README旧`bin/wenzhen.mjs`/`WZH_PACKAGE_SHA256`命令、新增`INSTALL_FOR_AGENT.md`、标准`skills/corplay/SKILL.md`、根README“让Agent安装”首屏。未做：installer `status/--dry-run`、单命令自动安装器。
- ZCode配置仅新增`mcp.servers.corplay`（8行），备份`~/.zcode/cli/config.json.bak.corplay-20261112-203440`；未改其他server/provider/permission/hooks，未启动其他Agent。
- MCP/CLI四工具规范JSON完全一致；ZCode对analyze/report有50,000 model-bytes截断（客户端行为），保留前缀与CLI逐字节相同。CLI无网络依赖、stdout纯JSON；非法JSON/字段/规则均返回稳定错误码。
- BLOCKED：`two-real-agent-local-install`（ZCode为一种真实客户端证据，第二种不同Agent未启动）、`normalized-start-second-independent-oracle`；未发布Release/未合并/未公开。
- 完整报告：[ZCODE-V7-REPORT-2026-11-12.md](https://github.com/corwong1103-alt/bazi-offline/blob/codex/wz-master-001/docs/wz-master/ZCODE-V7-REPORT-2026-11-12.md)。卸载/回滚见报告第16节；本轮临时文件清理审计见第14节。
- 所有Agent配置/启动/恢复/切换最终仍由用户掌控。本轮仅ZCode自身配置一项最小修改；无sudo、无Docker、无npm install、无付费云、无正式Release/Tag、无转公开或合并。


<details><summary>以下为历史Wenzhen产品/执行与审计记录，保持原名；当前入口以上方corplay为准</summary>

# Wenzhen 当前交付与交接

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

请先读.handoff/LATEST.md、CANDIDATE.json与完整V6报告。后续只由用户启动执行者；不执行下方历史本机克隆/派发多Agent/云部署命令。当前所有持久成果只在GitHub，真实双客户端由用户操作。


<details>
<summary>以下全部为历史记录（不作为当前执行者、产品形态、Windows测试、门禁或授权状态）</summary>

# 交接文档（HANDOFF）

> 写给**在新会话里接手的人**（人或 AI）。
> 读完这一份，应当能立刻知道：项目到哪一步了、下一步做什么、怎么做、不要碰什么。
>
> 最后更新：2026-11-11 02:00

---

## 〇、新会话第一步做什么

```bash
cd "/Users/bigcor/Documents/常规杂项/bazi-offline"
bash tools/ci.sh          # 确认当前状态全绿（应 PASS 5/5）
git log --oneline -5      # 看最近提交
```

然后读 **`docs/TASKS.md`**（6 个可并行任务的完整规格）并按它分派。
本文 §六 是三个大任务的概述，TASKS.md 是拆细后的可执行版本 —— **以 TASKS.md 为准**。

---

## 一、这个项目是什么

`bazi-offline` 是一个**自用**的八字排盘 + 古籍判读工具。

| 项 | 内容 |
|---|---|
| 用户 | 只有一个人（项目所有者），不对外的工具 |
| 目标 | 给定出生年月日时 + 性别 → 排出四柱大运流年 → **用古籍判据**（不是模型记忆）解释 |
| 硬约束 | 引擎必须离线、确定性（不许联网、不许读系统时间、不许用随机数） |
| 判据库 | 969 条，来自 9 本书的**逐页视觉录入**（零 OCR），每条带页锚点 |
| 产线 | 引擎出「解读包」→ 模型读包写人话 → 七项验收 → 合成 HTML |

**一句话**：书是内功（判据来源），不是话术（成品不显示出处）。

---

## 二、当前状态快照

| 项 | 值 |
|---|---|
| 判据总数 | **969 条**（缺锚点 0 / 缺原文 0）|
| 未拆多分支 | **0** |
| 测试模块 | **28 个**（约 1100 条断言）|
| 门禁 | `bash tools/ci.sh` → **PASS 5/5** |
| 成品验收 | 七项（禁词/溯源/雷同/自证/点名/逐句/行级）→ PASS |
| 远端 | `origin/main` 已同步 |
| 书 | 《子平命理初阶》《进阶》《鹊桥命理【一】～【五】》《子平精粹1》|

**规则段已全录完**：23-55 / 128-143 / 218-229 / 304-317 / 392-407。
缺页 1、2、231、319、371 —— 均在命例段或封面，规则段无损。

---

## 三、已完成（按时间倒序）

| 日期 | 做了什么 | 关键文件 |
|---|---|---|
| 11-11 | **工程 SOP 四层搭起**（本文及 L1/L2 部分）| `docs/SOP.md` `docs/CONSTITUTION.md` `docs/adr/` |
| 11-11 | 历史脱敏：`git filter-branch` 剔除命例数据，强推 | — |
| 11-11 | 19 条多分支归位（回原页核对，(a)0 (b)1 (c)4 (d)12 (e)2）| `data/rules/09-*.json` |
| 11-11 | 行级引用：`[key#行号]` + 验收第 ⑦ 项（2-gram 重叠 ≥25%）| `tools/verify-interpretation.js` |
| 11-11 | 自审报告 13 项问题，修了 P0/P1/P2 共 10 项 | `docs/AUDIT-2026-11-11.md` |
| 11-11 | 补录《【四】》最后 10 页规则段（956→969）| `data/rules/09-*.json` |
| 11-11 | 逐句挂 key（书证覆盖率 0%→96%）| `tools/verify-interpretation.js` |
| 11-10 | 923 条判据录入 + 三轮质检 | `zhuqiao-intake/` |

---

## 四、调研结论（本次新做的，供新会话沿用）

### 4.1 三份参考规范

| 来源 | 链接 | 提供什么 |
|---|---|---|
| **GitHub Spec Kit** | https://github.com/github/spec-kit | Spec-Driven Development：constitution → specify → clarify → plan → tasks → implement → converge。spec 模板用 **Given/When/Then** 写验收场景，用户故事按 P1/P2 排序，每条须独立可测 |
| **rmorison/engineering-standards** | https://github.com/rmorison/engineering-standards | **Intent → Spec → Plan → Execute → Validate** 六相位；`docs/` 分 product / engineering / operations；ADR；约定式提交；「文档即事实来源」 |
| **Definition of Done** | https://jovandyaz.github.io/cenote/dod/ | 逐项 DoD 清单（代码质量/API/测试/文档/依赖/发布/验证）；核心原则 **「静默豁免是坏味道」** —— 豁免必须写明理由 |

### 4.2 采用 / 不采用

**采用**：SDD 的 spec 骨架（Given/When/Then）、六相位流程、`docs/` 分层、ADR、约定式提交、DoD 清单 + 豁免写明。

**不采用**（对自用工具过重）：语义化版本发布流水线、覆盖率阈值、多环境（dev/staging/prod）、PR 评审流程、SAST/SCA/SBOM 签名。

### 4.3 贯穿原则

> **能机器检查的写进代码，不能机器检查的写进清单并限期人工确认。**

例：「要人话」查不了 → 换成「禁用词表 50 词，出现即 FAIL」；
「不能雷同」查不了 → 换成「两盘整句重复率 <10%」。

---

## 五、SOP 四层（已完成的部分）

```
L1 需求规格层  docs/product/specs/         ← 【待办 task-14】
L2 工程规则层  docs/CONSTITUTION.md + docs/adr/   ← ✅ 已完成
L3 变更检查层  tools/ci.sh + .githooks/ + DoD     ← 【待办 task-15】
L4 运行恢复层  tools/healthcheck.sh + runbooks/   ← 【待办 task-16】
```

详见 **`docs/SOP.md`**（含四层详解、日常工作流、五条要求的对应表）。

---

## 六、待办三任务（可直接分派）

> 三个任务**互不重叠**，可并行。每个任务的写作用域已标注，请勿越界。

### task-14　需求规格层

**角色**：需求分析师
**写作用域**：`docs/product/specs/`（只写文档，**不许改 src/**）

**产出**
1. `docs/product/specs/README.md` —— 索引 + 本层规则（每条 spec 必须有 Given/When/Then；无验收标准的需求不许进）
2. 三份核心 spec：
   - `spec-排盘.md` —— 输入生日 → 四柱/大运/流年/神煞 + 口径声明
   - `spec-判据检索.md` —— 逐步检索、去重、覆盖记录（含 matched/selected/truncated 披露）
   - `spec-解读生成.md` —— 解读包 → 人话成品 → 七项验收 + 行级引用

**每份 spec 必须含**
- 用户故事（P1/P2 排序）
- **验收场景：Given/When/Then**，每条能对应一个可执行命令或可观测输出
- 「不做什么」（明确排除项）
- 依赖的口径决策（引用 `docs/DECISIONS.md` 的编号）

**关键要求**
按**现有真实实现**写，不要写理想化规格。先读：
`src/index.js` 的 `cast()`、`src/read/retrieve.js`（matched/selected/truncated 语义）、
`tools/verify-interpretation.js`（七项检查）、`docs/SKILL-解读.md`、`docs/DECISIONS.md`。

**红线**
- 每条验收场景必须能对应命令或可观测输出
- 禁用「应该/尽量/合理/友好/适当」这类不可判定的词

**验收**：spec 里至少 15 条 Given/When/Then，且每条都能指向一个真实命令。

---

### task-15　变更检查层

**角色**：工程实现
**写作用域**：`tools/ci.sh`、`tools/release.sh`、`.githooks/`、`docs/git-workflow.md`、`docs/DoD.md`
（**不许动 src/**，不许降低现有 5 组检查）

**产出**
1. **扩展 `tools/ci.sh`** 到 7 组：
   - 第 6 组「规格一致性」：跑 `docs/product/specs/` 里的验收命令；spec 未就绪则**优雅跳过并打印原因**，不许假装通过
   - 第 7 组「版本一致性」：`docs/CHANGELOG.md` 最新版本号与项目版本声明须一致；无则跳过并说明
2. **`.githooks/commit-msg`**：约定式提交检查
   `type(scope): subject`，type ∈ feat|fix|docs|refactor|test|chore|perf|build|ci
3. **`docs/git-workflow.md`**：分支策略、提交规范、何时打 tag、hook 安装方法（`git config core.hooksPath .githooks`）
4. **`tools/release.sh`**：跑 ci → **全绿才允许打 tag** → 从 CHANGELOG 取版本 → `git tag -a vX.Y.Z`
5. **`docs/DoD.md`**：五类清单（功能/测试/文档/数据/发布）+ **豁免必须在 commit message 写 `DoD waivers: ...`**

**关键要求**
新检查必须**真的能失败**。实现后请故意造一次失败验证（如写一条不合规提交信息、让版本号不一致），确认被拦后还原，并在回报里说明怎么验证的。

**验收**：`bash tools/ci.sh` 输出 7 组；`git commit` 用错误信息被 hook 拦下。

---

### task-16　运行恢复层

**角色**：运维/可靠性
**写作用域**：`tools/healthcheck.sh`、`docs/runbooks/`（**不许动 tools/ci.sh、src/**）

**产出**
1. **`tools/healthcheck.sh`** —— 回答「现在这个工具还能正常用吗」
   - 运行环境（node 版本、必需文件）
   - 数据完整性（969 条可加载、锚点齐、manifest 一致）
   - 排盘冒烟（2 个已知命盘，四柱与预期逐字一致）
   - 解读链路冒烟（`--out brief` / `--out final` 产出非空）
   - PASS/FAIL 明确输出，退出码非零即失败，**不许联网**
2. **`docs/runbooks/README.md`** —— 索引
3. **`docs/runbooks/rollback.md`** —— 三类场景各给具体命令：回退到上一个 tag / 从 git bundle 恢复 / 还原 `data/rules`
4. **`docs/runbooks/troubleshooting.md`** —— 至少 6 条：缺 `--sex` 报错、真太阳时开关导致时柱不同、解读包过大、验收第⑦项不成立、数据清单不符、CI 在别的机器上过期
5. **`docs/runbooks/backup.md`** —— 什么该备份、什么不该进 git、`git bundle` 命令与恢复验证

**关键要求**
所有写进 runbook 的命令**必须实跑过**。不许写没验证的命令（尤其回滚和 bundle 恢复）。

**验收**：`bash tools/healthcheck.sh` 能跑出 PASS；runbook 里每条命令都标注了「已验证」。

---

## 七、分派方式（给新会话的操作建议）

三个任务**写作用域完全不重叠**，可同时开三个 agent：

| 任务 | 写哪里 | 与谁不冲突 |
|---|---|---|
| task-14 | `docs/product/specs/` | — |
| task-15 | `tools/ci.sh` `tools/release.sh` `.githooks/` `docs/git-workflow.md` `docs/DoD.md` | — |
| task-16 | `tools/healthcheck.sh` `docs/runbooks/` | 与 task-15 只在 `tools/` 目录相邻，但文件名不重叠 |

**注意**：`tools/ci.sh` 只有 task-15 能改。task-16 若需在 ci 里加调用，**写在交接说明里让 Lead 合并**，不要直接改。

每个 agent 完成后，Lead 需要：
1. 跑 `bash tools/ci.sh` 确认没破坏现有 5 组
2. 三个都完成后，再让 task-15 把第 6/7 组接上（此时 spec 和 healthcheck 都已存在）
3. 提交（约定式）+ 跑 `tools/release.sh` 打第一个正式 tag

---

## 八、关键上下文（新会话必须知道）

### 8.1 路径

| 东西 | 路径 |
|---|---|
| 主仓库 | `/Users/bigcor/Documents/常规杂项/bazi-offline` |
| 判据库 | `data/rules/09-朱鹊桥-解释判据.json`（969 条）|
| 录入工程（另一目录，不在本仓库）| `/Users/bigcor/Documents/常规杂项/zhuqiao-intake/` |
| 源 PDF | `/tmp/intake/<书目录>/`（可能已被清理，需重新取得）|
| 技能 | `~/.agents/skills/bazi-reading/` |

### 8.2 红线（详见 `docs/CONSTITUTION.md`）

1. 排盘归引擎，模型不许自己排盘
2. 判据必须有页锚点，原文一字不改
3. 成品不显示出处（含「书里说」这类软引用），不出现内部术语
4. 命例数据（`out/briefs/`、`out/reading/`）不进 git
5. 引擎不许联网 / 读系统时间 / 用随机数
6. 门禁不过不许交付；豁免必须写明

### 8.3 常用命令

```bash
bash tools/ci.sh                                   # 门禁 5 组（task-15 后会变 7 组）
node tools/verify-interpretation.js out/reading/*.md --briefs out/briefs   # 成品七项验收
node tools/verify-offline.js                       # 离线三查
node bin/bazi.js --date "1993-05-12 02:00" --sex male --caliber zhuqiao --out text
```

### 8.4 已知的坑

| 坑 | 说明 |
|---|---|
| `--sex` 必填 | 它决定大运顺逆，引擎不会默认 |
| `--truesolar` 默认 off | 与 D11 一致；开它会让边界时刻的时柱整根翻转 |
| 两处「24 组」缺项不同 | P.128 缺丙丁戌丑 / P.392 缺庚辛戌丑 / P.304 缺 4 组，**不可共用补丁表** |
| 解读包很大 | 本命约 158KB（含全量索引）；模型读之前先看结构 |
| 逐句引用要落到行 | 写 `[key#行号]`，不是 `[key]`；行号对 `logic` 数组 |
| Markdown 换行 | 成品渲染依赖换行；批量替换时**不要压掉 `\n`**（曾因此把整篇塞进一个标题）|

---

## 九、完成标准（这三个任务做完后，应该是什么样）

```bash
bash tools/ci.sh          # → PASS 7/7
bash tools/healthcheck.sh # → PASS
ls docs/product/specs/    # → README + 3 份 spec
ls docs/runbooks/         # → README + rollback + troubleshooting + backup
ls .githooks/             # → commit-msg
git tag -l                # → 至少一个 v0.1.0
```

**并且**：随便问「这条需求怎么验收」，能在 spec 里找到 Given/When/Then；
随便问「坏了怎么回滚」，能在 runbook 里找到可复制执行的命令。

---

## 十、这个项目的经验（留给接手的人）

1. **每一条门禁都对应一次真实犯过的错。**
   28 个测试、七项验收、5 组检查，全是这么长出来的。不要因为「看起来多余」就删。

2. **不确定就标不确定。**
   标 `[推断]`、标「缺口」、标「截断」，比编一句好一万倍。

3. **改完要看结果，不要只看退出码。**
   曾经用 `\s+→空格` 把 Markdown 压成一行，命令全过，成品不可读。

4. **不要替作者做判断。**
   原书没给优先级就写「须并列输出」；没给的组合就标 `derived`。

---

## V3.0 本机环境审查（2026-11-12，ZCode）

- 只读检查了 macOS/硬件/工具/GitHub 能力/Wenzhen 工作区；报告见 `docs/wz-master/LOCAL-ENVIRONMENT-AUDIT.md`。
- 本机 8 GB 内存、磁盘可用 19 GiB（91% 已用）、无 Docker/Caddy/cloudflared；因此容器构建与扫描继续放云端。
- 执行位置分配见 `LOCAL-CLOUD-EXECUTION-AUDIT.md`；磁盘审计见 `LOCAL-DISK-AUDIT.md`。
- 新增 `gateway/deployment/preflight.mjs`，启动前校验令牌/口令/公网源/指纹/Origin。
- 未安装新工具、未部署、未删除用户资产。

## V4.0 云端实测与 Staging（2026-11-12，ZCode）

- `gateway/resource-benchmark.mjs` 已纳入 `release-gate.mjs`：云端启动 79 ms、峰值 RSS 186 MB、并发 8 全 200、重启后 OAuth 令牌 401。
- 推荐规格 512 MB + 1 共享 CPU；Staging 首选 Fly.io（约 $3.69/月，个人组织 <$5 豁免，需绑卡）。
- 方案/授权/回滚：`docs/wz-master/STAGING-HOSTING-PLAN.md`；未部署、未产生费用。

## V5.0 可安装 Agent 工具（2026-11-12，ZCode）

- 入口：`gateway/mcp-stdio.mjs`（MCP）、`bin/wenzhen.mjs`（CLI）、`skill/wenzhen/SKILL.md`。
- 构建：`node tools/build-package.mjs`；安装/卸载：包内 `install.mjs` / `uninstall.mjs`。
- 实测：MCP stdio PASS；安装包 734 KB / 安装 2.87 MB；CLI 与 MCP facts 一致；卸载无残留；指纹仓库=安装包。
- 不再做公网托管；`STAGING-HOSTING-PLAN.md` 已标历史。

## V5.1 审查修复（2026-11-12）

- 客户端验收器改本地 stdio；安装/卸载安全加固（staging、原子切换、冲突保护）；版本语义分离；MCP 边界处理。
- 新增 `package-safety` 门禁；`USER-CONTROLLED-CLIENT-TEST.md` 已重写为本地安装步骤。
- 仍 BLOCKED：两位真实 Agent、秒级参考；Windows NOT_RUN。


</details>


</details>
