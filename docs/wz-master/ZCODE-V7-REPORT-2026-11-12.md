# corplay 2.0.0｜ZCode 实际安装、真实 MCP 调用与安装体验修复报告（V7）

- 报告时间：2026-11-12（UTC 12:33–13:00 / 本地 20:33–21:00）
- 执行 Agent：**ZCode**（用户正式接管，Codex 暂停；未启动 Codex/Claude Code/DSH）
- 任务：Issue #6 / PR #7（工程）/ PR #9（协调，仓库 `corwong1103-alt/wenzhen`）
- 结论：**安装成功；ZCode 客户端 MCP 真实可用；四工具全部实测正确；Final acceptance 仍 BLOCKED（双真实 Agent 门禁与秒级独立 oracle 未变）**

## 1. 接管与 Commit

| 项 | 值 |
|---|---|
| 接管时间 | 2026-11-12T12:33Z（本地 20:33） |
| 起始分支 HEAD | `866a3c321147c7416506ab40e4cd412ee83a0e21` |
| P0 实装源 Commit | `59ca47d2761110a131fcd35c471a89171cd4367b`（冻结候选） |
| P1 修复 Commit | `218996158ecd137409c9b01539b41ae14c7c9950`（本轮新增，已推送） |
| 协调 PR #9 起始 | `e6b286e20fecb53b4a74e19625d2e65804183b1d` |
| 报告提交 Commit | 以本次 GitHub 回读为准（本文件所在提交） |

## 2. 安装环境与权限

- ZCode 运行在**用户 Mac 本机**：MacBookAir / macOS 26.5.2 (25F84) / darwin arm64。
- Node **v26.0.0**（要求 >=22）；npm 11.12.1；`gh` 已登录 `corwong1103-alt`，scopes: `gist, read:org, repo`（未打印 Token）。
- 磁盘可用 **17 GiB**（228Gi/92% 已用）；安装前不存在 `~/.local/share/corplay` 或 `~/.local/share/wenzhen`。
- ZCode 配置位置与 MCP 能力：`~/.zcode/cli/config.json` → `mcp.servers`，**支持 stdio**（已有 playwright/jev/affinity/blender/craft-anything）。
- 权限边界：只写 `~/.local/share/corplay`、本轮临时目录、ZCode 自身配置一项；无 sudo、无 Docker、无 npm install、无全仓库 clone 到用户目录。

## 3. 完整安装经过（P0）

1. `gh run download 43206074458 --repo corwong1103-alt/bazi-offline --name corplay-2.0.0-installable-candidate --dir <tmp>/dl`
2. 校验：
   - `corplay-2.0.0.tar.gz` = `9dbeac6aa3dd6e1febfaf17202ceaa9a1d9a7f89ae0fb75c04ed679c7efd6182` ✅（与 Issue 记录一致）
   - `extract-package.mjs` = `8462f68c0dad65306882485fafe2440c1633f4c7b56554b54cb581fcaafafe0c` ✅
3. 审阅解压器源码（下载代码不盲跑）：先验外层哈希、拒绝路径穿越/链接/覆盖、上限 32MiB、无网络。
4. `node extract-package.mjs ... --sha256 9dbeac6a... --out <tmp>/pkg` → 90 files，包内 `SHA256SUMS` 全部 OK。
5. 审阅 `install.mjs`：逐文件校验、事务化 staging→runtime→launcher→record、失败回滚、拒绝外来启动器、不改 Agent 配置。
6. `node install.mjs --prefix ~/.local/share/corplay --package-sha256 9dbeac6a...`
   - 结果：installed=true，90 files，**2,957,471 bytes**，launcher `~/.local/share/corplay/bin/corplay`，backup=null（全新安装）。

## 4. 实际执行的命令（摘要）

```sh
gh run download 43206074458 --repo corwong1103-alt/bazi-offline --name corplay-2.0.0-installable-candidate --dir "$TMPROOT/dl"
shasum -a 256 "$TMPROOT/dl/corplay-2.0.0.tar.gz" "$TMPROOT/dl/extract-package.mjs"
node "$TMPROOT/dl/extract-package.mjs" "$TMPROOT/dl/corplay-2.0.0.tar.gz" --sha256 9dbeac6a... --out "$TMPROOT/pkg"
node "$TMPROOT/pkg/corplay-2.0.0/install.mjs" --prefix "$HOME/.local/share/corplay" --package-sha256 9dbeac6a...
node "$RT/bin/corplay.mjs" --version
node "$RT/bin/corplay.mjs" paipan  --in case.json
node "$RT/bin/corplay.mjs" analyze --in case.json
node "$RT/bin/corplay.mjs" report  --in case.json
node "$RT/bin/corplay.mjs" evidence --in evidence.json
```

## 5. 错误、问题与根因

| # | 现象 | 根因 | 处理 |
|---|---|---|---|
| 1 | 包内 README 仍写 `bin/wenzhen.mjs`、`WZH_PACKAGE_SHA256`、`/wenzhen` | V6 更名时漏改 `tools/package/README-PACKAGE.md` | 本轮修复并以新 Commit/新候选重建 |
| 2 | CLI 无头运行报 `[1309] GLM Coding Plan expired` | `zcode` CLI 默认 provider 走 zai OAuth，而计划未开通/过期 | 不用 CLI 冒充 MCP；改用桌面 ZCode 新会话验证 |
| 3 | 当前桌面会话工具清单无 `corplay_*` | MCP 在**会话启动时**加载，配置变更晚于本会话启动 | 新建议会（`sess_d0eeb27b...`）后四个工具真实出现并调用 |
| 4 | 新会话 analyze/report 结果被截断 | ZCode 对单条工具结果有 50,000 model-bytes 预算 | 如实记录；保留前缀与 CLI 全量输出逐字节比对 |
| 5 | 缺 `--in` 时 CLI 返回 `E_INTERNAL` | 参数缺失未归入输入错误码 | 记录为次要缺陷，未改引擎；下轮可修正 |
| 6 | 手动 UI 自动化两次误触（设置页/弹窗） | 索引在弹窗出现后位移 | 未产生配置或文件副作用；重新观察后继续 |

## 6. 安装版本与文件哈希

### 6.1 首次实装（冻结候选）

- Artifact：run `43206074458` / artifact `13936764037`，artifact ZIP digest `sha256:fb30dd3f0707cae653a1ba019197f465ced31e0426d2b5d08a328463bc120fda`
- 包：`corplay-2.0.0.tar.gz`，SHA256 `9dbeac6aa3dd6e1febfaf17202ceaa9a1d9a7f89ae0fb75c04ed679c7efd6182`，745,054 bytes
- 解压器：`8462f68c0dad65306882485fafe2440c1633f4c7b56554b54cb581fcaafafe0c`
- 源：`59ca47d2761110a131fcd35c471a89171cd4367b` / tree `cd700d405752619f43d26b1f9877fb0e1c70d654`

### 6.2 P1 修复后的新候选（本轮）

- Commit：`218996158ecd137409c9b01539b41ae14c7c9950` / tree `fc99f03341897f55ee8a7ce2c3f88e4ead9476e6`
- Artifact：run `43220567374` / artifact `13944633297`，ZIP digest `sha256:2b591d78832678c46d1654606999f180721c5e6083073de6e9ffa238d649a75a`
- 包：`corplay-2.0.0.tar.gz`，**SHA256 `49d8e08238b553919e111859f2048c3c8c4ccf8d8f0d2a70166e9226b19304ec`**，748,344 bytes
- 解压器 SHA 不变：`8462f68c0dad65306882485fafe2440c1633f4c7b56554b54cb581fcaafafe0c`
- Runtime：92 files / **2,970,193 bytes**（新增 `INSTALL_FOR_AGENT.md`、`skills/corplay/SKILL.md`）
- CI Node 22.23.5 / zlib 1.3.1-e00f703；本地 Node 26 重建 SHA 为 `18f5ba77…`，差异仅来自 `SOURCE.json` 的 build_node 与 1 byte 元数据，CI 产物为准。
- 覆盖安装：`install.mjs --force` 成功，保留 backup `corplay-2.0.0.backup-mwdjj6sz-d43fa97b`。

## 7. ZCode MCP 注册（最小配置变更）

文件：`~/.zcode/cli/config.json`（8,087 bytes，MD5 `f3df5bfb283addaac2204b892c467001`）

- 备份：`~/.zcode/cli/config.json.bak.corplay-20261112-203440`（原 7,868 bytes）
- 唯一 diff：`mcp.servers` 新增：

```json
"corplay": {
  "type": "stdio",
  "command": "node",
  "args": ["/Users/bigcor/.local/share/corplay/corplay-2.0.0/gateway/mcp-stdio.mjs"],
  "timeoutMs": 60000
}
```

- 未修改其他 server、未改 provider/model/permission/hooks；JSON 校验通过。

## 8. 真实 ZCode MCP 测试结果（关键证据）

### 8.1 真实会话

- 在 ZCode 桌面新建任务：`sess_d0eeb27b-e255-493f-b4ec-751fb5ebd2f5`（工作区 `顺水居`，模型 `deepseek-flash`）。
- 模型日志 `~/.zcode/cli/rollout/model-io-sess_d0eeb27b-....jsonl` 记录 `response.toolCalls`：

| 调用 | 工具名 | 结果 |
|---|---|---|
| 1 | `mcp__corplay__corplay_paipan` | 完整返回，`status=ok` |
| 2 | `mcp__corplay__corplay_analyze` | 真实返回，被 ZCode 50,000-byte 预算截断 |
| 3 | `mcp__corplay__corplay_report` | 真实返回，被 ZCode 50,000-byte 预算截断 |
| 4 | `mcp__corplay__corplay_evidence` | 完整返回，`BZ-RULE-000013` |

### 8.2 从真实 MCP 返回复算

- 四柱：**己亥 丁丑 丁巳 庚子** ✅
- Engine Fingerprint：`5d6398cac6a6b578bc7d4eec3159a1f6c7d553d430072048ad3b01fa3b5f6283` ✅
- Facts Digest：由实际 `facts` 复算 `SHA256(JSON.stringify(facts))` = `39791d12d23c738ee95fb09242c17e15017061195e0a6ea4ba9b2d63f47a747c` ✅
- `corplay_evidence`：status=ok，rule_id=`BZ-RULE-000013` ✅
- analyze/report 被截断前缀与 CLI 全量输出**逐字节相同**；截断是客户端预算，不是引擎错误。

## 9. CLI 测试结果

- `--version`：name=corplay / product 2.0.0 / engine 1.3.6 / fingerprint 一致。
- `paipan`：10,448 bytes 紧凑 JSON，四柱/指纹/digest 正确；stdout 纯 JSON，stderr 0 字节。
- `analyze`：82,221 bytes，status=partial；`report`：107,918 bytes，status=partial；`evidence`：3,223 bytes，status=ok。
- 负例：
  - 未知命令 → exit 2，stderr 用法，stdout 空。
  - 非法 JSON → exit 1，stdout `E_INVALID_JSON`。
  - 非法字段 → exit 1，`E_MISSING_FIELD`。
  - 非法规则编号 → exit 1，`E_NOT_SUPPORTED`。
  - 缺 `--in` → exit 1，`E_INTERNAL`（已记录为次要缺陷）。
- 离线：运行时无 `http/https/net/dns/tls` 导入，无 `fetch/WebSocket` 调用。
- MCP vs CLI：四个工具规范 JSON **完全一致**（paipan 10,448 / analyze 56,939 / report 72,596 / evidence 2,642 bytes 规范串）。
- 新包覆盖后：新旧包 CLI 输出逐字节一致；MCP 协议复测通过。

## 10. 四工具实际输出核验

| 工具 | 状态 | 核验 |
|---|---|---|
| corplay_paipan | ok | 四柱、指纹、facts digest 与冻结事实一致 |
| corplay_analyze | partial | 规则覆盖范围内的 `partial`，非错误；MCP/CLI 一致 |
| corplay_report | partial | 同上；含 markdown 报告 |
| corplay_evidence | ok | `BZ-RULE-000013` 可定位；非法 `BZ-RULE-999999` → `isError=true` / `E_NOT_SUPPORTED` |

## 11. PASS / FAIL / BLOCKED / NOT_RUN

- PASS：安装、SHA 校验、安全解压、CLI 四工具、MCP 协议四工具、ZCode 真实 MCP 调用、MCP/CLI 一致性、错误路径、stdout 纯净、离线、ZCode 配置最小变更、P1 新候选三 OS 构建。
- FAIL：无（本轮无门禁失败）。
- BLOCKED：
  - `two-real-agent-local-install`：ZCode 已提供一种真实客户端证据；仍缺第二种用户启动的不同 Agent（未启动 Codex），最终由用户/审查确认。
  - `normalized-start-second-independent-oracle`：仍 BLOCKED，标准未降。
- NOT_RUN：正式 Release / 合并 PR / 公开仓库（未授权）。

## 12. 配置文件实际修改

- 仅 `~/.zcode/cli/config.json` 新增 `mcp.servers.corplay`（8 行），备份同目录。
- 未修改 `~/.zcode/v2/*`、provider、credentials、hooks、其他 Agent 配置。
- 回滚：删除该 8 行并从备份恢复即可；命令见第 16 节。

## 13. GitHub CI

- 新候选：https://github.com/corwong1103-alt/bazi-offline/actions/runs/43220567374 （success，linux/macos/windows 三矩阵 + verify-and-publish）
- 旧冻结候选：https://github.com/corwong1103-alt/bazi-offline/actions/runs/43206074458 （保持不变）
- 本地回归：`extract-package.test`、`build-source.test`、`package-reproducibility.test`、`mcp-stdio.test`、`package.test`、`package-safety.test` 全部 PASS。

## 14. 磁盘与临时文件审计

| 项 | 大小 |
|---|---|
| `~/.local/share/corplay`（含当前 3.0M + backup 3.0M） | 6.1 MB |
| 本轮临时根 `~/.cache/corplay-zcode-20261112-203352` | 147 MB（其中 CLI 隔离 HOME 133M、repo 8.8M、下载/解包 ~11M） |
| 用户磁盘可用 | 17 GiB（安装前/后无实质变化） |

清理：报告提交后删除整个 `corplay-zcode-20261112-203352`（本轮自建；含 clone、下载、解包、CLI 缓存），保留 `~/.local/share/corplay` 与其 backup 供回滚，保留 ZCode 配置与备份。未删除任何用户原有文件。

## 15. P1 安装体验修复（本轮已做）

1. 修正包内 README 全部旧命令：`bin/wenzhen.mjs` → `bin/corplay.mjs`；`WZH_PACKAGE_SHA256` → `CORPLAY_PACKAGE_SHA256`；移除 `/wenzhen` 技能残留。
2. 新增根 `INSTALL_FOR_AGENT.md`：Agent 自助下载、双哈希校验、安全解压、事务安装、客户端最小注册、真实 MCP 自检、清理与卸载。
3. 包内新增标准 `skills/corplay/SKILL.md` 布局，并同时保留根 `SKILL.md` / `skill/corplay/SKILL.md`。
4. 根 README 首屏改为「A. 让 Agent 安装 / B. 手动安装」；`CORPLAY-INSTALL.md` 顶部指向 Agent 入口。
5. 构建脚本把 `INSTALL_FOR_AGENT.md` 与 `skills/corplay/SKILL.md` 纳入包与 `SHA256SUMS`，并校验 git tracked 输入。
6. 新候选重新构建、三 OS CI、SHA 回读、覆盖安装与全量回归完成；旧冻结包未改。

未做（下轮）：`install.mjs status/--dry-run` 子命令（uninstall 已有 `--dry-run`）、单命令自动下载安装器。

## 16. 安全卸载 / 回滚

```sh
# 预览
node "$HOME/.local/share/corplay/corplay-2.0.0/uninstall.mjs" --prefix "$HOME/.local/share/corplay" --dry-run
# 卸载（会拒绝未知用户文件）
node "$HOME/.local/share/corplay/corplay-2.0.0/uninstall.mjs" --prefix "$HOME/.local/share/corplay"
```

- 回滚到上一包：把 `corplay-2.0.0.backup-mwdjj6sz-d43fa97b` 恢复为 `corplay-2.0.0`（先停止使用该 Runtime 的客户端）。
- 撤销 ZCode 注册：删除 `~/.zcode/cli/config.json` 中 `mcp.servers.corplay`，或恢复 `config.json.bak.corplay-20261112-203440`；重启 ZCode。

## 17. 隐私

- 全程只用公开合成命例；未上传真实出生资料、Token、私钥或完整配置。
- 报告不含 API Key；ZCode 配置仅展示新增条目。
- 未把命例写入日志/提交；临时文件清理后不保留。

## 18. 未完成事项

- 第二种真实 Agent 的独立 stdio MCP 回执（需用户本人启动，未授权自动启动 Codex）。
- `normalized-start-second-independent-oracle`。
- 安装器 `status` / `--dry-run` 与单命令自动化（P1 余项）。
- 正式 Release / PR 合并 / 仓库公开（需用户授权）。

## 19. ZCode 额度与测量依据

- 本会话模型为 `custom:deepseek/deepseek-flash`（配置 `~/.zcode/cli/config.json` 与桌面 `provider_config.json`）。
- ZCode 未提供可读取的额度百分比 API；桌面仅显示第三方赠量卡片（ZCODE GLOBAL BUILD 300M GLM-5.3-Flash，2026-11-13 生效），不等于当前 DeepSeek 额度。
- 可测量依据：ZCode 子 Agent 报告 `subagent_tokens=152,881`；新建验证会话的 rollout 日志约 18 MB（含系统提示与工具结果），未出现额度/限流错误；CLI 无头尝试因 zai 计划 1309 失败（已停止该路径）。
- 因此无法给出可靠百分比；按“≤15% 停止新增工作”的规则，本轮在完成 P0/P1 与报告后停止新增改动。

## 20. 当前真实可用状态

- **安装成功**：`~/.local/share/corplay/corplay-2.0.0`，92 files / 2,970,193 bytes，launcher 可用。
- **MCP 可用**：ZCode 新会话真实调用 `mcp__corplay__corplay_paipan/analyze/report/evidence`，结果与 CLI 一致。
- **CLI 可用**：四命令 + 错误路径 + 离线 + 纯 stdout。
- **仍未 FINAL_ACCEPTED**：双真实 Agent 与秒级 oracle 保持 BLOCKED；正式 Release/合并未授权。
