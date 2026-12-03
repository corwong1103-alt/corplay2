# 需求规格层（docs/product/specs/）

本目录是 bazi-offline 的**需求规格层**，格式沿用 GitHub Spec Kit 的 spec 模板
（User Story + 优先级 + Given/When/Then + 独立可测）。

## 一条总原则：as-built，不写理想化规格

这些 spec **不是**「我们希望它怎样」，而是「它现在实际怎样」。
每一条验收场景都对应一条真跑得起来的命令，或一个能直接看到的输出字段。
凡属「代码没做、文档没说、但行为确实如此」的地方，集中记在
[`HIDDEN-BEHAVIOR.md`](./HIDDEN-BEHAVIOR.md)，并在对应 spec 里标 `【隐性】`。

**不改 `src/`。** 本层只描述、只验证；发现问题就记成偏差（`D-xx`），不顺手改代码。

## 索引

| spec | 主题 | 主要代码 | 验收场景数 |
|---|---|---|---|
| [001-pillars](./001-pillars/spec.md) | 排盘：输入口径与四柱 | `src/index.js` `cast()`、`src/input/*`、`src/core/pillars.js`、`src/cal/*` | 26 |
| [002-fortune](./002-fortune/spec.md) | 盘面派生：大运、神煞、关系、格局、出处 | `src/core/{yun,shensha,relations,extras,derive}.js`、`src/read/{interpret,strength}.js` | 22 |
| [003-brief](./003-brief/spec.md) | 解读包：检索契约（matched/selected/truncated + coverage） | `src/read/retrieve.js`、`src/out/render-brief.js` | 22 |
| [004-reading-verification](./004-reading-verification/spec.md) | 人话成品与七项验收 | `tools/verify-interpretation.js`、`docs/SKILL-解读.md` | 23 |
| [005-final-and-gates](./005-final-and-gates/spec.md) | 成品合成、其它输出、离线与门禁 | `src/out/render-final.js`、`bin/bazi.js`、`tools/{verify-offline.js,ci.sh,check-specs.js}` | 20 |

合计 **133 条验收场景**（逐条可执行，命令见各 spec）。

另有 [`HIDDEN-BEHAVIOR.md`](./HIDDEN-BEHAVIOR.md)：原有 **28 条**「现有行为没有明确规格」的记录
（18 条没写、6 条真空通过、4 条偏差），R2/R3 登记 **9 条**、R4 独立审计又登记 **10 条**（HB-25…HB-43，见文末两节）。
每条标题下带一行 `> 状态：`（**已修（v1.2.0）** / **已知限制** / **不修**；新条目另有 **口径** / **已知代价**）。
HB-03 / 06 / 07 / 08 / 12 / 13 已在对应 spec 的 `## 6. 隐性行为登记` 里逐条展开
（现象 → 原因 → 影响 → 是否改）；该节不新增 `S#-##` 场景。
spec 004 另新增 `## 4. 防绕过用例（R3 / R4 独立审计）`（S4-24…S4-43），场景总数 113 → **133**。

## 运行约定

- 所有命令都在仓库根目录执行：`cd /Users/bigcor/Documents/常规杂项/bazi-offline`
- Node 版本：`v26.0.0`（`node --version`）
- 需要真实命例数据的场景（解读包、七项验收、成品合成）依赖 `out/briefs/` 与 `out/reading/`；
  这两个目录被 `.gitignore` 排除（隐私要求），**在新克隆的仓库里不存在**，此时相关场景跳过即可。
- 示例命盘（下文统一称「样例盘 A / B」）：

  | 代号 | 输入 | 四柱 |
  |---|---|---|
  | 样例盘 A | `--date "1993-05-12 02:00" --sex male` | 癸酉 丁巳 癸巳 癸丑 |
  | 样例盘 B | `--date "1995-09-08 04:00" --sex female` | 乙亥 甲申 壬寅 壬寅 |

- 验收夹具在 [`fixtures/`](./fixtures/)：**每个文件只违反一项检查**（`fail-*.md`）。
  `pass-min.md` 是 12 板块的最小合格成品；`loophole-selfproof.md` 是「只给四柱 + 男命 + 公历两字、
  没有真实出生日期」的钻空子样本（现在会被 ④ 拦下）；`fail-nocite.md` 专测 ⑦ 的零引用；
  `dup/pass-min.md` 是 ③ 同名场景用的逐字副本（不是独立夹具）。
  **夹具自带最小解读包** `fixtures/briefs/甲子乙丑丙寅丁卯_男_brief.md`，
  这样 ②⑦ 不必依赖被 `.gitignore` 排除的 `out/briefs/`。
  用法示例：`node tools/verify-interpretation.js docs/product/specs/fixtures/fail-banned.md --briefs docs/product/specs/fixtures/briefs`。
- 各 spec 里 `✅ / ❌ / PASS / FAIL` 的原文只作**匹配用**，不要按整行 `diff`——
  数字（句数、条数）会随成品内容变化，匹配时取冒号前的标签即可。

## 术语与口径编号

口径决策全部来自 `docs/DECISIONS.md`，spec 里只用编号引用：

| 编号 | 一句话 |
|---|---|
| D1 | 节气判定按**分钟**比较，与节气分钟相等即算入节后 |
| D2 | 节气比较的「框」＝真太阳时墙钟 vs 北京时间节气表（不是绝对时刻） |
| D3 | 节气源双轨：`lunar-js`（默认）/ `wz`（覆盖已实测时刻） |
| D4 | 日界与早晚子时：`lateZi=false` 23:00 进次日；`true` 作当日夜子时 |
| D5 | 起运三天折一年（粗略法），只承诺公式与量级，不对齐逐秒 |
| D6 | 格局按「透干>藏干、本气>中气>余气」序判据（order-based），不做能量百分比 |
| D7 | 神煞多查法并存，全部输出，不单选 |
| D9 | 真太阳时：`lng` 严格等于 120.0 时整段跳过修正 |
| D10 | 输出即证据：规则性结论必须 `prov()` 包装（rule/source/basis） |
| D11 | 用户默认口径：不启用真太阳时（`--truesolar off` 为默认） |

其它固定名词：

- **chart**：`cast(input)` 的返回对象，顶层键固定为
  `meta, input, resolved, pillars, yun, extras, reading, derive, prov, relations, shensha`。
- **brief（解读包）**：`--out brief` 的 Markdown，给模型读，不是给用户看的成品。
- **判据 / key**：`data/rules/09-朱鹊桥-解释判据.json` 里的一条记录，形如 `ZQ-V4X-SHISHEN-07`。
- **行号**：判据记录 `logic` 数组的 1-based 下标，引用写作 `[KEY#n]`。

## 与本目录并列的相关文档

| 文档 | 关系 |
|---|---|
| `docs/CONTRACT.md` | 实现契约（接口/字段级）。spec 描述**用户可感知的行为**，契约描述**模块接口** |
| `docs/DECISIONS.md` | 口径决策与代价，spec 只引用编号 |
| `docs/CLI.md` | 命令行参数表 |
| `docs/SKILL-解读.md` | 模型侧写作铁律（spec 004 的行为来源） |
| `docs/AUDIT-2026-11-11.md` | 自审报告；已修项是 spec 003/004 的直接来源 |
