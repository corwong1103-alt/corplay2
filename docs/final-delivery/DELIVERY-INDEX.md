# corplay 交付索引（2026-12-02）

分支 `feat/corplay-final-delivery`（不合并 main、不发 Release）。
环境：Node v22.23.5（`~/.local/toolchains/node-v22.23.5-darwin-arm64/bin/node`）。

> 一页版中文说明：[交付说明-中文.md](./交付说明-中文.md)

## 1. 交付物地图（按原任务 7 项）

| 原任务项 | 交付物 | 状态 |
|---|---|---|
| 1 阻塞清单与规范 | `AUDIT-BLOCKERS.md`、`REVIEW.md`、`docs/adr/0006-0009`、`CHANGELOG` 未发布条目 | 完成 |
| 2 古籍接入与按盘按题 | 9 部 / 24,495 段；120 组合穷通；主题索引 29/118；BM25+路由+配额回填 | 完成（召回 73–93%） |
| 3 九术数业务链 | `run-public-multisystem` 实测 9 体系；`evidence_pack` + `classic-passages` + `decision-brief` | 完成（CLI 级） |
| 4 本地门禁 | ci 7/7、accept 12/12、test-local exit 0、install/doctor/MCP/卸载、Web API、证据包 CLI | 完成 |
| 5 代码/工程/项目链审查 | `REVIEW.md`、agent 审查 4 份（代码/召回/规则/紫微） | 完成 |
| 6 每小时上传 | 定时任务 + Issue #6 检查点 D1–D14 | 进行中 |
| 7 外部项 | 真实注册客户端、第二客户端、专业人审 | **NOT_RUN** |

## 2. 关键数字

- 古籍：9 部 / 24,495 段（穷通宝鉴 120 组合 + 8 部公版 + 紫微斗数全书）
- 主题索引：29 主题 / 118 段（逐字校验）
- 格局条件：95 条（M/ZG/QS/CX/YX/SC）
- 紫微条件：37 条（候选，未接排序）
- 召回：holdout1–4 = 80.0 / 93.3 / 86.7 / 73.3%，均值约 83%，**未达 95%**
- 判断层：朱鹊桥旺弱/扶抑/大运/流年/合化条件 a/岁运并临双读/起运口径；格局条件候选；均不产出成破/取用裁决
- 核心身份：`core_fingerprint=5ed213f4…`、`knowledge_commit=7f38012…`

## 3. 证据索引

| 证据 | 文件 |
|---|---|
| 隔离安装/doctor/MCP/卸载 | `evidence/install-doctor-2026-12-02.md` |
| Web API（tool/export/verify） | `evidence/web-api-2026-12-02.md` |
| 证据包 CLI 校验与篡改拒绝 | `evidence/evidence-pack-cli-2026-12-02.md` |
| 九术数公开工作流 | `evidence/nine-systems-2026-12-02.md` |
| 全量回归 | `evidence/test-local-2026-12-02-decision.md`、`test-local-2026-12-02.md` |
| 召回四批 | `evidence/classic-recall-holdout{,2,3,4}-*.json` |
| agent 审查/索引 | `agents/code-review-2026-12-02.md`、`recall-diagnosis.md`、`rules-gap-2026-12-02.md`、`ziwei-conditions-draft.json`、`topics-*.json` |

## 4. 复现

```bash
export PATH="$HOME/.local/toolchains/node-v22.23.5-darwin-arm64/bin:$PATH"
cd /Users/bigcor/Documents/corplay
node tools/import-qiongtong.mjs
node tools/import-classics.mjs
bash tools/ci.sh
node tools/accept.js
bash tools/test-local.sh
node tools/run-benchmark30.mjs
node tools/eval-classic-recall.mjs --gold data/eval/classic-recall-holdout4.v1.json
```

## 5. 明确未交付 / 阻塞

- 真实注册客户端 30 题 NL 验收、第二客户端、专业命理人审：**NOT_RUN**（需用户启动/安排）
- 格局成破/救应、用神最终取用、其他流派旺衰：未编码（需专业规则与裁决）
- 合化条件 b（化神与月提主气不相违逆）：无判法，保持 unknown
- 岁运并临：两种原文读法并列，`needs_adjudication`
- 流月/流日：全语料无出处
- 起运秒级等价：FAIL（独立 oracle 未收敛）
- 召回 ≥95%：未达（73–93%，词法上限）
- 《子平真诠》干净原文：含现代评注版本，权利待核，未入库
