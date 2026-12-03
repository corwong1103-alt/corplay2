# corplay 3.0.0 — local candidate

Node.js >= 22（构建固定 22.23.5）。MCP stdio 是主接口，CLI 与 SKILL.md 是兼容入口。无需 npm install、服务器、端口、OAuth、Docker 或云端主机。

## 给用户的两种安装方式

### A. 让 Agent 安装（推荐）

把这个仓库链接和下面这句话交给有本地命令权限的 Agent：

> 按 `INSTALL_FOR_AGENT.md` 帮我安装 corplay，完成校验、安装、MCP 注册和四个工具的实测，最后给我中文报告和卸载方法。

Agent 会读取包内 `INSTALL_FOR_AGENT.md`，自动下载已冻结候选、校验 SHA256、安全解压、安装、注册当前客户端并自检。你不需要逐条复制终端命令。

### B. 手动安装（高级）

先对照 GitHub 候选交付报告校验 tar.gz 的 SHA256；包内 `SHA256SUMS` 只校验包内单文件。`SOURCE.json` 记录真实源 Commit/tree，不是 PR 合并 SHA。

macOS/Linux：

```sh
tar -xzf corplay-3.0.0.tar.gz
node corplay-3.0.0/install.mjs --prefix "$HOME/.local/share/corplay" --package-sha256 "$CORPLAY_PACKAGE_SHA256"
node "$HOME/.local/share/corplay/corplay-3.0.0/bin/corplay.mjs" --version
```

Windows PowerShell：使用同一 Artifact 中单独校验的 `extract-package.mjs`：

```powershell
Get-FileHash .\corplay-3.0.0.tar.gz -Algorithm SHA256
node .\extract-package.mjs .\corplay-3.0.0.tar.gz --sha256 $env:CORPLAY_PACKAGE_SHA256 --out .\corplay-unpacked
node .\corplay-unpacked\corplay-3.0.0\install.mjs --prefix "$env:LOCALAPPDATA\corplay" --package-sha256 $env:CORPLAY_PACKAGE_SHA256
node "$env:LOCALAPPDATA\corplay\corplay-3.0.0\bin\corplay.mjs" --version
```

`CORPLAY_PACKAGE_SHA256` 必须替换为交付报告中的 64 位哈希。安装器会记录该哈希；它无法从解压目录重建外层 tar.gz，所以必须先校验外层归档。安装前会逐文件校验，外来启动器默认拒绝；同版本 `--force` 保留 backup；用户额外文件会阻止破坏性卸载。不要在未检查过的 prefix 上使用 `--force`。

## 当前客户端配置（仅用户明确选择后执行）

一个已验证 Runtime 可被多个客户端复用；每个客户端必须启动独立 stdio 进程并真实发现/调用工具。CI 模拟不算真实 Agent 证据。

```sh
CORPLAY_RUNTIME="$HOME/.local/share/corplay/corplay-3.0.0"
codex mcp add corplay -- node "$CORPLAY_RUNTIME/gateway/mcp-stdio.mjs"
claude mcp add --transport stdio --scope user corplay -- node "$CORPLAY_RUNTIME/gateway/mcp-stdio.mjs"
```

不要修改已有ZCode配置。本轮V8须用户亲自决定客户端切换；以下仅为历史配置方法说明。ZCode：在 `~/.zcode/cli/config.json` 的 `mcp.servers` 增加 `corplay`（见 `INSTALL_FOR_AGENT.md` 第 6 节），新会话生效。
客户端重启后请求发现：`corplay_paipan`、`corplay_analyze`、`corplay_evidence`、`corplay_report`。

官方命令参考（2026-11-12 核对）：

- https://learn.chatgpt.com/docs/extend/mcp?surface=cli
- https://code.claude.com/docs/en/mcp

## Skill 发现

Runtime 目录里的 SKILL.md 不会被自动发现。包内 `skills/corplay/SKILL.md` 是标准布局；复制到**不存在**的技能目录即可（不要覆盖同名技能）：

- Codex：`~/.agents/skills/corplay/SKILL.md`
- Claude Code：`~/.claude/skills/corplay/SKILL.md`

重启客户端后请求 corplay 技能。Skill 只是调用说明，不能替代 Runtime 安装与 MCP 注册。

官方参考：
https://learn.chatgpt.com/docs/build-skills
https://code.claude.com/docs/en/skills

## 公开合成命例自检（无真实出生数据）

```sh
printf '%s\n' '{"api_version":"wenzhen.paipan.v1","calendar":"solar","birth_datetime":"2020-01-15T00:00:00","time_precision":"second","sex":"male","timezone_offset_minutes":480,"longitude":120,"true_solar_time":"off","late_zi":"off","jieqi_source":"lunar-js","ref_year":2026}' | node "$HOME/.local/share/corplay/corplay-3.0.0/bin/corplay.mjs" paipan
```

期望四柱：`己亥 丁丑 丁巳 庚子`。`engine.fingerprint` 与 `SHA256(JSON.stringify(facts))` 对照候选 `verification.json`/`CORPLAY-CANDIDATE.json`。CLI 通过不等于满足双真实 MCP 客户端验收。

四个 CLI 命令：

```sh
node "$CORPLAY_RUNTIME/bin/corplay.mjs" paipan   --in case.json
node "$CORPLAY_RUNTIME/bin/corplay.mjs" analyze  --in case.json
node "$CORPLAY_RUNTIME/bin/corplay.mjs" report   --in case.json
node "$CORPLAY_RUNTIME/bin/corplay.mjs" evidence --in evidence-request.json
```

`evidence` 使用独立 schema `contracts/v1/evidence.request.schema.json`，不要把出生参数传给它。

## 升级、回滚、卸载

不同版本目录共存。校验新归档后，用**同一 prefix** 运行新版本安装器，再显式把各客户端 MCP 路径更新到新版本；直接指向 MCP 的路径不会跟随 CLI launcher。保留旧版本与归档直到验证完成。

回滚：把客户端指回保留的旧 Runtime，核对 `--version`/fingerprint；CLI 用已验证的旧安装器切换（同版本 `--force` 保留 backup）。改动/删除 Runtime 前先停止已连接客户端。

```sh
node "$CORPLAY_RUNTIME/uninstall.mjs" --prefix "$HOME/.local/share/corplay" --dry-run
node "$CORPLAY_RUNTIME/uninstall.mjs" --prefix "$HOME/.local/share/corplay"
```

先看 dry-run；未知用户文件会导致拒绝。backup/其他版本不会自动删除。只通过客户端文档化方式移除 corplay MCP 条目与对应 Skill（`codex mcp remove corplay`、`claude mcp remove --scope user corplay`），不要删除整个配置文件。

## 隐私与验收

Runtime 输入只在内存中处理，不写命例日志、无网络依赖。stdout 只含协议 JSON；不含出生资料的启动诊断写 stderr。私有报告/命例/Token 与非授权古籍不会打包。

`INSTALLABLE_CANDIDATE_READY` 不等于 `FINAL_ACCEPTED`。两种由用户亲自启动的真实 MCP Agent 回执，以及 normalized-start-second 独立 oracle，仍是单独的 BLOCKED 最终门禁。

## 产品 3.0.0 / 引擎 1.3.6

产品命名空间、命令、前缀、Skill 与工具 ID 是有意的 breaking change。bazi-offline 引擎保持 1.3.6，facts 与计算指纹不变。`wenzhen.paipan.v1` 等 `wenzhen.*` schema 是内部兼容合同。显式旧 `wenzhen_*` 调用可兼容，但不会作为八个工具默认暴露。`corplay_report` 只改产品标题。旧 Wenzhen 安装/Artifact/Skill/配置原样保留，不自动迁移。当前下载、SHA 与完整步骤见 https://github.com/corwong1103-alt/bazi-offline/blob/codex/wz-master-001/docs/wz-master/CORPLAY-INSTALL.md 。不要把旧 Wenzhen 1.3.6 包当作 corplay。
