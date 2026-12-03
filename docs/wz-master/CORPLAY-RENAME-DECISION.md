# corplay｜WZ-MASTER-001 产品与工具统一改名决议

**用户明确指令（2026-11-12）：将原 Wenzhen 可安装 Agent 工具更名为 `corplay`。**

- 新品牌唯一标准写法：**`corplay`**（全小写）。
- 此文件是当前权威命名决议，覆盖以前所有要求把 Wenzhen 作为新产品对外名称的表述。
- **不改变产品架构**：GitHub 分发、MCP stdio 主要接口、CLI 兼容接口、Skill 使用说明；无付费云服务、无需公网服务器，保留现有完整算法、测试、证据及隐私安全约束。
- 继续使用现有仓库 `corwong1103-alt/bazi-offline`、`corwong1103-alt/wenzhen` 与原 PR #7、协调 PR #9；**本次不是授权重命名 GitHub 仓库、转公开、合并 PR 或发布正式 Release**。
- **旧 1.3.6 已冻结候选**：`wenzhen-1.3.6.tar.gz`（源码 `275efcd7ad09e2339c1f65c436e79344f04d433f`、SHA256 `26b7ff71aa747ce7afee532c808fdc609dfbe815df8cafb0e31649eb25cb9282`）与其所有归档、CI、SHA、引擎事实和历史审计保持**不可修改、不可冒名为 corplay**。新产品必须从新的源提交重新构建、冻结身份、测试与发布**新候选**。

## 对外统一命名目标

| 表面 | 新名称 / 处理 |
|---|---|
| 产品、显示标题、README | `corplay` |
| MCP Server `serverInfo.name` | `corplay` |
| CLI 命令及启动器 | `corplay` |
| Agent 的 MCP 注册条目 | `corplay` |
| Skill frontmatter 的 `name`、可发现目录 | `corplay`，例如 `~/.agents/skills/corplay/`、`~/.claude/skills/corplay/` |
| 新归档文件、归档根目录 | `corplay-<product-version>.tar.gz` / `corplay-<product-version>/` |
| 默认本地安装前缀 | `~/.local/share/corplay`（Windows 为 `%LOCALAPPDATA%\\corplay`） |
| CLI `--version` | name=corplay，区分 product/engine/CLI/MCP adapter 版本 |
| 用户可见 MCP 工具 | 目标 4 个 `corplay_paipan`、`corplay_analyze`、`corplay_evidence`、`corplay_report`，与既有功能一一对应 |
| 用户文档/合成命例/验收说明 | 新品牌，准确的可复制配置/安装/卸载命令 |
| 机密数据/算法核心/知识锁 | 不因品牌改名改动算法、历法、规则事实；保持原有独立秒级 oracle BLOCKED |

## 兼容与版本约束

1. 对外发现的主工具集应是清楚的四个 `corplay_*`，不默认重复暴露八个工具混淆用户。旧 `wenzhen_*` 工具 ID 与 `wenzhen.paipan.v1` 等历史 JSON schema/version 可在内部或显式兼容层继续接受，但**必须由自动化测试证明兼容，且不得误改事实字段/摘要**；若某个 legacy schema 仍在输出，需在文档标记为内部兼容合同，不等于对外产品仍叫 Wenzhen。
2. 存在旧安装时**不自动覆盖或删除**旧 `wenzhen` 启动器、目录、Skill 与 Agent 配置。新 `corplay` 独立安装、独立卸载；可提供用户主动执行的 opt-in 迁移命令、回滚方案和双安装共存测试。不得自动修改全局 Codex/Claude 配置。
3. `corplay` 产品版本与既有 Wenzhen 引擎版本独立明确记录；如果用户可见 MCP tool IDs、安装包/命令名改动构成产品 API 不兼容，必须合理版本化及说明。引擎代码无逻辑变更时保留核心版本/计算事实身份，任何指纹变化必须解释计算输入和包内容差别，不能掩盖。
4. 修改安装器/卸载器/构建器/Canonical archive/SOURCE/Package manifest、冻结候选锚定/CI 工作流及测试，所有旧 `wenzhen-` 固定路径都须检查；但历史 evidence、旧候选 SHA 和已经生成的 CI 记录不可修改成新名。
5. 不把代码内的命理技术名 `wenzhen` 一律全局替换：明确区分**对外产品接口名称**和已经冻结的**内部数据格式/版权/历史追溯字段**。逐处审计，避免破坏计算兼容与旧报告。
6. **质量门禁**：在 GitHub Actions 干净 runner 实测 Linux x64 / macOS arm64 / Windows x64 安装、MCP 四个新工具、CLI、Skill 指引、升级卸载/保护用户文件、旧包共存、legacy 兼容、可复现归档、源 SHA 与 facts digest 一致；完整测试 PASS 之后交付新 `corplay` 私有候选 Artifact。正式 Release、对外公开、合并或 GitHub 仓库更名仍需用户另行批准。
7. 两个真实 Agent 必须由用户本人启动，分别注册 `corplay` 并完成实际调用。旧 Wenzhen 的模拟/旧客户端记录不能直接改名冒充通过。原秒级独立 oracle 仍 BLOCKED。
8. 详细 GitHub 报告、A–H/FINAL-AUDIT/HANDOFF/Issue #6 和协调 PR #9 必须同步当前命名；历史报告保留原名。每轮结束自动上传完整问题/变更/正反测试/CI/哈希/本机磁盘审计、核验远端 SHA；不让用户再提醒；不改用户 Mac 全局配置、不清理不归属文件。
9. **当前状态**：`CORPLAY_RENAME_APPROVED` 是用户给出的命名授权；它**不表示新产品已打包或通过验收**。Codex 接收指令后才进行代码与实测，执行身份由用户启动/调度。旧 1.3.6 仍是历史 Wenzhen 候选，不要让用户误装成 corplay。

## 一次性完成标准

**下一份候选交付必须是以 `corplay` 命名的真实可下载安装包、可复制 Codex/第二 Agent 安装及工具调用、已验证的 CLI/MCP/Skill 配置、跨平台安全测试与完整 GitHub 审计报告。** 不要只修改标题，亦不要只输出新的计划。
