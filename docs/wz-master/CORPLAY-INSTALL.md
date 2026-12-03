# corplay 2.0.0｜安装、MCP/CLI/Skill与用户真实验收

这是实际私有候选，不是正式Release：[下载](https://github.com/corwong1103-alt/bazi-offline/actions/runs/43206074458/artifacts/13936764037)，[三OS构建](https://github.com/corwong1103-alt/bazi-offline/actions/runs/43206074458)。用户本人操作安装/配置/Agent启动；本任务没有在用户Mac执行这些命令。

> 更省事的入口：[`INSTALL_FOR_AGENT.md`](https://github.com/corwong1103-alt/bazi-offline/blob/codex/wz-master-001/INSTALL_FOR_AGENT.md)。把仓库链接交给有本地命令权限的 Agent，说「按 INSTALL_FOR_AGENT.md 安装 corplay」，由 Agent 自动完成校验、安装、MCP 注册与自检；本文件保留为手动/高级流程。

## 身份、前置条件与旧产品保护
- 产品2.0.0、MCP/CLI适配器2.0.0；八字引擎仍1.3.6。工具IDs/命令/前缀属于breaking变更。
- Node>=22；已有gh且有私有仓库读取权限。无需npm install、Docker、服务器、域名、OAuth、新订阅或sudo。
- 新包 corplay-2.0.0.tar.gz；SHA256 9dbeac6aa3dd6e1febfaf17202ceaa9a1d9a7f89ae0fb75c04ed679c7efd6182；源码59ca47d2761110a131fcd35c471a89171cd4367b，Treecd700d405752619f43d26b1f9877fb0e1c70d654。
- 包745054 bytes；Runtime90文件/2957471 bytes；实测Linux x64/macOS arm64/Windows x64。构建固定Node22.23.5/zlib1.3.1-e00f703。
- Artifact到期2027-02-10T11:05:22Z（90天）；完整文件清单及证据在evidence/corplay-2.0.0；可从冻结分支codex/corplay-candidate-2.0.0-59ca47d2重建。
- 旧Wenzhen 1.3.6 Artifact/源码275efcd7…/SHA26b7ff71…和安装、启动器、Skill、MCP配置全部保留。不要把旧包改名安装成corplay；无需卸载旧版本。
- 新默认prefix是~/.local/share/corplay，Windows为%LOCALAPPDATA%/corplay；注册条目corplay。新卸载只针对corplay。不要把--prefix指向旧Wenzhen前缀；即使--force也会因旧记录归属而拒绝。
- api_version仍使用wenzhen.paipan.v1等**内部兼容合同**，输出api_version/engine.name等历史技术标识不等于产品仍叫Wenzhen。只发现四个corplay_*；显式wenzhen_*别名内部兼容，不默认展示八工具。corplay_report只改产品标题，facts不变。

## 一次安装（macOS/Linux）
下段仅供用户本人执行。若已有corplay同版本，正常安装会拒绝覆盖；确认重装才另加--force，旧版会备份。
```sh
set -eu
node --version
CORPLAY_STAGE="$(mktemp -d "${TMPDIR:-/tmp}/corplay-candidate.XXXXXX")"
gh run download 43206074458 --repo corwong1103-alt/bazi-offline --name corplay-2.0.0-installable-candidate --dir "$CORPLAY_STAGE"
cd "$CORPLAY_STAGE"
printf '%s  %s\n' '9dbeac6aa3dd6e1febfaf17202ceaa9a1d9a7f89ae0fb75c04ed679c7efd6182' 'corplay-2.0.0.tar.gz' '8462f68c0dad65306882485fafe2440c1633f4c7b56554b54cb581fcaafafe0c' 'extract-package.mjs' | shasum -a 256 -c -
node ./extract-package.mjs ./corplay-2.0.0.tar.gz --sha256 9dbeac6aa3dd6e1febfaf17202ceaa9a1d9a7f89ae0fb75c04ed679c7efd6182 --out "$CORPLAY_STAGE/unpacked"
node "$CORPLAY_STAGE/unpacked/corplay-2.0.0/install.mjs" --prefix "$HOME/.local/share/corplay" --package-sha256 9dbeac6aa3dd6e1febfaf17202ceaa9a1d9a7f89ae0fb75c04ed679c7efd6182
CORPLAY_RUNTIME="$HOME/.local/share/corplay/corplay-2.0.0"
node "$CORPLAY_RUNTIME/bin/corplay.mjs" --version
```
Linux如无shasum可用sha256sum -c -。解压器在写任何文件前再核对外层包SHA，拒绝已有目标/危险路径/符号链接/截断包。安装器逐文件核验内层SHA256SUMS；--package-sha256记录用户已经独立核对的外层值，不冒充从解压目录重新算出外层包。
CLI直接路径无需改PATH；用户可自行将~/.local/share/corplay/bin加入PATH后使用corplay命令，本任务不自动修改~/.zshrc。

## Windows PowerShell
使用随Artifact校验的Node解压器，避开Windows原生tar的中文文件名/locale问题。
```powershell
node --version
$CorplayStage = Join-Path $env:TEMP ("corplay-candidate-" + [guid]::NewGuid().ToString("N"))
gh run download 43206074458 --repo corwong1103-alt/bazi-offline --name corplay-2.0.0-installable-candidate --dir $CorplayStage
$Archive = Join-Path $CorplayStage "corplay-2.0.0.tar.gz"
$Extractor = Join-Path $CorplayStage "extract-package.mjs"
if ((Get-FileHash $Archive -Algorithm SHA256).Hash.ToLower() -ne "9dbeac6aa3dd6e1febfaf17202ceaa9a1d9a7f89ae0fb75c04ed679c7efd6182") { throw "archive hash mismatch" }
if ((Get-FileHash $Extractor -Algorithm SHA256).Hash.ToLower() -ne "8462f68c0dad65306882485fafe2440c1633f4c7b56554b54cb581fcaafafe0c") { throw "extractor hash mismatch" }
node $Extractor $Archive --sha256 9dbeac6aa3dd6e1febfaf17202ceaa9a1d9a7f89ae0fb75c04ed679c7efd6182 --out (Join-Path $CorplayStage "unpacked")
node (Join-Path $CorplayStage "unpacked/corplay-2.0.0/install.mjs") --prefix "$env:LOCALAPPDATA/corplay" --package-sha256 9dbeac6aa3dd6e1febfaf17202ceaa9a1d9a7f89ae0fb75c04ed679c7efd6182
$CorplayRuntime = "$env:LOCALAPPDATA/corplay/corplay-2.0.0"
node "$CorplayRuntime/bin/corplay.mjs" --version
```

## Codex CLI（用户自行注册新条目）
```sh
codex --version
codex mcp add corplay -- node "$HOME/.local/share/corplay/corplay-2.0.0/gateway/mcp-stdio.mjs"
codex mcp list
```
只增加corplay条目，默认保存~/.codex/config.toml。旧wenzhen条目不删除/改写。用户重开客户端，在会话/mcp检查实际corplay服务器和四工具。

## Claude Code（用户自行注册新条目）
```sh
claude --version
claude mcp add --transport stdio --scope user corplay -- node "$HOME/.local/share/corplay/corplay-2.0.0/gateway/mcp-stdio.mjs"
claude mcp get corplay
```
user scope配置在~/.claude.json，不是settings.json。用户本人启动/重开Claude Code，在/mcp检查连接。两种Agent可共享同一个Runtime，但各自必须启动独立stdio进程。Windows使用相同CLI语法，node参数改为"$CorplayRuntime/gateway/mcp-stdio.mjs"。不要为了迁移自动删除旧Wenzhen配置；如需停用旧服务，仅用户操作。

## 工具发现与实际调用
serverInfo.name必须为corplay；只发现：
corplay_paipan、corplay_analyze、corplay_evidence、corplay_report。

每位Agent分别通过MCP调用前三种计算/报告工具时使用此公开合成输入，禁止手算/改写结果或只运行shell冒充MCP：
```json
{"api_version":"wenzhen.paipan.v1","calendar":"solar","birth_datetime":"2020-01-15T00:00:00","time_precision":"second","sex":"male","timezone_offset_minutes":480,"longitude":120,"true_solar_time":"off","late_zi":"off","jieqi_source":"lunar-js","ref_year":2026}
```
预期四柱：己亥 丁丑 丁巳 庚子。
- Engine Fingerprint：5d6398cac6a6b578bc7d4eec3159a1f6c7d553d430072048ad3b01fa3b5f6283
- Facts Digest：39791d12d23c738ee95fb09242c17e15017061195e0a6ea4ba9b2d63f47a747c
Digest算法为UTF-8 JSON.stringify(structuredContent.facts)的SHA256；analyze/report取chart.facts。保留原始返回，不重排字段/对markdown求hash。
corplay_evidence输入 {"rule_ids":["BZ-RULE-000013"]}，返回一条approved十神定义的来源记录。corplay_report标题为corplay；事实与legacy相同。

CLI四命令示例：
```sh
node "$HOME/.local/share/corplay/corplay-2.0.0/bin/corplay.mjs" paipan --in case.json
node "$HOME/.local/share/corplay/corplay-2.0.0/bin/corplay.mjs" analyze --in case.json
node "$HOME/.local/share/corplay/corplay-2.0.0/bin/corplay.mjs" report --in case.json
node "$HOME/.local/share/corplay/corplay-2.0.0/bin/corplay.mjs" evidence --in evidence-request.json
```
case.json是上方公开合成JSON；evidence-request.json是上方rule_ids JSON。CLI-only不能计入真实双Agent门禁。MCP stdout只含协议JSON；stderr只有不含出生输入的启动诊断。

## Skill真实安装/发现（可选、用户操作）
包根SKILL.md与skill/corplay/SKILL.md的name: corplay。放在Runtime里不自动被所有Agent发现。
Codex用户目录~/.agents/skills/corplay/SKILL.md；Claude Code目录~/.claude/skills/corplay/SKILL.md。
```sh
for CORPLAY_SKILL_DIR in "$HOME/.agents/skills/corplay" "$HOME/.claude/skills/corplay"; do
  if [ -e "$CORPLAY_SKILL_DIR" ] || [ -L "$CORPLAY_SKILL_DIR" ]; then
    printf '保留已有目录，请用户自行检查：%s\n' "$CORPLAY_SKILL_DIR"
  else
    mkdir -p "$CORPLAY_SKILL_DIR"
    cp "$HOME/.local/share/corplay/corplay-2.0.0/SKILL.md" "$CORPLAY_SKILL_DIR/SKILL.md"
  fi
done
```
保留旧wenzhen Skill。用户重开客户端后请求使用corplay Skill；Claude Code可用/corplay。Skill发现与MCP连接分别验证。

## 升级、回滚、卸载
新版本先核对其真实归档/解压器SHA，再运行其install.mjs --prefix "$HOME/.local/share/corplay"；旧corplay版本保留。之后用户自行更新两客户端MCP路径与Skill，重新核对facts。MCP绝对路径不会自动追随CLI启动器。相同2.0.0重新安装需--force，会保留备份。回滚时将MCP指向留存的旧corplay Runtime并验证版本；必要时用已核验旧corplay包的安装器--force恢复CLI。不把Wenzhen安装当corplay升级目录。
先由用户停止corplay客户端连接，再仅删除corplay配置并卸载：
```sh
codex mcp remove corplay
claude mcp remove --scope user corplay
node "$HOME/.local/share/corplay/corplay-2.0.0/uninstall.mjs" --prefix "$HOME/.local/share/corplay" --dry-run
node "$HOME/.local/share/corplay/corplay-2.0.0/uninstall.mjs" --prefix "$HOME/.local/share/corplay"
```
卸载遇新增用户文件退出码2并保留；其他版本/备份不自动删除。不要删除整个Agent配置文件或旧wenzhen Skill。只可在确认归属后手动移除本次新建的corplay Skill副本和CORPLAY_STAGE临时下载目录。

## 新的真实用户回执（仍NOT_RUN）
本次记录写gateway/corplay-client-attestations.json，不能把旧Wenzhen记录重命名冒充通过。每份需要：agent与实际agent_version、client_type=mcp-stdio、os/runtime、status=ACTUAL_PASS、started_by_user=true、独立stdio_session_id、install_path/mcp_command、四个corplay工具发现、tool_call_completed、case_id=synthetic-2020-male-001、commit_sha=59ca47d2761110a131fcd35c471a89171cd4367b、package_version=2.0.0、installed_package_sha256=9dbeac6aa3dd6e1febfaf17202ceaa9a1d9a7f89ae0fb75c04ed679c7efd6182、真实engine_fingerprint/fact_digest、GitHub evidence_url/user_ack_url。
默认记录维持NOT_RUN。仅用户实际执行后填写ACTUAL_PASS；真实身份/会话/用户证据仍须ChatGPT独立审查。注册成功、SDK、自动化协议脚本或只复制此处预期值都不是实际Agent证据。只上传公开合成例与脱敏元数据，不上传真实生辰、令牌、Cookie、完整配置或凭据。

## 冻结重建与官方依据
Artifact到期后由用户在已有Actions额度内运行：
```sh
gh workflow run wz-candidate.yml --repo corwong1103-alt/bazi-offline --ref codex/corplay-candidate-2.0.0-59ca47d2
```
固定Node22.23.5与冻结源，预期同SHA；不能拿新开发HEAD替代。正式Release/Tag、合并、转公开或付费仍未授权。
官方命令与发现规则（沿用本会话已核对文档）：
https://learn.chatgpt.com/docs/extend/mcp?surface=cli
https://learn.chatgpt.com/docs/build-skills
https://code.claude.com/docs/en/mcp
https://code.claude.com/docs/en/skills

当前INSTALLABLE_CANDIDATE_READY不等于FINAL_ACCEPTED。真实双Agent及归一化起运完整秒独立oracle仍BLOCKED。
