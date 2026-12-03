# 审查交接包（给 Codex / 任何审查者）

> 目标：让你在**不知道任何背景**的情况下，30 分钟内判断这个项目"能不能交付"，并产出可复核的审计报告。
> 判定不靠感觉，靠命令退出码。

---

## 一、仓库与分支

| 仓库 | 地址 | 主分支 | 说明 |
|---|---|---|---|
| 引擎 | `https://github.com/corwong1103-alt/bazi-offline` | `main` | 离线八字引擎（本次审查主体） |
| 研究档案 | `https://github.com/corwong1103-alt/wenzhen` | `codex/research-a` | 17 份报告 + 源码快照 + 数据 |
| 知识库 | `https://github.com/corwong1103-alt/bazi-knowledge-base` | `main` | 规则卡 + 古籍语料索引 |
| 古籍全文 | `https://github.com/corwong1103-alt/wenzhen-classics-corpus` | `main` | 私有，36 MB |

**只审引擎就够了**；研究档案是"证据来源"，知识库是"下游消费方"。

---

## 二、克隆与环境

```bash
gh repo clone corwong1103-alt/bazi-offline
cd bazi-offline

node --version     # 需要 >= 18（实测 v26）
git log --oneline -1
```

无 npm 依赖，不用 `npm install`。

---

## 三、一键验收（最重要的一条命令）

```bash
node tools/accept.js
```

**预期输出**（当前基线）：

```
验收（docs/ACCEPTANCE.md）
────────────────────────────────────────────────────────────────────────
✓ L1-01    四柱           144/144 = 100.0%       阈值 100%
✓ L1-02    命宫           144/144 = 100.0%       阈值 100%
✓ L1-03    身宫           144/144 = 100.0%       阈值 100%
✓ L1-04    交运文本         139/144 = 96.5%        阈值 ≥96%
✓ L1-06    大运十二步        144/144 = 100.0%       阈值 100%
✓ L1-05    十神/纳音/长生/藏干/空亡 357/357                阈值 100%
✓ L2-05    tools/ci.sh 总判定 PASS(7/7)              阈值 PASS(7/7)
✓ L3-01    同输入两次输出一致    逐字节一致                  阈值 一致
✓ L4-01/02 边界与非法输入明确报错  ✓✓✓✓                   阈值 100%
────────────────────────────────────────────────────────────────────────
总分：9/9 PASS → 可交付
```

**退出码 0 = 可交付，1 = 不可交付。** 若你的输出与上表不同 → 立即记为发现，进第四节。

> 耗时约 30 秒（内部跑 144 次 CLI）。

---

## 四、分项命令（想单独复核某一条时用）

| 编号 | 命令 | 期望 |
|---|---|---|
| L2 全部 | `bash tools/ci.sh` | `PASS（7/7 组全过）` |
| L2-02 | `node tools/verify-offline.js` | `PASS（3/3）` |
| L2-04 | `node tools/check-dod.js` | 退出码 0 |
| L1-05 | `node src/core/wenzhen-parity.test.mjs` | `357/357 通过` |
| L1-02/03 | `node src/core/gong-parity.test.mjs` | `144 盘全过` |
| L1-04 | `node src/core/yun-parity.test.mjs` | `4/4 全过`（金样例） |
| L1-04 全量 | `node tools/parity-jiaoyun.js` | `139/144 = 96.5%`，退出码 0 |

单盘人工抽查：

```bash
node bin/bazi.js --date "1993-05-12 00:00" --sex male --caliber wenzhen
```

对照真值（问真站点同参数）：
四柱 `壬申 庚戌 癸未 壬子` / 命宫 `丁未` / 身宫 `辛亥` / 交运 `逢甲、己年 清明后27天`

---

## 五、GitHub 上的位置

### 5.1 引擎仓库要看的文件

| 路径 | 是什么 |
|---|---|
| `docs/ACCEPTANCE.md` | **验收标准正文**（五层 + 阈值 + Non-goals + 已知边界） |
| `tools/accept.js` | 验收器实现 |
| `tools/ci.sh` | 七组工程门禁 |
| `data/wenzhen/命宫身宫-144盘.json` | 对拍样本（144 盘，含真值） |
| `data/wenzhen/交运-144盘.json` | 对拍样本（交运真值） |
| `data/wenzhen/十神-日干对照.json` 等 4 个 | 派生表真值 |
| `src/core/wenzhen-parity.test.mjs` | 派生表对拍测试 |
| `src/core/gong-parity.test.mjs` | 命宫/身宫对拍测试 |
| `src/core/yun-parity.test.mjs` | 交运金样例测试 |
| `docs/CONTRACT.md` | 数据结构契约 |
| `docs/SOURCES.md` | 每条规则的出处 |

### 5.2 已合并的 PR（看改动历史用）

| 仓库 | PR | 内容 |
|---|---|---|
| bazi-offline | [#1](https://github.com/corwong1103-alt/bazi-offline/pull/1) | 352 项派生表对拍 |
| bazi-offline | [#2](https://github.com/corwong1103-alt/bazi-offline/pull/2) | 命宫/身宫/交运对齐 |
| bazi-offline | [#3](https://github.com/corwong1103-alt/bazi-offline/pull/3) | 验收标准 |
| wenzhen | [#1](https://github.com/corwong1103-alt/wenzhen/pull/1)–[#4](https://github.com/corwong1103-alt/wenzhen/pull/4) | 研究档案 |
| bazi-knowledge-base | [#1](https://github.com/corwong1103-alt/bazi-knowledge-base/pull/1) | 语料索引 + 算法事实卡 |

### 5.3 证据在哪

源码级结论的依据在 `wenzhen` 仓库：

```
research/dsh-2026-11-11/reports/14-源码级全面扫描报告.md
research/dsh-2026-11-11/evidence/source-snapshot/    ← 9 个源文件快照 + sha256
```

---

## 六、判定规则（这段决定你怎么给结论）

1. **只有落入 L1–L5 的问题才算缺陷。**
   L1 算法正确性 / L2 工程完整性 / L3 确定性 / L4 边界契约 / L5 可追溯。

2. **不落入的，记为「新增需求」**，写进 `docs/ACCEPTANCE-CHANGES.md`，**不算未完成**。
   例：UI 美化、性能优化、新功能——都不是。

3. **不许自行放宽阈值。** 认为阈值不合理 → 写理由 → 人裁决。

4. **Non-goals 出现也不算问题**：五行权重算法、小真文案逐字一致、App 端、古籍校勘。

5. 每个结论必须附**可复现命令**，不接受"看起来"。

---

## 七、直接粘给 Codex 的任务书

```
你在审查一个离线八字排盘引擎（Node.js，无依赖）。

仓库：https://github.com/corwong1103-alt/bazi-offline  分支 main

任务：
1. 克隆仓库，阅读 docs/ACCEPTANCE.md（验收标准）与 docs/CONTRACT.md（契约）。
2. 跑基线命令，记录实际输出：
   - node tools/accept.js
   - bash tools/ci.sh
   - node tools/verify-offline.js
3. 按 L1→L5 逐项核对 docs/ACCEPTANCE.md 的阈值：
   - 达标的：记录命令与输出
   - 未达标的：判断是「实现错误」还是「样本不足」
4. 额外做三件事（标准之外的探索，但要单独标注）：
   a. 抽 5 个日期，用 node bin/bazi.js 跑出结果，与 docs/ACCEPTANCE.md 的样本真值核对；
   b. 检查 src/ 是否存在网络调用、时间依赖、随机源（应全无）；
   c. 检查 docs/CONTRACT.md 的字段是否与 --out json 实际输出一致。
5. 不要修改代码。不要放宽阈值。不要因为发现 Non-goals 里的东西就判不合格。

产出 docs/AUDIT-<今天日期>.md，表格格式：
  编号 | 项目 | 现状 | 阈值 | 结论(PASS/FAIL) | 证据命令

最后给一行总判定：
  可交付 / 不可交付（附一句理由）
以及一个「新增需求池」列表（不阻塞交付的改进建议）。
```

---

## 八、已知边界（不要当缺陷报）

| 项 | 状态 | 影响 |
|---|---|---|
| 五行权重服务端算法 | 不可得（服务端黑箱） | 只影响旺衰标签与能量条，不影响排盘 |
| 交运 5/144 差 1 天 | 已知残差（节气表秒级差异） | 已在 L1-04 阈值内 |
| 神煞 7–12 位码顺序 | 部分解码 | 只影响自定义神煞编辑器 |
| 古籍未校勘 | 已声明 | 错字继承站点 |
| H5 无 sourcemap | 已消解 | bz7/bz8 返回逐键一致 |
