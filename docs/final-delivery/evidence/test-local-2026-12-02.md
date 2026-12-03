# 本机全量回归（2026-12-02）

命令：`bash tools/test-local.sh`（Node v22.23.5，干净树）

结果：**exit 0**，无失败。

覆盖：
- 七组门禁 `tools/ci.sh` → PASS（7/7）
- `tools/accept.js`（验收）→ 12/12 PASS
- 各 gateway/src 模块自测（含古籍覆盖/检索/知识/证据/决策单/旺衰/格局）
- `systems/ziwei` npm test → 20 pass / 0 fail
- 公开多术数 CLI/MCP 工作流（`tools/run-public-multisystem.mjs`）→ PASS
- 「Completed local checks.」正常收尾

原始日志：`/tmp/test-local4.log`（本机临时，不入库）。
