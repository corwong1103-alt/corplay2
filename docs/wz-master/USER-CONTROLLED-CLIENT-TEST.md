# 当前真实客户端验收已迁移corplay

2026-11-12｜当前corplay权威状态

当前产品名corplay2.0.0。请使用[CORPLAY-INSTALL.md](https://github.com/corwong1103-alt/bazi-offline/blob/codex/wz-master-001/docs/wz-master/CORPLAY-INSTALL.md)中的实际新Artifact/哈希/注册名/四工具/新回执。下方完整旧Wenzhen指南仅供历史回读，不能按其旧名称冒充新产品验收，也不自动删除旧安装/Skill/配置。


<details><summary>以下为历史Wenzhen产品/执行与审计记录，保持原名；当前入口以上方corplay为准</summary>

# Wenzhen 1.3.6｜用户操作的真实双客户端验收（V6）

候选已经上传：[实际 Artifact](https://github.com/corwong1103-alt/bazi-offline/actions/runs/43189917023/artifacts/13929379439)；[构建与三平台证据](https://github.com/corwong1103-alt/bazi-offline/actions/runs/43189917023)。正式 Release 未发布。以下命令由用户本人选择执行；Codex 本轮没有在用户 Mac 下载、安装、配置或启动任何 Agent。当前实际 Agent 验收 **NOT_RUN / BLOCKED**。

## 环境与源码身份

Node.js >=22；构建/CI 固定 Node 22.23.5、zlib 1.3.1-e00f703。使用已安装并有仓库读取权限的 gh。无 npm install、Docker、端口、域名、OAuth 或新订阅。公开发布版本元数据核对于 2026-11-12：Codex CLI 0.167.2、Claude Code 2.1.322；这是官方发布元数据参考，**不代表用户本机版本或已做真实 Agent 测试**。由用户运行 `codex --version`、`claude --version` 记录实际版本，不能自动升级或安装它们。

- 实际源 Commit：`275efcd7ad09e2339c1f65c436e79344f04d433f`；Tree：`961ef25d0ac9b85e956a7080c003bcdef0cc0050`。
- 包：`wenzhen-1.3.6.tar.gz`，743827 bytes；Runtime 89 文件、2954560 bytes（约 2.82 MiB），另有少量启动器/安装记录。
- 包 SHA256：`26b7ff71aa747ce7afee532c808fdc609dfbe815df8cafb0e31649eb25cb9282`。
- 解压脚本 SHA256：`d7d181639ac130533d7a8a8d69030f6e2b53343843a2a044838b64654aa440b1`。
- Artifact ZIP SHA256：`614df3cb097e524f6854e0980020546e8b027d6cc3c821b50b2affc8a9ff2e61`。ZIP 哈希不是 tar.gz 哈希。
- Artifact 到期：**2027-02-10T09:15:52Z UTC**（90 天）。冻结分支 `codex/wz-candidate-1.3.6-275efcd7` 已回读到同一完整 Commit；不是正式 Release/Tag。
- 完整文件清单、逐文件大小和 SHA256：随包的 package-manifest.json，并永久归档到本目录 evidence/v6/package-manifest.json。

## A｜获取、校验、安装一次（macOS/Linux）

下面整段可复制，不含虚构链接。它创建一个任务临时目录，只向选定的用户前缀安装；已有同版本会拒绝而不会自动覆盖。若 gh 未登录或无私有仓库权限，先由用户处理 GitHub 登录，不上传凭据。

```sh
set -eu
node --version
WZH_STAGE="$(mktemp -d "${TMPDIR:-/tmp}/wenzhen-candidate.XXXXXX")"
gh run download 43189917023 --repo corwong1103-alt/bazi-offline \
  --name wenzhen-1.3.6-installable-candidate --dir "$WZH_STAGE"
cd "$WZH_STAGE"
printf '%s  %s\n' \
  '26b7ff71aa747ce7afee532c808fdc609dfbe815df8cafb0e31649eb25cb9282' 'wenzhen-1.3.6.tar.gz' \
  'd7d181639ac130533d7a8a8d69030f6e2b53343843a2a044838b64654aa440b1' 'extract-package.mjs' | shasum -a 256 -c -
node ./extract-package.mjs ./wenzhen-1.3.6.tar.gz \
  --sha256 '26b7ff71aa747ce7afee532c808fdc609dfbe815df8cafb0e31649eb25cb9282' --out "$WZH_STAGE/unpacked"
node "$WZH_STAGE/unpacked/wenzhen-1.3.6/install.mjs" \
  --prefix "$HOME/.local/share/wenzhen" --package-sha256 '26b7ff71aa747ce7afee532c808fdc609dfbe815df8cafb0e31649eb25cb9282'
WZH_RUNTIME="$HOME/.local/share/wenzhen/wenzhen-1.3.6"
node "$WZH_RUNTIME/bin/wenzhen.mjs" --version
```

Linux 没有 shasum 时，可将校验命令末尾替换为 `sha256sum -c -`。解压器还会在任何写入前独立检查 tar.gz SHA256，拒绝已有解压目标、符号链接、特殊文件、路径穿越、盘符、反斜杠与截断包。原生 Windows tar 的中文文件名转换本轮实测失败，**Windows 必须使用随 Artifact 提供的 Node 解压脚本**，不把原生 tar 宣称为兼容。

Windows PowerShell 的对应安装路径和命令：

```powershell
node --version
$WzhStage = Join-Path $env:TEMP ("wenzhen-candidate-" + [guid]::NewGuid().ToString("N"))
gh run download 43189917023 --repo corwong1103-alt/bazi-offline --name wenzhen-1.3.6-installable-candidate --dir $WzhStage
$Archive = Join-Path $WzhStage "wenzhen-1.3.6.tar.gz"
$Extractor = Join-Path $WzhStage "extract-package.mjs"
if ((Get-FileHash $Archive -Algorithm SHA256).Hash.ToLower() -ne "26b7ff71aa747ce7afee532c808fdc609dfbe815df8cafb0e31649eb25cb9282") { throw "archive SHA256 mismatch" }
if ((Get-FileHash $Extractor -Algorithm SHA256).Hash.ToLower() -ne "d7d181639ac130533d7a8a8d69030f6e2b53343843a2a044838b64654aa440b1") { throw "extractor SHA256 mismatch" }
node $Extractor $Archive --sha256 "26b7ff71aa747ce7afee532c808fdc609dfbe815df8cafb0e31649eb25cb9282" --out (Join-Path $WzhStage "unpacked")
node (Join-Path $WzhStage "unpacked/wenzhen-1.3.6/install.mjs") --prefix "$env:LOCALAPPDATA/wenzhen" --package-sha256 "26b7ff71aa747ce7afee532c808fdc609dfbe815df8cafb0e31649eb25cb9282"
$WzhRuntime = "$env:LOCALAPPDATA/wenzhen/wenzhen-1.3.6"
node "$WzhRuntime/bin/wenzhen.mjs" --version
```

## B｜Codex CLI 的实际注册和工具发现

用户决定接入时，自己执行；**命令会写 Codex 的 MCP 配置**：

```sh
WZH_RUNTIME="$HOME/.local/share/wenzhen/wenzhen-1.3.6"
codex --version
codex mcp add wenzhen -- node "$WZH_RUNTIME/gateway/mcp-stdio.mjs"
codex mcp list
```

默认配置文件 `~/.codex/config.toml`；仅添加名为 wenzhen 的条目，不覆盖整个文件。用户重新打开或重启 Codex 客户端，然后在会话中用 `/mcp` 查看真实连接与工具。应发现恰好这四个 Wenzhen 工具：`wenzhen_paipan`、`wenzhen_analyze`、`wenzhen_evidence`、`wenzhen_report`。注册成功和 list 显示配置不等于已完成真实工具调用。

## C｜Claude Code 的实际注册和工具发现

第二种客户端明确选择 **Anthropic Claude Code**。官方支持本地 stdio，user scope 存 `~/.claude.json`（不是 settings.json）；以下命令与官方语法一致：

```sh
WZH_RUNTIME="$HOME/.local/share/wenzhen/wenzhen-1.3.6"
claude --version
claude mcp add --transport stdio --scope user wenzhen -- node "$WZH_RUNTIME/gateway/mcp-stdio.mjs"
claude mcp get wenzhen
```

用户本人打开/重启 Claude Code，输入 `/mcp`，确认连接和相同的四工具，再做下文真实调用。两种 Agent **可以共用此同一 Runtime 路径**，但每种客户端都必须启动自己的 stdio 子进程；不能共享一个进程来充数。若只使用 CLI，记录为 cli，不能替代第二位真实 MCP 客户端。

Windows 在 PowerShell 中用同一官方 CLI 语法，但 node 参数路径为 `"$WzhRuntime/gateway/mcp-stdio.mjs"`；仍由用户本人配置与启动，不由本任务自动执行。

## D｜两位 Agent 都要执行的公开合成命例

在每个真实客户端分别要求“通过 Wenzhen MCP 工具调用，保留原始 structuredContent，不要手算或仅运行 shell CLI”：

```json
{"api_version":"wenzhen.paipan.v1","calendar":"solar","birth_datetime":"2020-01-15T00:00:00","time_precision":"second","sex":"male","timezone_offset_minutes":480,"longitude":120,"true_solar_time":"off","late_zi":"off","jieqi_source":"lunar-js","ref_year":2026}
```

1. `wenzhen_paipan` 使用上面的输入；预期四柱 **己亥 丁丑 丁巳 庚子**。
2. `wenzhen_analyze`、`wenzhen_report` 使用同一输入；它们的 `chart.facts` 必须与 paipan 的 `facts` 一致，不能改写为确定人生预测。
3. `wenzhen_evidence` 输入 `{"rule_ids":["BZ-RULE-000013"]}`；预期一条 approved 的十神定义来源记录，不返回现代古籍全文。

paipan 的两个精确期望值（须从真实原始返回复算，不能把本指南数值当成实测回执）：

- Engine Fingerprint：`5d6398cac6a6b578bc7d4eec3159a1f6c7d553d430072048ad3b01fa3b5f6283`。
- Facts Digest：`39791d12d23c738ee95fb09242c17e15017061195e0a6ea4ba9b2d63f47a747c`。
- Digest 算法：UTF-8 编码 `JSON.stringify(structuredContent.facts)` 的 SHA256；不要重排/转写 JSON 字段，不要对整份响应或 markdown 求哈希。

CLI 自检可以复制下段；**这只是 CLI 证明，不算实际 Agent 验收**：

```sh
printf '%s\n' '{"api_version":"wenzhen.paipan.v1","calendar":"solar","birth_datetime":"2020-01-15T00:00:00","time_precision":"second","sex":"male","timezone_offset_minutes":480,"longitude":120,"true_solar_time":"off","late_zi":"off","jieqi_source":"lunar-js","ref_year":2026}' |
node "$HOME/.local/share/wenzhen/wenzhen-1.3.6/bin/wenzhen.mjs" paipan |
node --input-type=module -e 'import {createHash} from "node:crypto";let s="";for await(const c of process.stdin)s+=c;const r=JSON.parse(s);const d=createHash("sha256").update(JSON.stringify(r.facts)).digest("hex");console.log(JSON.stringify({pillars:r.facts.pillars.map(p=>p.gz),engine_fingerprint:r.engine.fingerprint,fact_digest:d}));if(r.engine.fingerprint!=="5d6398cac6a6b578bc7d4eec3159a1f6c7d553d430072048ad3b01fa3b5f6283"||d!=="39791d12d23c738ee95fb09242c17e15017061195e0a6ea4ba9b2d63f47a747c")process.exitCode=1;'
```

## E｜Skill 的真实发现机制（可选，用户操作）

Runtime 中的 SKILL.md 不会自动成为所有 Agent 的 Skill。用户可先明确让 Agent 阅读 `$HOME/.local/share/wenzhen/wenzhen-1.3.6/SKILL.md`。若需要自动发现，Codex 的用户目录是 `~/.agents/skills/wenzhen/SKILL.md`；Claude Code 是 `~/.claude/skills/wenzhen/SKILL.md`。

下面命令遇同名目录/链接会保留，不自动覆盖：

```sh
for WZH_SKILL_DIR in "$HOME/.agents/skills/wenzhen" "$HOME/.claude/skills/wenzhen"; do
  if [ -e "$WZH_SKILL_DIR" ] || [ -L "$WZH_SKILL_DIR" ]; then
    printf '保留已有 Skill，请自行检查：%s\n' "$WZH_SKILL_DIR"
  else
    mkdir -p "$WZH_SKILL_DIR"
    cp "$HOME/.local/share/wenzhen/wenzhen-1.3.6/SKILL.md" "$WZH_SKILL_DIR/SKILL.md"
  fi
done
```

用户重开客户端并请求使用 Wenzhen Skill；Claude Code 可用 `/wenzhen`。Skill 被发现与 MCP 已连接是两件事，应分别记录。所有这些配置操作均尚未由 Codex 在用户电脑执行。

## F｜真实回执和独立审查

两份真实记录各含：产品名称/实际版本、OS/Node 版本、用户启动确认、独立 `stdio_session_id`、实际安装绝对路径/命令、四工具发现、调用完成、公开合成 case_id、源 Commit、包版本/哈希、Fingerprint/Digest、GitHub evidence_url 与 user_ack_url。相同路径允许，不同 Agent 与独立会话是硬要求；Codex/Codex CLI 或 Claude/Claude Code 的别名不能冒充两种 Agent。

保持 `gateway/client-attestations.json` 的真实记录 NOT_RUN，直到用户实际执行并确认。每个会话标识应有对应用户可核对的启动/工具调用证据；不能只凭填写一个标识就声称独立进程已验证。原始命盘、脱敏客户端截图/调用记录可以贴 Issue #6，但仅公开合成资料。不要上传完整客户端配置、令牌、Cookie、真实生辰或进程凭据。验收器只做结构/一致性检查，真实身份和证据必须由 ChatGPT 审阅链接。

回执字段模板（模板不会通过验收）：

```json
{
  "agent": "Codex",
  "agent_version": null,
  "client_type": "mcp-stdio",
  "os": null,
  "runtime": null,
  "status": "NOT_RUN",
  "started_by_user": false,
  "transport": "stdio",
  "stdio_session_id": null,
  "install_path": null,
  "mcp_command": null,
  "discovered_tools": [],
  "tool_call_completed": false,
  "case_id": "synthetic-2020-male-001",
  "commit_sha": "275efcd7ad09e2339c1f65c436e79344f04d433f",
  "engine_fingerprint": null,
  "fact_digest": null,
  "package_version": "1.3.6",
  "installed_package_sha256": null,
  "evidence_url": null,
  "user_ack_url": null
}
```

第二份填 Claude Code 的实际信息。当前 published candidate 身份见 CANDIDATE.json；报告提交不会更换它。严格发布会重新检出其源 Commit，实际重建 tar.gz 并比对该哈希；如果任一打包输入已修改或来源不属于当前历史，旧回执不能放行。

## G｜升级、回滚、关闭和卸载

新版先下载并验证其对应冻结哈希，再安装到同一 prefix 的**不同版本目录**；旧目录保留。然后由用户把两种 Agent 的 MCP 路径改为新版本，并重做指纹/事实验收。MCP 的显式路径不会自动追随 CLI 启动器。确需同版本重装才使用 `--force`，它保留旧目录备份。回滚时重新指向留存的旧 Runtime；CLI 可用已验证旧包的 installer 配合相同 prefix 和 `--force` 恢复。

用户先停止相关客户端连接，再撤销 Wenzhen 条目和卸载：

```sh
codex mcp remove wenzhen
claude mcp remove --scope user wenzhen
node "$HOME/.local/share/wenzhen/wenzhen-1.3.6/uninstall.mjs" --prefix "$HOME/.local/share/wenzhen" --dry-run
node "$HOME/.local/share/wenzhen/wenzhen-1.3.6/uninstall.mjs" --prefix "$HOME/.local/share/wenzhen"
```

仅移除自己的 Wenzhen 配置；不要删整个配置文件。用户新增文件会使卸载退出码 2 并保留内容。其他版本/备份不会自动删除；Skill 副本只有确认本轮创建且内容未改后才手动移除。安装验证完成后，用户可删除自己刚生成的 `$WZH_STAGE` 临时目录；保留最小 Runtime，不保留多份下载包或 node_modules。

## H｜Artifact 到期后的冻结源码重建

候选指针分支已固定到 275efcd7ad09e2339c1f65c436e79344f04d433f；原源码与构建脚本永久提交 GitHub。仅由用户决定重新触发（不启动任何 Agent）：

```sh
gh workflow run wz-candidate.yml --repo corwong1103-alt/bazi-offline --ref codex/wz-candidate-1.3.6-275efcd7
```

该 workflow 固定 Node 22.23.5，仍比较三平台实际归档 SHA；预期 tar.gz 哈希为 26b7ff71aa747ce7afee532c808fdc609dfbe815df8cafb0e31649eb25cb9282。若未来 Actions 镜像/工具不可用，明确报重建失败，不换环境后伪称等价。不要使用开发分支新 HEAD 来替代冻结 Commit。运行仅限已有 Actions 额度，无付费资源授权。

## 官方依据（2026-11-12 实际读取）

- Codex CLI/MCP 命令与配置：https://learn.chatgpt.com/docs/extend/mcp?surface=cli
- Codex Skill 目录：https://learn.chatgpt.com/docs/build-skills
- Claude Code stdio、scope、配置与 /mcp：https://code.claude.com/docs/en/mcp
- Claude Code Skills：https://code.claude.com/docs/en/skills
- 官方发布包元数据：https://registry.npmjs.org/@openai/codex/latest 、https://registry.npmjs.org/@anthropic-ai/claude-code/latest

最终门禁仍为 BLOCKED：两种实际 Agent 及 normalized-start-second-independent-oracle。本指南和三平台自动化测试不构成真实 Agent 或秒级独立 oracle。


</details>
