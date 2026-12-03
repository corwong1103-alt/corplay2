# CORPLAY｜2026-12-01 Codex 当前状态

PAUSED_QUOTA / PARTIAL。Codex 于 12:07 +08 达到 15% 停工线，工程和旧安装按隔离前缀保护。30 组中 18 组已通过真实注册端调用基线，实测问题和修复见[基线验收记录](docs/wz-master/evidence/local-multisystem/codex-20261201/REGISTERED-CODEX-FIRST.md)。当前修订候选 `3ffb4b2` 已在当前 Mac 干净安装，等待注册端复验。仍需完成当轮真实业务与独立金标、多个术数的知识条件及整体验收。Windows/Linux N/A。

[当前总报告](docs/wz-master/CORPLAY-LOCAL-MULTISYSTEM-FINAL-REPORT.md) · [Mac 证据](docs/wz-master/evidence/local-multisystem/codex-20261201/MAC.md) · [交接](.handoff/LATEST.md)

---

# WZ-MASTER-001 本地多术数工程状态

当前 **PAUSED_QUOTA / PARTIAL**。2026-11-30 16:46 +08 实测 15% 后保全，下一次执行由用户决定。已复验源码 `3dc02e9234026b01886709c5acda689ab3131862`，完整本机测试退出 0；九路问题及 CLI / MCP stdio、隔离禁网安装、本地网页问题差分及逐项知识机器审计见证据。完整知识底本、未覆盖主题、真实注册客户端、专业质量、跨平台及独立起运秒级等原验收仍待执行，整体审核尚未提交。

[产品清单](CORPLAY-MANIFEST.json) · [当前实测证据](docs/wz-master/evidence/local-multisystem/codex-20261130-topic/README.md) · [最新交接](.handoff/LATEST.md)

---

# corplay 工作流专项复审｜2026-11-13（UTC+08）

**当前结论：REWORK_REQUIRED｜排盘到知识检索、Agent分析与人话成品的主流程未贯通。**

审查者：ChatGPT；主任务仍WZ-MASTER-001 / Issue #6 / PR #7。审查基线 `82a03f1683b17f962022d35d307c6236a88b16b2`。本次仅新增审查报告、诊断脚本/结果及状态记录，未修改运行代码、未重建或替换候选、未启动其他Agent。

- 默认分析实际未调用旧候选检索；研究模式可检索692条、精选80条，但16节正文与严格模式完全相同。
- evidence只接受规则/语料ID，返回元数据；没有按问题/主题查知识及取回完整规则正文的通路。
- 直接检索在没有旺衰结果时仍可返回本命候选，不能把全部规则机器化作为接通工作流的前提。
- 先修复“排盘facts → 按主题/流派检索 → 原文及条件取回 → 当前Agent分析 → 可溯源人话报告”，再扩展覆盖。保留来源等级与旧计算合同，不把候选一键升级为正式断语。
- [完整审查](docs/wz-master/CORPLAY-WORKFLOW-GAP-AUDIT-2026-11-13.md)；[实际诊断结果](docs/wz-master/evidence/workflow-audit-2026-11-13/result.json)。云端源码级诊断通过98份源文件blob核对；不是实际客户端或专业质量验收。
- 工程执行尚未由本次审查启动；primary_agent=NONE，next_owner=用户 / ChatGPT统筹。既有外部验收缺口保持，但不作为知识检索断层的根因。

---

以下保留原交付记录，不能代替本次工作流复审结论：

# corplay V8｜WZ-MASTER-001 当前审查状态

2026-11-13（UTC+08）｜Codex由用户实际启动。**REVIEW_REQUIRED / PARTIAL / FINAL_ACCEPTANCE_BLOCKED**。

- 当前产品3.0.0；排盘核心1.3.6。核心 fingerprint 2026-12-01 由 5d6398cac6a6b578bc7d4eec3159a1f6c7d553d430072048ad3b01fa3b5f6283 重固定为 f332c3b88cbdf9517932889b260069d65b09859224de71dbf18791d1de03e0c6（pillars.js 新增 D1 局限披露行，算法未变）；冻结源码 5c51f65717259b68957454ebe913c72879058348 为历史 V8 基线。
- 默认v2短摘要；用户章节/条件/来源/大运流年/研究/审计分页；普通全文CLI --full --markdown。969候选research_only；沈氏两个原文明列格名窄范围实现，其他综合判断不冒充已核。
- 新内容9例、17类负例、两份旧人话反例、831次分页、16KiB模拟PASS_SCOPED；真实新客户端与专业人审NOT_RUN。
- 旧12/12与7/7均保留并PASS；严格发布仍因真实双客户端、起运秒独立oracle、新专业人审和实际新客户端完整页复验4项BLOCKED而FAIL。
- [总报告](https://github.com/corwong1103-alt/bazi-offline/blob/codex/wz-master-001/docs/wz-master/CORPLAY-V8-FINAL-REPORT.md)；[完整before/after](https://github.com/corwong1103-alt/bazi-offline/blob/codex/wz-master-001/docs/wz-master/evidence/v8/README.md)；[候选元数据](https://github.com/corwong1103-alt/bazi-offline/blob/codex/wz-master-001/docs/wz-master/CORPLAY-V8-CANDIDATE.json)；[安装/调用](https://github.com/corwong1103-alt/bazi-offline/blob/codex/wz-master-001/INSTALL_FOR_AGENT.md)。
- 包SHA256 fa4b13803a9afc8b7a405c775345a55212707376f5fc210b352bcad156a144db；Linux/Windows/macOS真实通过且三份归档相同。旧2.0.0候选/历史证据/ZCode配置保留，不自动安装或切换。
- 仅GitHub持久交付，Mac没有工程文件写入；后续由ChatGPT整体审查，任何Agent启动/切换由用户本人决定。

---

以下为历史记录，不代表V8当前验收：

# corplay｜WZ-MASTER-001 当前状态

- **corplay 2.0.0 / REVIEW_REQUIRED / INSTALLABLE_CANDIDATE_READY**；引擎仍1.3.6，MCP/CLI适配器2.0.0，最终验收BLOCKED。
- **ZCode 已在用户 Mac 真实安装并真实调用 MCP**：`~/.local/share/corplay/corplay-2.0.0`，92文件/2,970,193bytes；ZCode会话`sess_d0eeb27b-e255-493f-b4ec-751fb5ebd2f5`实际调用`mcp__corplay__corplay_paipan/analyze/report/evidence`；四柱`己亥 丁丑 丁巳 庚子`、fingerprint`5d6398ca…`、facts digest`39791d12…`均从实际返回复算一致。
- [当前新候选](https://github.com/corwong1103-alt/bazi-offline/actions/runs/43220567374/artifacts/13944633297)：SHA256 `49d8e08238b553919e111859f2048c3c8c4ccf8d8f0d2a70166e9226b19304ec`，748,344bytes；Runtime92文件/2,970,193bytes；三OS CI PASS；到期2027-02-10T12:43:48Z。
- 当前源`218996158ecd137409c9b01539b41ae14c7c9950`，Tree`fc99f03341897f55ee8a7ce2c3f88e4ead9476e6`；上一冻结候选`9dbeac6a…`/run43206074458与旧Wenzhen`275efcd7…`/SHA`26b7ff71…`均保留不变。元数据[CORPLAY-CANDIDATE.json](https://github.com/corwong1103-alt/bazi-offline/blob/codex/wz-master-001/docs/wz-master/CORPLAY-CANDIDATE.json)。
- P1已修：包内README旧命令、新增`INSTALL_FOR_AGENT.md`、标准`skills/corplay/SKILL.md`、根README“让Agent安装”首屏。未做：installer `status/--dry-run`、单命令自动安装器。
- ZCode配置仅新增`mcp.servers.corplay`（8行），备份`~/.zcode/cli/config.json.bak.corplay-20261112-203440`；未改其他server/provider/permission/hooks，未启动其他Agent。
- MCP/CLI四工具规范JSON完全一致；ZCode对analyze/report有50,000 model-bytes截断（客户端行为），保留前缀与CLI逐字节相同。CLI无网络依赖、stdout纯JSON。
- BLOCKED：`two-real-agent-local-install`（ZCode为一种真实客户端证据，第二种不同Agent未启动）、`normalized-start-second-independent-oracle`；未发布Release/未合并/未公开。
- 完整报告：[ZCODE-V7-REPORT-2026-11-12.md](https://github.com/corwong1103-alt/bazi-offline/blob/codex/wz-master-001/docs/wz-master/ZCODE-V7-REPORT-2026-11-12.md)。临时文件清理与卸载见报告第14/16节。
