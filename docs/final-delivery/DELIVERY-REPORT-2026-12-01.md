# corplay 最终交付记录（2026-12-01 DSH 接手）

分支：`feat/corplay-final-delivery`（不合并 main、不发 Release、不改用户全局配置）
入口提交：`e8c3592` → 记录提交：`1f7a0a9`

## 1. 一句话结论

工程侧门禁全部通过（CI 7/7、验收 12/12、本机全量 exit 0），古籍底库与按盘按题检索已接通；
**业务完整交付仍差判断层（旺衰/格局/取用/岁运）与外部人审**，不冒充已交付。

## 2. 本次交付内容

### 2.1 古籍底库

| 书 | 段数 | 来源 |
|---|---:|---|
| 穷通宝鉴（120 组合） | 120 section | 清·余春台公版，`garychowcmu/daizhigev20` @`c61030e1` |
| 渊海子平 | 2,467 | 同上 |
| 滴天髓阐微 | 1,111 | 同上（卷首现代简介/TOC 已剔除） |
| 三命通会 | 6,657 | 同上 |
| 五行大义 | 229 | 同上 |
| 梅花易数 | 983 | 同上 |
| 增删卜易 | 3,664 | 同上 |
| 六壬大全 | 6,504 | 同上 |
| 奇门宝鉴御定 | 475 | 同上 |

合计 **24,495 段**；每段带 `id`、源行定位、最近标题；每本书登记 `source_sha256` 并 fail-closed 校验；
命例表格残片（时日月年/纯干支行/TAB 合并）导入时剔除。

### 2.2 按盘按题接通

- `gateway/classic-search.mjs`：问题 2-gram + 命理术语词典 + 盘面词（日干/月支/格局/用神）+ 主题词；
  领域词加权、短标题过滤、`relevance=lexical_only` 标注、逐条 `locator/prov`。
- `corplay_knowledge({question, pillars})` → `classics.hits`（MCP/直调同一实现）。
- `corplay_analyze` 的 `evidence_pack` → `classic-passages` 分页（带 question 时）。
- 调候记录（`tiaohou-lookup`）→ `classic_evidence`（章节/定位/粒度/原文摘录）。
- `decision-brief`：旺衰/格局/调候/喜忌/岁运五域证据单，`verdict=NOT_RUN`，如实列 unknown 与缺口。
- 判断层结构件（2026-12-01 晚补）：
  - 旺衰四域：`wang-deling / wang-dedi / wang-deshi / wang-zhihua`（结构事实，聚合恒 unknown）；
  - 格局：新增伤官格 `shang-guan-pattern` 与印格 `yinshou-pattern`（formation/rescue 恒 unknown）；
  - 30 题基准 runner：`tools/run-benchmark30.mjs`（30/30 PASS，channel=cli_stdio、注册端 NOT_RUN）；
  - 检索召回评测：`tools/eval-classic-recall.mjs`（40 条单标注集；排序调优后 @10 R_topic 95.0%）。
    四批独立 holdout（先后冻结、各跑一次）分别为 **80.0% / 93.3% / 86.7% / 73.3%**，
    均值约 83%；方差大，**未达 ≥95% 门禁**，对外不声称 95%。古籍 9 部（新增《紫微斗数全书》）。

### 2.3 审查与修复

三 agent 并行只读审查（覆盖/来源/代码风险），修复 13 项：
底本未校验、表格残片、现代简介混入、locator 越界、短标题当证据、问题词回显、
空值透传、降级缺失、id 漂移、identity 覆盖等。详见
[REVIEW.md](./REVIEW.md)、[AUDIT-BLOCKERS.md](./AUDIT-BLOCKERS.md)、[CLASSICS-INGEST.md](./CLASSICS-INGEST.md)。

### 2.4 门禁结果（干净树）

```
bash tools/ci.sh        → PASS（7/7）
node tools/accept.js    → 12/12 PASS → 可交付
bash tools/test-local.sh → exit 0（紫微 20/20、public multisystem）
```

专项：`classics-coverage` / `classic-search` / `knowledge-classics` / `evidence-classics` /
`decision-brief` / `tiaohou-classic` / `guji`（1473 断言）全过。
核心指纹按数据/代码身份重固定：`f332c3b8… → f67615a0… → 2a849812… → 5ed213f4…`。

## 3. 仍未完成（真实阻塞）

| 项 | 状态 | 原因 / 影响 |
|---|---|---|
| 判断层：旺衰裁决、格局成破救应、取用喜忌、岁运制化 | PARTIAL | 需可执行规则 + 专业审核；现只有局部条件与证据单，不产假断语 |
| 30 题真实注册 NL 业务验收 | NOT_RUN | 需用户启动已注册客户端 |
| 第二真实客户端 | NOT_RUN | 需用户启动 |
| 专业命理人工审核 | NOT_RUN | 需有资质审阅者 |
| 起运秒级独立 oracle | FAIL | 8 样本最大差 250.920s；口径未定 |
| 独立检索召回 ≥95% | NOT_RUN | 分母未冻结 |
| 其余古籍（子平真诠干净本、紫微斗数全书、六爻用神子层） | 待接 | 公版来源核验 / 旧引文层 |

## 4. 取舍说明

- 明确**不使用 Z-Library 等盗版书站**：公版古籍（清/明/宋/隋）可用维基文库、ctext、archive.org、
  国家图书馆公开影像等合法来源；权利不明版本只登记线索，不下载、不入库、不上传。
- 不把「能查到原文」说成「已会判断」：判断层未过专业审核前保持 `NOT_RUN`。

## 5. 复现

```bash
export PATH="$HOME/.local/toolchains/node-v22.23.5-darwin-arm64/bin:$PATH"  # Node 22.23.5
cd /Users/bigcor/Documents/corplay
node tools/import-qiongtong.mjs     # 120 组合原文（幂等）
node tools/import-classics.mjs      # 8 部古籍段落库（SHA-256 校验）
bash tools/ci.sh
node tools/accept.js
bash tools/test-local.sh
```

## 6. 判断层（2026-12-02 补）

已落地（**仅朱鹊桥流派内**，全部带出处，不跨流派）：

| 能力 | 记录 / 规则 | 说明 |
|---|---|---|
| 旺弱判定 | `zhuqiao-strength` / ZQ-STRENGTH-01..04 | 得令/得地/得势逐项 + 令地得其二者身旺、失其二者身弱（书 P.25） |
| 扶抑方向 | ZQ-CJ-YONG-01 | 身旺用剋洩、身弱用生扶（pdf:21），给出喜用十神 |
| 大运结构信号 | `zhuqiao-timeline` | 盖头/截脚（ZQ-JJ-YUN-05）、六冲/三刑/六害（ZQ-JJ-YUN-09）、六合/三合 |
| 流年结构信号 | `zhuqiao-timeline.years` | 立春口径逐年，同一套信号 |
| 合化条件 a | ZQ-CJ-HECHONG-09 | 六合化神是否透干；条件 b 未编码 |

补充（2026-12-02 晚）：`qiyun-caliber`（起运折算口径与整数边界披露，ZQ-CJ-PAN-06/07/08）、
`suiyun-binglin`（岁运并临：两种原文读法并列，needs_adjudication）、
以及紫微条件索引 37 条（`data/quotes/ziwei-conditions.json`，知识资产，未接排序）。

明确未做：合化条件 b、岁运并临裁决、格局成破救应、用神取用、其他流派旺弱、专业审核（NOT_RUN）。
结构信号不是吉凶断语。

