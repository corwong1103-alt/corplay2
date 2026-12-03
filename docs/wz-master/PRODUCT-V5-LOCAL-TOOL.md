# corplay 本地工具产品（2.0.0）

2026-11-12｜当前corplay权威状态

- **corplay 2.0.0 / REVIEW_REQUIRED / INSTALLABLE_CANDIDATE_READY**；引擎仍1.3.6，MCP/CLI适配器2.0.0，最终验收BLOCKED。
- [实际新候选下载](https://github.com/corwong1103-alt/bazi-offline/actions/runs/43206074458/artifacts/13936764037)：corplay-2.0.0.tar.gz，SHA256 `9dbeac6aa3dd6e1febfaf17202ceaa9a1d9a7f89ae0fb75c04ed679c7efd6182`，745054bytes；Runtime90文件/2957471bytes；Node>=22。Linux x64/macOS arm64/Windows x64真实通过。到期2027-02-10T11:05:22Z。
- 新源`59ca47d2761110a131fcd35c471a89171cd4367b`，Tree`cd700d405752619f43d26b1f9877fb0e1c70d654`；冻结分支`codex/corplay-candidate-2.0.0-59ca47d2`。旧Wenzhen275efcd7候选/SHA26b7ff71…/Artifact13929379439、原CANDIDATE.json及V6证据不改；新元数据独立[CORPLAY-CANDIDATE.json](https://github.com/corwong1103-alt/bazi-offline/blob/codex/wz-master-001/docs/wz-master/CORPLAY-CANDIDATE.json)。
- 统一入口：MCP server/注册名corplay，四工具corplay_paipan/analyze/evidence/report；CLI bin/corplay.mjs，Skill skill/corplay/SKILL.md、name: corplay。前缀~/.local/share/corplay（Windows %LOCALAPPDATA%/corplay）；Skill ~/.agents/skills/corplay及~/.claude/skills/corplay。
- 核心src/data/contracts/vendor/批准锁零变更，legacy schema保留且已测；计算指纹和facts digest与旧包完全相同，corplay_report只改标题。三OS实际重建旧包并确认新安装/卸载前后旧Runtime/启动器/Skill/模拟配置hash不变，旧CLI仍可运行。
- [候选43206074458](https://github.com/corwong1103-alt/bazi-offline/actions/runs/43206074458)、[CI43206074483](https://github.com/corwong1103-alt/bazi-offline/actions/runs/43206074483)、[Master43206074434](https://github.com/corwong1103-alt/bazi-offline/actions/runs/43206074434) PASS。旧CLI12/12、开发/严格无跳过7/7、52/52公开参考及144/144冻结交运保留。
- [严格43206074435](https://github.com/corwong1103-alt/bazi-offline/actions/runs/43206074435) FAIL：41PASS+1N/A+2BLOCKED，0意外FAIL；真实双Agent与归一化完整秒独立oracle仍BLOCKED。新回执gateway/corplay-client-attestations.json保持NOT_RUN，不自动继承旧/模拟记录。
- [完整更名总报告](https://github.com/corwong1103-alt/bazi-offline/blob/codex/wz-master-001/docs/wz-master/CORPLAY-RENAME-REPORT.md)、[可复制安装/配置/Skill/回执/升级卸载指南](https://github.com/corwong1103-alt/bazi-offline/blob/codex/wz-master-001/docs/wz-master/CORPLAY-INSTALL.md)。下一所有者用户本人/ChatGPT整体审查，不是下一阶段派单。
- 所有Agent配置/启动/恢复/切换仅用户本人。没有Mac持久工程文件/Runtime安装、没有改全局配置/删用户资料/启动其他Agent；无付费云、正式Release/Tag、转公开、合并或仓库更名。


<details><summary>以下为历史Wenzhen产品/执行与审计记录，保持原名；当前入口以上方corplay为准</summary>

# Wenzhen 本地工具产品与交付（V6 当前）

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

当前操作统一按 USER-CONTROLLED-CLIENT-TEST.md；一次安装可供两种Agent使用，但各自独立启动stdio进程。Skill不会因在Runtime中就自动发现；Codex用户路径为~/.agents/skills/wenzhen，Claude Code为~/.claude/skills/wenzhen。外层解压脚本与包分别校验SHA。

Artifact到期 2027-02-10T09:15:52Z；可在已有Actions额度内按冻结分支重建。完整文件清单及实测见 evidence/v6。

<details>
<summary>以下全部为历史记录（不作为当前执行者、产品形态、Windows测试、门禁或授权状态）</summary>

# Wenzhen V5.0：GitHub 分发的可安装 Agent 工具

日期：2026-11-12｜执行者：ZCode｜状态：**工程已实现并自测通过；正式 Release 需用户批准**

## 1. 产品形态（正式变更）

```
Agent（Codex / 其他兼容 MCP 或能执行命令的客户端）
  → MCP stdio（主）/ CLI（兼容）
  → Wenzhen Core（src + data + vendor）
  → 结构化命盘、规则分析、依据、中文报告
```

- 不再需要公网服务、域名、OAuth 或付费云。
- 本地按需运行，不常驻、不监听端口、不联网。
- 历史 HTTP/OAuth/Gateway 代码保留在仓库作工程记录，**不进安装包**，也不再是交付前提。

## 2. 已实现的入口

| 入口 | 文件 | 说明 |
|---|---|---|
| MCP stdio | `gateway/mcp-stdio.mjs` | 一行一条 JSON-RPC；stdout 只有协议消息，日志走 stderr；支持 initialize / tools-list / tools-call / ping；未知方法 -32601、参数错 -32602、解析错 -32700 |
| CLI | `bin/wenzhen.mjs` | `wenzhen <paipan\|analyze\|report\|evidence>`，JSON 进 JSON 出，支持 `--in` 与 stdin |
| 共用核心 | `gateway/service.mjs` | 两个入口都调用同一个 `callTool`，不存在两套算法 |

四个工具：`wenzhen_paipan`、`wenzhen_analyze`、`wenzhen_evidence`、`wenzhen_report`。

## 3. 计算指纹的修正（本轮重要问题）

**问题**：旧 `fingerprint()` 扫描整个 `src/data/vendor/contracts/gateway` 目录。安装包只带运行时文件，因此「仓库里算出的指纹」与「安装后的指纹」不同——跨客户端一致性核对会直接失效。

**修复**：新增 `gateway/runtime-inputs.mjs`，把指纹范围限定为**参与计算的文件**：

- `src/**`（排除 `*.test.mjs`）
- `vendor/**`（排除安装器生成的 `vendor/package.json` 元数据）
- `contracts/**`
- `data/jieqi/**`、`data/rules/**`、`data/wenzhen/**`、`data/eqtime.json`、`data/classics/qiongtong.json`
- `gateway/{service,paipan,complete,rule-evaluator,errors,version,runtime-inputs}.mjs`
- `gateway/{knowledge,conflict,corpus}-lock.json`（运行时读取的规则/冲突/语料锁）

实测：仓库指纹与安装包指纹相同（`5d6398ca…` 在两者一致，测试 `tools/package.test.mjs` 断言）。

## 4. 安装包

构建：`node tools/build-package.mjs --out /tmp/wenzhen-1.3.6.tar.gz`

实测结果（2026-11-12）：

| 指标 | 值 |
|---|---|
| 版本 | 1.3.6 |
| 打包后 | **734 KB** |
| 解压安装 | **2.87 MB**（81 个文件） |
| 包内校验 | `SHA256SUMS`（逐文件） |
| 实测首次安装耗时 | 秒级（本机） |

包含：`bin/wenzhen.mjs`、MCP stdio、`gateway` 运行模块、`src`、`data`（规则/节气/参考表/公版穷通宝鉴）、`contracts`、`vendor/lunar.js`（MIT）、`SKILL.md`、`README.md`、`install.mjs`、`uninstall.mjs`、`package.json`、`SHA256SUMS`。

**不包含**：测试、`gateway` 的 HTTP/OAuth/部署代码、`docs`、`out`、`.git`、Docker、研究截图、非公版古籍全文、日志、令牌、私人命例。

## 5. 安装 / 升级 / 回滚 / 卸载

```bash
tar -xzf wenzhen-1.3.6.tar.gz
cd wenzhen-1.3.6
node install.mjs                       # 默认前缀 ~/.local/share/wenzhen
node install.mjs --prefix ~/.wenzhen   # 自定义
```

安装器先逐文件校验 `SHA256SUMS`，不符即拒绝。安装后输出：版本、路径、文件数、占用、启动器、卸载命令。

- 升级：新包 `node install.mjs --force`；旧版本目录保留，可手动删。
- 回滚：卸载当前版本 → 用旧包重装。
- 卸载：`node <prefix>/wenzhen-<version>/uninstall.mjs --prefix <prefix>`，只删安装器写入内容。

## 6. Agent 接入

MCP stdio 命令：

```
node <prefix>/wenzhen-1.3.6/gateway/mcp-stdio.mjs
```

客户端配置字段不同，按各自文档放进等价位置（`mcpServers` / `mcp_servers`），示例见包内 `README.md`。

CLI：`wenzhen paipan --in req.json` 或管道输入。

## 7. Skill

`skill/wenzhen/SKILL.md`（包内根目录同名）。覆盖 V5 要求的 14 项：用途与限制、何时调用、MCP/CLI 选择、出生资料字段、缺时辰处理、真太阳时/子时/历法、错误处理、命盘读取、依据读取、计算事实与传统推断的区分、防编造、隐私、版本。

## 8. 测试（本机实测）

| 测试 | 命令 | 结果 |
|---|---|---|
| MCP stdio 全流程 | `node gateway/mcp-stdio.test.mjs` | PASS（初始化/四工具/错误/连续调用/干净退出/stdout 无污染） |
| 安装包端到端 | `node tools/package.test.mjs` | PASS（构建→解压→安装→CLI→MCP→一致性→卸载无残留） |
| CLI/MCP 一致性 | 同上内断言 | `facts` 深度相等，指纹相同且等于仓库指纹 |
| 开发门禁 | `bash tools/ci.sh` | PASS 7/7 |
| 旧产品验收 | `node tools/accept.js` | 12/12 |

云端：`mcp-stdio`、`local-release`（安装包 e2e）、`resource-benchmark` 已纳入 `release-gate.mjs`，随 Strict Release 作业在 GitHub Runner 执行。

## 9. 兼容性

| 平台 | 状态 |
|---|---|
| macOS（arm64，Node 26） | 实测 PASS（本机） |
| Linux（x64，Node 22.23.5） | 由 GitHub Runner 的 `local-release` 步骤覆盖 |
| Windows | **未测试**，不宣称支持；安装器已写 `.cmd` 启动器，但未验证 |

Node 版本要求：`>=22`（`package.json` 声明）。

## 10. 与旧验收的关系

- 旧 CLI 12/12、七组门禁 7/7、52/52 公开参考、144 冻结集：全部保留，未降级。
- `production-authorization`：正式标记为 **`N/A`**（本地工具不需要公网部署），历史记录保留，不改写成 PASS。
- `two-real-agent-clients` 调整为 **`two-real-agent-local-install`**：需两位真实 Agent 各自安装并调用。
- `normalized-start-second-independent-oracle`：**仍 BLOCKED**，形态变化不降低秒级标准。

## 11. 尚未完成

1. 正式 GitHub Release 发布（需要用户批准；当前无 workflow scope，发布脚本也需授权）。
2. 两位真实 Agent 的安装与调用回执（只能用户本人操作）。
3. Windows 安装验证。
4. 秒级独立参考。

---

## 12. V5.1 修复（2026-11-12）

### 12.1 真实客户端验收器改为本地 stdio

旧 `client-verifier.mjs` 仍要求 HTTPS endpoint、`streamable-http/https-api`、`authenticated=true` 与「两客户端同 endpoint」——本地 MCP stdio 即使成功也永远过不了。已重写为本地模式：

必需字段：`agent`、`agent_version`、`client_type`（`mcp-stdio`/`cli`）、`os`、`runtime`、`started_by_user`、`transport`（MCP 必须 `stdio`）、`install_path`、`mcp_command`（必须指向该安装目录内的 `mcp-stdio.mjs`）、`discovered_tools`（四工具）、`tool_call_completed`、`case_id`、`engine_fingerprint`、`fact_digest`、`package_version`、`installed_package_sha256`、`commit_sha`、`evidence_url`、`user_ack_url`。

判定：至少两个**不同 Agent**、各自独立安装（`install_path` 不同）、都走 stdio、且与当前包哈希/指纹/事实/Commit 一致。CLI-only 记录可以存在，但不计入双客户端。合成正例 1 组 + 负例 16 组（同 Agent 两次、同路径、指纹/事实不同、缺包哈希、旧版本、缺回执、缺工具、伪造链接、SIMULATED、非用户启动、错 Commit、命令越界、非 stdio、CLI 冒充、路径穿越）。

### 12.2 安装/卸载安全

- 安装：逐文件校验 → 复制到 `<prefix>/.wenzhen-staging-*` → 同版本旧目录先改名为 `*.backup-*` → 原子 rename 到目标 → **成功后才**切换启动器（临时文件 + rename）→ 失败自动回滚。
- 拒绝：包内符号链接、`SHA256SUMS` 中的绝对路径/`..`、外来启动器（无 `# wenzhen-launcher v1` 标记且未加 `--force`）。
- 卸载：所有权以包内 `SHA256SUMS` 为准；发现用户新增文件 → 退出码 2、**一个文件都不删**、列出冲突；启动器只在标记匹配且指向本目录时删除。
- 负例测试 `tools/package-safety.test.mjs`：空格路径、同版本重装备份、外来启动器、校验失败不留目录、用户文件冲突、冲突解除后干净卸载、升级共存（1.3.6 + 1.3.7，启动器指向新版）。

### 12.3 版本语义分离

| 字段 | 值来源 | 示例 |
|---|---|---|
| product_version | `ENGINE.version`（与包一致） | 1.3.6 |
| engine_version | `ENGINE.version` | 1.3.6 |
| cli_adapter_version | `gateway/adapters.mjs` | 1.0.0 |
| mcp_adapter_version | `gateway/adapters.mjs` | 1.0.0 |
| engine_fingerprint | 运行时输入哈希 | 5d6398ca… |

`wenzhen --version` 与 `mcp-stdio.mjs --version` 都输出机器可读 JSON；MCP `initialize` 的 `serverInfo.version` 为 product_version，`_meta` 另给 engine_version / engine_fingerprint / mcp_adapter_version。

### 12.4 MCP 边界处理

- 未 `initialize` 就调用工具/列表 → `-32002 Server not initialized`（已修一处「设标志位在 return 之后」的实现错误）。
- 单行超过 1 MiB → `-32600 Request too large`。
- 客户端请求旧协议版本时，服务端返回自己支持的 `2025-06-18`。
- SIGTERM / stdin EOF 干净退出，退出码 0。
- 测试：`gateway/mcp-stdio.test.mjs` 覆盖初始化顺序、四工具、错误、连续调用、超大输入、SIGTERM、stdout 无污染。

### 12.5 仍未完成

- Windows：`NOT_RUN`（无 workflow scope 新增 windows runner；未宣称支持）。
- 正式 GitHub Release：未发布，等待用户批准。
- 两位真实 Agent：`BLOCKED`，需用户按 `USER-CONTROLLED-CLIENT-TEST.md` 操作。
- 秒级独立参考：`BLOCKED`。


</details>


</details>
