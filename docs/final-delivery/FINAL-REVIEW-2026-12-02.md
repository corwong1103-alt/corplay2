# corplay 总体复核（REVIEW_REQUIRED）
2026-12-02 · 分支 `feat/corplay-final-delivery` · 执行者 DSH（用户指派接手）

> 结论：**工程与知识底盘达到可复核状态，业务整体不予 ACCEPTED**。
> 未合并 main、未发 Release、未改用户配置。以下逐项给出证据、失败与外部阻塞。

## 一、范围与方法

同一主任务 WZ-MASTER-001，未拆单、未扩术数。方法：
1. 先把「自然语言 → 工具计算 → 古籍取证 → 条件/反证 → Agent 解读 → 可追溯核验」接通；
2. 再补判断层（只做有出处、可审计的部分）；
3. 用多 agent 做知识索引、召回诊断、代码审查、规则核查；
4. 全部可执行项完成后提交本复核。

## 二、已完成

### 1. 古籍知识库（9 部 / 24,495 段）
- 穷通宝鉴 120/120 组合；紫微斗数全书；渊海子平/滴天髓/三命通会/五行大义/梅花易数/增删卜易/六壬大全/奇门宝鉴。
- 逐书 SHA-256 fail-closed；来源 URL/版本/权利说明；现代评注（子平真诠评注）未入库。
- 主题索引 29 主题 / 118 段；格局条件 95 条；紫微条件 37 条；均逐字校验。

### 2. 按盘按题检索
- BM25（b=0.3）+ 体系路由 + 主题词 + 盘面定向 + 单书配额二轮回填。
- `corplay_knowledge` 支持 question/pillars/topic；`analyze.evidence_pack` 有 classic-passages 与 decision-brief。
- Web 页面新增「主题浏览」。

### 3. 判断层（仅朱鹊桥流派内，全部带出处）
- `zhuqiao-strength`：旺弱（ZQ-STRENGTH-01..04）+ 扶抑方向（ZQ-CJ-YONG-01）。
- `zhuqiao-timeline`：大运 12 步 + 流年 10 年（立春口径），盖头/截脚、冲/刑/害、六合/三合、合化条件 a。
- `qiyun-caliber`：起运折算与整数边界披露（ZQ-CJ-PAN-06/07/08）。
- `suiyun-binglin`：岁运并临两读并列（needs_adjudication）。
- `geju-conditions`：95 条原文条件候选，成破恒 unknown。
- `decision-brief.claim_checklist`：allowed/forbidden/required。

### 4. 九术数链路
- 公开工作流实测 exit 0：八字/紫微/合参/易经/六爻/梅花/奇门/大六壬/小六壬，均带古典引文与 interpretation_brief。

### 5. 工程与规范
- ci 7/7、accept 12/12、test-local exit 0、benchmark 30/30。
- 隔离安装/doctor/MCP/卸载、Web API、证据包导出与校验（篡改拒绝）、安装包内分页 10 页。
- ADR 0001–0010；CHANGELOG；交付索引；一页版中文说明。

## 三、失败与未完成（不得称为 PASS）

| 项 | 状态 | 证据/原因 |
|---|---|---|
| 古籍召回 ≥95% | **FAIL** | 四批独立 holdout 80.0/93.3/86.7/73.3，均值约 83%；词法上限 |
| 起运秒级等价 | **FAIL** | 独立 oracle 未收敛；仅披露口径（D1） |
| 格局成破/救应裁决 | NOT_RUN | 需专业规则与人工签字 |
| 用神最终取用 | NOT_RUN | 同上 |
| 其他流派旺弱 | NOT_RUN | 未编码 |
| 合化条件 b | UNKNOWN | 原文有句无判法 |
| 岁运并临裁决 | NEEDS_ADJUDICATION | 两处原文定义冲突 |
| 流月/流日 | 无出处 | 全语料未找到 |
| 真实注册客户端 30 题 NL | NOT_RUN | 需用户启动客户端 |
| 第二真实客户端 | NOT_RUN | 同上 |
| 专业人审 | NOT_RUN | 需人工 |

## 四、本轮修复的缺陷（agent 审查发现）

三刑单向漏记、午未合化写错、decision-brief 流派隔离破口、unknown 误标 pass、
旺衰重复证据、格局名三源分叉、ANALYSIS_ID 漏登记、检索死代码、单书配额截断。

## 五、复核结论

- **工程/知识/证据链：REVIEW_REQUIRED（可复核）**
- **业务整体：PARTIAL，不可 ACCEPTED**
- 未合并 main、未发 Release、未改配置
- 下一步需要：用户启动真实注册客户端与专业人审；或指定检索语义映射方向

## 六、复现

```bash
export PATH="$HOME/.local/toolchains/node-v22.23.5-darwin-arm64/bin:$PATH"
cd /Users/bigcor/Documents/corplay
bash tools/test-local.sh        # exit 0
node tools/run-benchmark30.mjs  # 30/30
node tools/eval-classic-recall.mjs --gold data/eval/classic-recall-holdout4.v1.json
```
