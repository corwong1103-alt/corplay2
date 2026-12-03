# 代码审查报告：gateway/reading-conditions.mjs · gateway/decision-brief.mjs · gateway/reading.mjs（reasoningRecords）

- 审查日期：2026-12-02
- 基线：`f23ab56`（clean 工作树）
- 方式：**只读**代码审查 + 只读运行时验证（`node --input-type=module` 内联脚本，未改动任何源文件；本报告为唯一新增文件）
- 审查对象：`zqStep` / `zhuqiaoStrength` / `zhuqiaoTimeline` / `gejuConditionRecord`、`decision-brief.mjs` 全量、`reading.mjs` 的 `reasoningRecords` 及相关接线
- 对照资产：`data/rules/04-干支关系-87条.json`（库内干支关系 87 条）、`data/quotes/geju-conditions.json`、`docs/final-delivery/agents/geju-draft.md` §12 附录、`tests/fixtures/public-reading/*_brief.md`（ZQ 规则判据原文）

---

## 摘要（5 行）

1. **三刑判定单向漏记（S1）**：`zqStep` 的 `XING` 只查「大运支+原局支」一个方向，实测「原局寅 / 大运巳」`xing=[]`，而「原局巳 / 大运寅」`xing=[0]`——同一对刑，方向不同结果相反；`六合化神` 表把 `午未` 写成化土，库内资产明确是化火（S1）。
2. **unknown 被误标 pass（S1）**：取格条件 `formation.result==='unknown'` 的盘（实测 甲日子月 / 甲日寅月）仍产出 `geju-conditions.pattern='正官格'` 且 `pattern_identified=pass`，`claim_checklist` 还明确放行「可引用格局『正官格』的 12 条原文条件候选」——与同盘 `zhenguan-pattern` 的「不冒认格名」直接冲突。
3. **流派隔离在汇总层破口（S1）**：`decisionBrief` 不判流派，`analysis_school=渊海子平 / 梁湘润` 时仍注入「朱鹊桥:身弱」、把旺衰域标成 `school_scoped_verdict`，并在 `claim_checklist.allowed` 里授权引用朱鹊桥断语；`gejuConditionRecord` 无流派门控，渊海子平盘的条件候选里混入 `滴天髓阐微` 摘句。
4. **重复计数 / 一处三说（S1/S2）**：`decision-brief.mjs:37` 的 id 列表已含 `zhuqiao-strength`，`:70` 又 push 一次 → 旺衰域同一证据出现两次；同一次响应里格名有三个来源，实测 癸日寅月盘 `reasoning` 记「财格（CX）」、`condition_candidates` 出「伤官（SC）」、`claim_checklist` 又写「财格」。
5. **预算与性能容错不足**：16 KiB 断言量的是 `content[0].text` + `structuredContent` **双份**（实测 = 单份结果的 2.13 倍），有效额度只有 ≈7.7 KB，当前单页已用到 59%，超限是整页 `E_RESPONSE_BUDGET` 失败而非截断；且每次分页都把整个 `model()` 与 `splitItems()` 重算一遍（evidence_pack = 388 片段 = 130 次完整重算，本机 ≈1.5–1.7 s）。确定性方面三个文件无 `Date`/`Math.random`/`toLocale`/`Intl`，但 `ANALYSIS_ID` 未纳入 `geju-conditions.json`。

---

## 0. 审查范围与方法

| 项 | 说明 |
|---|---|
| 静态审查 | 逐行读 `reading-conditions.mjs`(1876 行)、`decision-brief.mjs`(136 行)、`reading.mjs`(191 行)，并比对 `src/core/derive.js`、`src/read/strength.js`、`gateway/reading-pages.mjs`、`gateway/reading-export.mjs` |
| 表比对 | 把 `CLASH/HARM/PUNISH/LIUHE/HUA/SANHE/XING/HAI/SEASON_ROWS/sealMonths` 逐项与 `data/rules/04-干支关系-87条.json`（tg 19 条 + dz 33 条直列 + `lists` 分组合计）与 `data/quotes/geju-conditions.json` 对表 |
| 运行时验证 | 用 `paipan()` + `collectReading()` + `decisionBrief()` 在真实盘（含合成盘 与 1984/1990 真实日期扫描）上取证据；所有"实测"结论均可由 §8 的命令复现 |
| 回归 | `node tools/geju-conditions.test.mjs`、`tools/zhuqiao-timeline.test.mjs`、`tools/zhuqiao-strength.test.mjs`、`tools/decision-brief.test.mjs` 四条**当前全部通过**——下文 S1/S2 项均属现有测试盲区（见 §9） |

严重度定义：**S1 阻断**（交付前必修，会产生错误事实或越权断语）／**S2 高**（口径错误或隔离破口，会在正常盘上出现）／**S3 中**（一致性、可维护性、性能）／**S4 低**（文案、冗余、提示）。

---

## 1. 干支 / 五行 / 六冲 / 三刑 / 六害 / 六合 / 三合 / 化神表

### R1【S1】三刑表单向查表，一半的刑被漏记
`gateway/reading-conditions.mjs:865`、`:867`

```js
const XING = new Set(['寅巳','巳申','寅申','丑戌','戌未','丑未','子卯','卯子','辰辰','午午','酉酉','亥亥']);
const xing = yuZhi.map((z, i) => (XING.has(gz[1] + z) ? i : -1)).filter((i) => i >= 0);
```

- 集合里 `寅巳` 有、`巳寅` 无；`巳申` 有、`申巳` 无；`寅申` 有、`申寅` 无；`丑戌` 有、`戌丑` 无；`戌未` 有、`未戌` 无；`丑未` 有、`未丑` 无。**只有 `子卯/卯子` 与四个自刑是双向的。**
- `XING.has(gz[1] + z)` 的 `gz[1]` 是**大运/流年支**，`z` 是**原局支**，所以同一对刑是否被记，取决于哪一边是岁运。实测（§8 命令 A，原局其余三支固定为 子/午/辰，大运干支取合法配对）：

| 原局支 | 大运支 | `xing` | 应有 | 结论 |
|---|---|---|---|---|
| 寅 | 巳 | `[]` | `[0]` | **漏记**（只被记为 `hai=[0]`） |
| 巳 | 寅 | `[0]` | `[0]` | 命中 |
| 巳 | 申 | `[]` | `[0]` | **漏记** |
| 申 | 巳 | `[0]` | `[0]` | 命中 |
| 寅 | 申 | `[]` | `[0]` | **漏记**（此处 `chong=[0]`，冲记到了、刑没记） |
| 申 | 寅 | `[0]` | `[0]` | 命中 |
| 丑 | 戌 | `[]` | `[0]` | **漏记** |
| 戌 | 丑 | `[0]` | `[0]` | 命中 |
| 戌 | 未 | `[]` | `[0]` | **漏记**（只被记为 `hai=[1]`） |
| 未 | 戌 | `[0]` | `[0]` | 命中 |
| 丑 | 未 | `[]` | `[0]` | **漏记**（此处 `chong=[0]`，冲记到了、刑没记） |
| 未 | 丑 | `[0]` | `[0]` | 命中 |
| 子 | 卯 | `[0,1]` | `[0,1]` | 命中（资产双向列举） |
| 卯 | 子 | `[0]` | `[0]` | 命中 |

规律很清楚：**凡"原局持资产里的前者、大运持后者"的方向全部漏记**，反向全中；6 组非自刑对里只有 `子卯` 因资产双向列举而免疫。

- 根因：库内资产 `data/rules/04-干支关系-87条.json:352-413` 的「地支相刑」本身也是**单向循环列举**（`寅_巳相刑`、`巳_申相刑`、`申_寅相刑`、`丑_戌相刑`、`戌_未相刑`、`未_丑相刑`），代码照抄了资产的单向性，却在判定时当成对称关系用。自刑（`酉酉/亥亥/午午/辰辰`，资产 :400-413）则是全的。
- **修复建议**：判定前把 pair 规范化成与方向无关的键（如 `[...pair].sort().join('')` 后与对称集合比），或显式把 6 个反向 pair 补进 `XING`；并加**双向穷举**单元测试（6 组非自刑对 × 2 方向 + 4 个自刑 = 16 断言）。不要继续硬编码，建议由 `data/rules/04` 的 `lists[1]`（地支相刑）生成对称集合，单一真值来源。
- **连带影响**：`zhuqiao-timeline` 的 `xingCount>=2 → signal='二刑（刑同理，ZQ-JJ-YUN-09）'`（`:871`）因此也是方向相关的，同盘换个方向就丢信号。

### R2【S1】六合化神表 `午未` 错项：代码写化土，库内资产是化火
`gateway/reading-conditions.mjs:849`

```js
const HUA = { 子丑:'土', 丑子:'土', 寅亥:'木', 亥寅:'木', 卯戌:'火', 戌卯:'火',
              辰酉:'金', 酉辰:'金', 巳申:'水', 申巳:'水', 午未:'土', 未午:'土' };
```

- 库内资产 `data/rules/04-干支关系-87条.json:125`：`"name": "午_未合化火"`。其余五组（子丑土 / 寅亥木 / 卯戌火 / 辰酉金 / 巳申水）与资产一致。
- 实测（§8 命令 B）：原局午、大运未 → `heDetails[0] = {"pair":"未午","hua":"土","huaStemVisible":true,"conditionA":"pass"}`。即**化神被当成土，`conditionA` 检查的是天干有无戊己，而正确应查丙丁**——把「有丙丁」误判为 fail、把「有戊己」误判为 pass。
- 现有测试只断言 `['木','火','土','金','水'].includes(d.hua)`（`tools/zhuqiao-timeline.test.mjs`），任何五行都过，**这个错项无法被测出**。
- **修复建议**：改为 `午未:'火'`；并把 HUA 表与 `data/rules/04` 的六合组做逐条一致性断言（含化神），而不是只查"是五元素之一"。若确实存在"午未化土"的流派说法，必须改为**双值 + 注明流派**，不能默认取土。

### R3【S2】`PUNISH` 缺自刑，且与 `XING` 的刑口径不一致
`gateway/reading-conditions.mjs:188` vs `:865`；`gateway/reading-conditions.mjs:296-302`

```js
const PUNISH = [['寅','巳','申'],['丑','戌','未'],['子','卯']];   // :188 无自刑
```

- 同一文件里，`zqStep` 的 `XING` **含**自刑（辰辰/午午/酉酉/亥亥），`zhengGuanPattern` 的 `PUNISH` **不含**。于是同一个盘可能出现「正官格记录说月支无刑，而 zhuqiao-timeline 说有大运刑」——术语同名、实现两套。
- 资产 `data/rules/04:400-413` 明确列了 `酉_酉相刑 / 亥_亥相刑 / 午_午相刑 / 辰_辰相刑`。`geju-draft.md:156/219` 也已登记「`PUNISH` 只硬编码 冲/害/三刑，没有 自刑」。
- 口径还不同：`PUNISH` 对三刑组要求**三支齐全**（`:296-298` `group.every(...)`），而资产 `lists[1]` 与 `XING` 都是**两两相刑**。两条链对「寅巳」是否算刑会给出不同答案。
- **修复建议**：抽出 `SELF_PUNISH`/`SANGXING_PAIRS` 单一定义，`zhengGuanPattern` 与 `zqStep` 共用；三刑组判定与两两判定分别命名（如 `punish_group_complete` / `punish_pair`），不要用同一个 `result:'fail'` 混表。

### R4【S2】六破表未接入，但破格要素声称「刑冲破害」
`gateway/reading-conditions.mjs:288-302`（只判 冲 / 害 / 刑）

- 三处 `reason` 都写「原文破格要素『刑冲破害』之冲/之害」（`:288`、`:293`、`:300`），但**破完全未判**。资产 `data/rules/04:450-478` 有 6 条相破（子酉/午卯/巳申/辰丑/寅亥/戌未）。
- 后果：`status` 可能从 `pattern_broken_observation` 退回 `conditional_guidance`（`:309`），即"该破未破"被当成"未破"。
- **修复建议**：新增 `PO` 表并接入 `breaking`（`id:'month_po'`, cite `BZ-RULE-000008` 或新增卡），或至少在 `formation`/`limitations` 里显式写「破未纳入本批判定」。注意 `巳申`/`寅亥` 同时是六合（`:846`）与相破，接入时必须先定优先级，否则会引入新的重复计数。

### R5【S3】天干五合未判，`controls()` 把合当克
`gateway/reading-conditions.mjs:153-157`

```js
function controls(from, to) { ... return (first + 2) % WX.length === second; }  // 只按五行相克
```

- `controls('甲','己')` → `木克土` → `true`，但 甲己是**天干五合**（资产 `tg` 组 19 条、knowledge-lock `BZ-RULE-000009` 天干相合）。`yuanhaiReasoning:129-130/140-141` 的 `year_controls_luck` / `luck_controls_year` / `year_controls_day` 因此会把合日主之年记成"克日主"。
- **修复建议**：输出改为 `{relation:'克'|'合'|'同'|'生'}` 或增 `combine` 标记；`interpretation` 文案同步（现在是「天干按五行相克方向记录」，至少应写「未区分五合」）。

### R6【S3】休王表「辰戌丑」缺行，与 limitations 文案自相矛盾
`gateway/reading-conditions.mjs:175`（`SEASON_OF_MONTH` 无 辰/戌/丑）、`:211`（limitations 写「辰、戌、丑未套用季节行」）、`:1555`（另一处已承认不一致）

- 实现：`未 → '六月'（土王行）`，`辰/戌/丑 → null`（`wang-seasonal` 直接 `insufficient_evidence`）。文案却说四季土月都套季节行。
- **修复建议**：二者取一。要么改 `strengthSeasonal` 的 limitations 为「仅未月套六月土王行；辰戌丑原文本批无行，记空」；要么补 土王 行（**须有原文页锚**，否则违反"不编造表格行"原则——建议改文案）。

### R7【S4】半合、三会、局冲局未实现（资产有、代码无）
- 资产 `data/rules/04:131-...`「地支三合」组含 **8 条半合**（申子/子辰/寅午/午戌/巳酉/酉丑/亥卯/卯未）与 4 条拱合；「地支三会」组含 4 条三会。
- 代码 `SANHE`（`:858`）只判**三支齐全**；`sanHe` 也只存 `g.join('')`（丢掉五行，无法支撑 `ZQ-JJ-YUN-09` 的「局冲局」）。
- **修复建议**：在 `limitations`（`:919`）显式登记「半合/三会/局冲局未实现」，或补半合判定（半合对 岁运 影响力与全合不同，须先定口径）。顺带把 `sanHe` 改为 `{zhi:'申子辰', wx:'水', complete:true}`。

### R8【S4】「未计地支藏干」文案与实现不符
`gateway/reading-conditions.mjs:919`（limitations）vs `:840-841`（`zhiShiShen` 取 `cangGanOf(gz[1])[0]`）

- 实现**用了**地支本气藏干推十神，文案说「未计地支藏干」。**修复**：改为「地支十神只取本气藏干，未计中气/余气及藏干加权」。

### R9【S4】五行/长生/藏干基础表核对结论：正确，无需改
- `GAN_WX`/`ZHI_WX`/`SHENG`/`KE`（`src/core/derive.js:28-38`）与 `ganWx`/`zhiWx`/`cangGanOf`/`changSheng`（`:151-224`）：天干五行、地支五行（亥子水/寅卯木/巳午火/申酉金/辰戌丑未土）、五行相生相克、十二长生起位与阳顺阴逆，**逐项核对无误**。
- `CLASH`（`:186`）与资产「地支相冲」组 6 条**完全一致且对称**。
- `HARM`（`:187`）与资产「地支相害」组 6 条**完全一致**。
- `LIUHE`（`:846`）12 个有序对完整对称 ✓；`HAI`（`:866`）12 个有序对完整对称 ✓。
- `SANHE`（`:858`）四组集合与资产一致（顺序不同不影响判定）✓。
- `zqStep` 的 `CHONG`（`:844`）为 12 键**双向**映射 ✓；`KE`（`:836`）与 `controls()` 的 `+2` 取克方向 ✓（`WX=[木,火,土,金,水]`：木→土→水→火→金→木）✓。
- `yuanhaiReasoning` 的 `Math.abs(ZHI.indexOf(y)-ZHI.indexOf(o)) === 6`（`:131`）在 12 支上等价于六冲，**无错**（但与 `CLASH` 表是第二份实现，见 D3）。
- `sealMonths`（`:449-452`）：甲乙亥子 / 丙丁寅卯 / 戊己巳午 / 庚辛辰戌丑未 / 壬癸申酉，与 `yuanhai#325` 一致 ✓。
- `shenExamples`（`:5`）：甲酉→正官（酉藏辛，辛为甲之正官）✓；癸寅→伤官（寅藏甲，甲为癸之伤官）✓。

### R10【S3】条件索引数据漏 9 条，且 8 条切片使代码自己引用的原句不在候选里
`gateway/reading-conditions.mjs:778-779`；`data/quotes/geju-conditions.json`（95 条）

- `docs/final-delivery/agents/geju-draft.md` §12 附录共 **104 条**（M13 + ZG24 + QS20 + CX15 + YX16 + SC16），数据文件只有 **95 条**。逐 id 差集（§8 命令 C）：

  `ZG01, ZG24, QS13, QS14, QS15, QS18, QS19, CX15, YX16` —— **缺 9 条**
- 这 9 条的共同点：来源都是 `子平精粹1·后半（SRC-00004）` / `ZQ-JP2-*`，即**只在 PDF 里、没有 `data/classics/*.json` 电子本**（其余 95 条都能被 `tools/geju-conditions.test.mjs` 逐字回查）。所以这不是随机丢行，而是"只能校验电子本"的过滤结果——但**没有任何地方登记这个过滤**，`data/quotes/geju-conditions.json` 的 `meta.note` 只写「每条 quote 逐字来自底本」。
- 更实际的后果：`slice(0,8)` 从文件顺序取前 8 条，于是
  - 正官格候选 = `ZG02..ZG09`，**恰好漏掉 ZG01（"如甲用辛为官，生于八月中气之后，金旺在酉，故谓之正官"——就是 `zhengGuanPattern` path A 所依据的取格原句）**，以及 ZG24（"正官见杀及伤官，刑冲破害，岁运相并"，代码在 `:327` 的 limitations 里引用了它）；
  - 七杀格候选 = `QS01..QS08`，**不含 QS14/QS15/QS19（"月上偏官用地支，只要一位" / "为太过而反成其祸" / "喜身旺，怕冲多"——`qiShaPattern:371-374` 正在引用这三句）**。
  即：**代码逐字引用的原句，不在它自己产出的条件候选里**。
- 数据文件还缺 `geju-draft.md:236`（A10）自己规定的 `key / tri_state / source_id / page` 字段，`locator` 也退化成「行269」而丢掉 `pdf:213` 页锚。
- **修复建议**：① 在 `meta` 里显式登记 `excluded: {count:9, ids:[...], reason:'SRC-00004 无电子本，暂不可逐字回查'}`，让缺口可审计；② 切片改为**按类内优先级**（取格句 > 破格要素 > 救应），不要按文件顺序 `slice`；③ 测试从 `>=90` 改为「数据条数 + 已登记排除数 = 附录条数」的等式断言。

---

## 2. 重复计数 / 重复记录

### D1【S2】旺衰域同一证据被计两次
`gateway/decision-brief.mjs:37` 与 `:70`

```js
{ domain: '旺衰', ids: [... 'zhuqiao-strength' ...] }            // :37
if (domain === '旺衰' && zqStrength) items.push({ id:'zhuqiao-strength', ... });  // :70
```

- 实测（默认 `all`）：`旺衰 evidence ids = shen-support, wang-seasonal, changsheng-month, roots-peers, zhuqiao-strength, wang-deling, wang-dedi, wang-deshi, wang-zhihua, zhuqiao-strength`——**`zhuqiao-strength` 出现两次**，`items.length` 多算 1，`evidence` 数组条目重复。
- 若将来消费方按 `evidence.length` 计覆盖度，会系统性高估。
- **修复**：删掉 `:70` 的 push（`:37` 已覆盖），或者在 `pick()` 之后按 id 去重再 push，并加断言「同一 domain 内 id 唯一」。

### D2【S1】格名一处三说：`reasoning` 一套、`condition_candidates` 一套、`claim_checklist` 又一套
`gateway/reading.mjs:45`、`gateway/reading-conditions.mjs:775`、`gateway/decision-brief.mjs:73`

三处各自算名字：
1. `reading.mjs:45`：`zg[0].pattern || qs[0].pattern || cai[0].pattern || sg[0].pattern || ys[0].pattern` → 传给 `gejuConditionRecord`;
2. `decision-brief.mjs:73`：`gejuName || chart.reading?.geju?.name || reasoning.find(r => r.pattern).pattern` → 决定 `condition_candidates` 的前缀；
3. `decision-brief.mjs:122-123`：`claim_checklist` 用 `reasoning.find(r.id==='geju-conditions').pattern` 与 `.candidates`。

而 `reading.mjs:39-60` 的数组顺序里 `shenSupportReasoning` 在**最前**（`:47`），`sg/ys` 在**最后**（`:57-59`），所以 `reasoning.find(r=>r.pattern)` 会先命中 `shen-support`。

**实测（§8 命令 D）**：盘 `甲子 丙寅 癸酉 丁巳`（癸日寅月，天干丙丁为财）
- `geju-conditions.pattern` = **财格**（cai 先于 sg）→ 候选 `M01..M04, CX01..CX08`
- `brief.domains[格局].condition_candidates` = **`M01..M04, SC01..SC08`**（因 `shen-support` 的「癸寅＝伤官格」先被 find 命中）→ 前缀 SC
- `claim_checklist.allowed` = **「可引用格局『财格』的 12 条原文条件候选」**——文案说财格，实际指向的是 SC（伤官）候选集

同一次响应里三个字段互相矛盾，Agent 无论引哪一份都会与另两份冲突。
- **修复建议**：抽一个 `resolveGejuName(chart, records)` 单一函数（唯一真值），`reading.mjs`、`gejuConditionRecord`、`decision-brief` 全部调它；`decision-brief` 的 `condition_candidates` **不要再自己算**，直接复用 `reasoning` 里 `geju-conditions.candidates`（见 D3）；加断言：`geju-conditions.pattern === 前缀映射(condition_candidates[4].no)`。

### D3【S3】`geju-conditions` 的读取与切片被完整实现两遍
`gateway/reading-conditions.mjs:755-761, 771-794` 与 `gateway/decision-brief.mjs:13-27, 72-80`

- 同一份 `data/quotes/geju-conditions.json` 被加载两次（decision-brief 启动期 IIFE + reading-conditions 懒加载）；
- `gejuPrefix / gejuPrefixOf` 两份相同正则（`decision-brief:19-27`、`reading-conditions:762-770`）；
- `general.slice(0,4)` + `specific.slice(0,8)` 两份相同切片（`decision-brief:75-76`、`reading-conditions:778-779`）。

后果正是 D2：两套实现各自取"名字"，一旦解析路径不同就分叉。另外 `yuanhaiReasoning:131` 用算术实现六冲、`CLASH:186` 用表实现六冲，也是双份。
- **修复**：`decision-brief` 改为纯消费 `reasoning`（`pick(reasoning,['geju-conditions'])`），删掉自己那份数据加载与前缀逻辑；六冲统一走 `CLASH`。

### D4【S4】`integratedBazi` 内部把 8 条链重跑一遍
`gateway/reading-conditions.mjs:967-971`

```js
const parts = [ ...strengthSeasonal(...), ...changShengMonth(...), ...rootsPeersObservation(...),
                ...zhengGuanPattern(...), ...qiShaPattern(...), ...caiShiPattern(...),
                ...tiaohouLookup(...), ...xijiConditional(...) ];
```

`reasoningRecords`（`reading.mjs:48-55`）已经调过这 8 个函数，`integratedBazi` 再全量算一次（含全部字符串拼接、`cite()` 查表）。不产生重复记录（`parts` 只用于汇总 summary），但**纯重复计算**，且使两处输出可能不同步（若将来有人只改一处）。
- **修复**：`integratedBazi(chart, timeline, cite, parts)` 接收已算好的 parts，或在 `chart` 上挂一次 memo。

---

## 3. 流派隔离（渊海子平 / 梁湘润 / 朱鹊桥）

### I1【S1】`decisionBrief` 不判流派，把朱鹊桥旺弱注入**所有**流派选择
`gateway/decision-brief.mjs:50-64`（无 `schoolAllowed` 门控）、`:70`、`:81`、`:116-119`

`reasoning` 层是对的：`zhuqiaoStrength`（`reading-conditions:798`）与 `zhuqiaoTimeline`（`:883`）都过 `schoolAllowed(chart,['朱鹊桥'])`。但 `decisionBrief` 直接调 `judgeStrength(chart.facts.pillars)`，**不看 `analysis_school`**，于是：

**实测（§8 命令 E）**
| `analysis_school` | `school_scoped_verdicts` | 旺衰域 status | 喜忌域 status | `claim_checklist.allowed` 是否授权朱鹊桥断语 |
|---|---|---|---|---|
| `渊海子平` | `["朱鹊桥:身弱"]` | `school_scoped_verdict` | `school_scoped_direction` | **是**：「可引用朱鹊桥口径旺弱『身弱』…」「可引用朱鹊桥扶抑方向『生扶』…」 |
| `梁湘润` | `["朱鹊桥:身弱"]` | `school_scoped_verdict` | `school_scoped_direction` | **是**（同上） |

即：用户选了渊海子平，交付里 `reasoning` 没有 `zhuqiao-strength`（隔离正确），但**证据单和核验清单却授权 Agent 引用朱鹊桥「身弱」**。这是全篇最直接的流派越权，且 `forbidden` 里只写「不得把朱鹊桥口径写成全流派」，并未禁止在渊海子平门内使用。
- **修复建议**：`decisionBrief` 增加 `const school = chart?.input?.analysis_school || 'all'; const zqAllowed = school === 'all' || school === '朱鹊桥';`，`zqAllowed` 为假时：不计算 `zqStrength`、不 push 旺衰/喜忌证据、`school_scoped_verdicts` 返回 `[]`、`claim_checklist` 不含朱鹊桥条目。**最稳的做法是把 gate 提到 `zhuqiaoStrength`/`zhuqiaoTimeline`/`decisionBrief` 三者共用的一处。**

### I2【S2】`gejuConditionRecord` 无流派门控，且 `school: null`
`gateway/reading-conditions.mjs:771-794`（无 `schoolAllowed`）、`:782`（`school: null`）；`gateway/decision-brief.mjs:72-80`（同样无门控）

- 该函数对**任何** `analysis_school` 都产出（不判 school），候选直接取全部 95 条。
- **实测**：`analysis_school=渊海子平` 的盘 → `geju-conditions.candidates` 的 `book` 集合 = `["渊海子平","滴天髓阐微"]`——**渊海子平单流派里混进了滴天髓摘句**（资产里 滴天髓 11 条、三命通会 16 条）。
- **实测**：`analysis_school=朱鹊桥 / 梁湘润` → `reasoning` 里**没有** `geju-conditions`（因为格名链全是渊海门控），但 `decisionBrief` **仍然**产出 `{id:'geju-conditions', status:'source_supported'}` 证据项与 4 条 M 组候选（book 仍是渊海/滴天髓），并把格局域从 `not_covered` 抬成 `partial`。
- 对比：同文件 `wangEvidence`/`wangBookVisible`（`:1478-1480`）和 `gejuEvidence`/`gejuMasked`（`:1755-1763`）都做对了（单流派只挂本门书），**只有这条新链没跟上**。
- **修复建议**：① 加 `if (!schoolAllowed(chart, ['渊海子平'])) return [];`（或按 `book` 过滤，复用 `GEJU_BOOK_BY_SCHOOL` 模式）；② `school` 字段必填（`'渊海子平'` 或 `'多源'`），不要 `null`；③ `decision-brief` 的 `condition_candidates` 也走同一过滤；④ 加断言：`analysis_school=渊海子平` 时所有 `candidates[].book` ⊆ `['渊海子平']`。

### I3【S2】旺衰域被单个流派裁决整体覆盖
`gateway/decision-brief.mjs:37`（域内 9 个 id 横跨 五行大义/渊海子平/沈氏/朱鹊桥）、`:86-87`（`domain==='旺衰' && zqStrength → 'school_scoped_verdict'`）

- 域内证据明明是多流派混合（`wang-seasonal` 五行大义、`changsheng-month`/`roots-peers` 渊海、`shen-support` 沈氏、`zhuqiao-strength` 朱鹊桥），却整体标成 `school_scoped_verdict`，读起来像"整个旺衰域已有朱鹊桥口径裁决"。
- **修复建议**：拆域为 `旺衰·朱鹊桥`（`school_scoped_verdict`）与 `旺衰·多源`（`partial`），或给每个 `evidence` 项已在带的 `school` 之外，在域级加 `schools: ['五行大义','渊海子平','沈氏子平真诠','朱鹊桥']` 并说明「仅其中朱鹊桥一项有裁决」。

### I4【S3】`shenSchools` 把「梁湘润」与「沈氏子平真诠」并成一门
`gateway/reading-conditions.mjs:4`（`new Set(['all','梁湘润','沈氏子平真诠'])`）、`:33`、`:66`

- 选 `analysis_school=梁湘润` 时，`shenSupportReasoning` 会产出 **`school:'沈氏子平真诠'`** 的记录，且没有任何说明这是跨源引用；`liangSeasonalReasoning` 同时产出 `school:'梁湘润'` 记录。同一响应里两门并存，用户无法判断哪个是所选流派。
- **修复建议**：拆成两个集合 / 两个函数，或在该记录的 `limitations` 里写明「梁湘润转述沈氏取格例，仅作为该门的引证，不代表沈氏全体系」——`scopedGeju` 的 `checks.school.reason` 目前只写「只在沈氏/梁湘润或分流展示时使用」（`:13`），把两门当同一门，需要显式化。

### I5【S3】格局域 `partial` 但无格名；`covered_domains` 误报
`gateway/decision-brief.mjs:82`、`:93`、`:110`

- `items` 只有 `geju-conditions`（`source_supported`）而无任何带 `pattern` 的格名记录时（I2 实测的朱鹊桥/梁湘润场景），`baseStatus` 会算成 `'partial'`，`covered_domains` 于是包含「格局」——但实际上**这个盘没有任何取格结论**。
- **修复**：无格名时 `status: 'general_conditions_only'` 或 `'not_covered'`，`covered_domains` 只统计含格名记录的域。

---

## 4. `unknown` 是否被误标 `pass`

### U1【S1】取格未成立时仍标 `pattern_identified: pass`，并由 `claim_checklist` 放行
`gateway/reading.mjs:45` → `gateway/reading-conditions.mjs:775, 786` → `gateway/decision-brief.mjs:122-123`

- `zhengGuanPattern` 只要**日干是甲**就返回记录，`pattern:'正官格'`，即使 `formation.result==='unknown'`、`status:'insufficient_evidence'`（`:274`、`:309`）。
- `reading.mjs:45` 取 `zg[0].pattern` 时**不看 status / formation**，于是 `patternName='正官格'` 一路传下去。
- `gejuConditionRecord:786` 无条件写 `{id:'pattern_identified', result:'pass', reason:'按引擎取格得到「正官格」'}`。
- `decision-brief:123` 于是输出「可引用格局「正官格」的 12 条原文条件候选」。

**实测（§8 命令 F）**：
| 盘 | `zhenguan-pattern.status` | `.formation.result` | `geju-conditions.pattern` | `pattern_identified` | `claim_checklist.allowed` |
|---|---|---|---|---|---|
| `癸亥 甲子 甲午 辛未`（甲日子月） | `insufficient_evidence` | **`unknown`** | `正官格` | **`pass`** | 「可引用格局『正官格』的 12 条…」 |
| `甲子 丙寅 甲戌 辛未`（甲日寅月） | `insufficient_evidence` | **`unknown`** | `正官格` | **`pass`** | 同上 |

同一次响应里，`zhenguan-pattern.interpretation` 写的是「甲日正官格的取法条件在本盘未完整命中已核条文；仅记录缺口，**不冒认格名**」（`:326`），而派生记录与核验清单却在说"已识别正官格、可引用其条件"。
- 这同时命中本项（unknown→pass）和 D2（一处三说）。
- **修复建议**：`reading.mjs:45` 加条件——只接受 `record.status === 'conditional_guidance'`（或 `formation?.result === 'pass'`）的 `pattern`；`gejuConditionRecord` 增加入参 `patternEstablished`（布尔或原记录 status），`pattern_identified` 按它给 `pass` / `unknown`；`candidates` 在 `unknown` 情形下仍可保留，但记录 `status` 与 `interpretation` 必须写「候选条件（格名未确立）」。`claim_checklist` 相应改为「**条件候选**，格名未确立」。

### U2【S2】`judgeStrength` 的 `ambiguous` / `exception` 被整条丢掉
`gateway/reading-conditions.mjs:797-828`（记录里无 `ambiguous` 字段）、`gateway/decision-brief.mjs:54`（`zqStrength` 只取 `{verdict, detail, evidence}`）

- `src/read/strength.js:118-124` 明确：`selfN===otherN` 或「1自2异」时 `diAmbiguous=true`，`notes` 写明「《【四】》P.37 未列此组合，得地判读存两说」；`exception.hit`（P.58 覆写）也带 `basis`。
- 两个消费方**都没透传**：`zhuqiao-strength` 记录无 `ambiguous`、无 `notes`、无 `exception`；`school_scoped_verdicts[0]` 的键只有 `school,scope,verdict,detail,evidence,direction,favorable,direction_rule`。
- **实测（§8 命令 G）**：`1990-03-01` 00/04/06/22 时等多个盘 `ambiguous=true`，记录与 brief 均**照常给「身弱」**，`claim_checklist` 照常授权引用。
- 这正是「unknown（得地存两说）被写成确定断语」的典型。另外：`derived`（4 组按通则应推）也未透传。
- **修复建议**：记录与 brief 都带上 `ambiguous`、`notes`、`exception`、`derived`；`checks` 增 `{id:'strength_ambiguity', result: r.ambiguous ? 'unknown' : 'pass', reason: ...}`；`verdict` 在 ambiguous 时改为 `'身弱（得地存两说）'` 之类可读标记，或加 `verdict_confidence:'ambiguous'`。`claim_checklist.allowed` 在 ambiguous 时必须附加「须注明得地判读存两说」。

### U3【S2】`zhuqiao-timeline` 的 `chong_he` / `xing_hai` 检查标 `pass`，但覆盖不到它声称的规则
`gateway/reading-conditions.mjs:910-912`、`:870-871`、`:919`

```js
{ id:'chong_he', result:'pass', reason:'按六冲表计冲数；二冲一按 ZQ-JJ-YUN-09 覆盖为必凶信号' }   // :910
{ id:'xing_hai', result:'pass', reason:'按三刑（含自刑）与六害表计对；二刑按「刑同理」覆盖' }      // :911
if (clashes.length >= 2) signal = '二冲（岁运二冲一，ZQ-JJ-YUN-09）';                              // :870
```

三点不符：
1. `clashes.length>=2` 是**一个**岁运支冲**两个**原局支 = **一冲二**，不是「二冲一」。规则名（`ZQ-JJ-YUN-09 = 二沖一／三沖一／局沖局`，见 `tests/fixtures/public-reading/戊辰乙卯丙寅癸巳_男_brief.md:858`）与实现里的**方向正好相反**。
2. 「二冲一」需要**同时看大运支与流年支**冲同一个原局支，而 `zqStep` 每次只接收**一个** `gz`（`:833`），结构上不可能实现；「三冲一」「局冲局」同理未实现。
3. `xing_hai: pass` 建立在 R1 的单向 `XING` 上，**刑数本身就漏一半**（R1 实测）；`hai` 虽全，但「害」没有任何 signal 消费（只计数）。

- **修复建议**：把 check 拆细并如实标注——`chong_counting: pass`、`erchongyi: unknown（需大运+流年联合判定，未实现）`、`juchongju: unknown`、`xing_pair: pass`、`xing_symmetry: fail/unknown（见表缺陷 R1）`；`:870` 的标签文案改为「一冲二（岁运支冲原局二支）」；`source_refs` 里对 `ZQ-JJ-YUN-09` 的描述同步修正（现写「岁运二冲一/一冲二必凶」）。

### U4【S3】恒真三元：`unknownTotal > 0 ? 'pass' : 'pass'`
`gateway/reading-conditions.mjs:986`

```js
{ id:'unknowns_preserved', result: unknownTotal > 0 ? 'pass' : 'pass', reason: '保留 ' + unknownTotal + ' 个 unknown 项…' }
```

- 两个分支相同 → **无论 0 个还是 N 个 unknown 都报 `pass`**，且 0 个时文案是「保留 0 个 unknown 项（旺衰评分/救应/制化/岁运应用等）」，读起来像"缺口全清"。
- **修复**：`unknownTotal > 0 ? 'pass' : 'unknown'`（0 个 unknown 在大盘上应视为异常，值得报 unknown/not_applicable），或改成 `'not_applicable'` + 明确文案。

### U5【S3】`source_example: pass` 混用「规则命中」与「原文条件成立」
`gateway/reading-conditions.mjs:350`、`:371`、`:410`、`:433`、`:469`、`:1801`、`:1850`

- 这些 `pass` 的含义是"本盘命中了这条规则的例子/适用条件"，而不是"原文写的成格条件被核验通过"。下游（如 `integratedBazi:974` 的 `checks_unknown` 统计）只看 result，容易把 `pass` 数当成"已核通过数"。
- **修复**：改名为 `rule_applies` / `example_matched`；或给 `checks` 增 `scope:'rule_trigger' | 'condition_verified'` 字段，供汇总层区分。

### U6【S4】「格名按批准卡触发」但仍用 `conditional_guidance`
`gateway/reading-conditions.mjs:403`、`:426`、`:1843`（`status: 'conditional_guidance'`），`:418`/`:441`/`:1871` 已在 limitations 自述「格名按批准卡口径触发（缺口登记）」「在线转录未校勘」

- 与 U1 同源：格名的**证据强度**低于原文取格句，却在 `status` 上与"原文取格"同级。
- **修复**：这类记录用 `status:'pattern_name_from_card'`（或 `conditional_guidance_named_only`），让 `decision-brief` 的 `covered_domains` 与 `claim_checklist` 能区分。

---

## 5. 证据包 16KiB 预算与性能

### P1【S3】每次分页都重算整个 `model()` + 全量 `splitItems()`
`gateway/reading.mjs:176`（`const m=model(...)` 在分页之前）、`:188`（`page(records,...)`）、`gateway/reading-pages.mjs:4-8`（`splitItems` 每次全量 split）

- `readingCall` 每次都先跑完整 `model()`：`paipan` → `legacyCall('wenzhen_analyze')` → `reasoningRecords`（26 条，含 `integratedBazi` 的 8 链重算、2 次 `judgeStrength`）→ 然后才 `page()` 取 2~3 个片段；`page()` 内部又把**所有**记录重新 `JSON.stringify` + 切分。
- **实测（§8 命令 H，`page_size=3` 逐页拉完）**

| view | 记录数 | 片段总数 | 请求次数 | 单页最大响应 | 总耗时 |
|---|---|---|---|---|---|
| `reasoning` | 26 | 108 | **36** | 9,342 B | ≈0.4–0.5 s |
| `evidence_pack` | 96 | 388 | **130** | 9,624 B | ≈1.5–1.7 s |

  即一次证据包导出 = **130 次完整模型重算**，且每次都要重算 388 个片段。
- **修复建议**：① 在进程内按 `(input_sha256, mode, view, question)` 缓存 `m` 与 `splitItems(records)`（identity 已含 `analysis_sha256`，缓存不影响可复算性）；② 或把 `splitItems` 改为按需切片（`total` 只算 `ceil(len/512)`，不物化全部片段）；③ 至少把 `integratedBazi` 的 parts 复用（D4）。

### P2【S3】16KiB 预算被「text + structuredContent」双份吃掉一半，且超限是整页失败而非截断
`gateway/reading.mjs:189`

```js
if (Buffer.byteLength(JSON.stringify({isError:false,content:[...],structuredContent:result})) > 16384) bad('E_RESPONSE_BUDGET');
```

- 关键机制：预算断言统计的对象**把同一份 `result` 序列化了两次**——一次在 `content[0].text`（`JSON.stringify(result)` 之后又作为字符串被外层包裹），一次在 `structuredContent`。**实测（§8 命令 I）**：

  | 量 | 字节 |
  |---|---|
  | 单页 `items`（3 片段） | 3,280 B |
  | `result`（`JSON.stringify(result)`，即真正有用的载荷） | 4,514 B |
  | 被断言的对象（text + structuredContent 双份） | **9,624 B**（= result 的 2.13 倍） |

- 也就是说：**16 KiB 预算的有效额度只有 ≈7.7 KB（16,384 / 2.13 = 7,684 B）**，当前已用 59%；`items` 只要从 3,280 B 长到约 5,500 B（1.7×）就会撞线。触发后是**整个响应报错**（`E_RESPONSE_BUDGET`），不是 `truncated:true`——schema 里 `truncated` 恒为 `false`（`gateway/reading-response.schema.json`），客户端拿不到任何数据，且分页游标也对不上。
- **修复建议**：① 预算断言改为量**一次** `Buffer.byteLength(JSON.stringify(result))`，并与 `16384 / 2` 的显式双份额度比较（或直接量 `items`），不要用"再包一层"的字符串当尺度；② `splitItems` 的 512 改成**按 UTF-8 字节**切（如 384 B/片段），使预算可解析计算；③ 超限时降级为 `page_size=1` 重试而不是抛错；④ 增加一条**最坏 CJK 记录 × page_size=3** 的预算回归（现有测试只覆盖普通盘，且未覆盖 text+structuredContent 双份）。

### P3【S4】单条记录体积分布悬殊
`gateway/reading-conditions.mjs:900-925`

- `reasoning` 合计 49,924 字符；`zhuqiao-timeline` 单条 **8,619（17.3%）**，`bazi-integrated` 4,122（8.3%），`geju-conditions` 1,750（3.5%），`zhuqiao-strength` 1,461（2.9%）。
- `zhuqiao-timeline.steps/years` 每步 12 字段（含 `clashes/xing/hai/he` 四个索引数组 + `heDetails` 明细），12 步 + 10 年 ≈ 22 份同构对象。
- **修复建议**：`years` 只保留 `{year, gz, ganShiShen, zhiShiShen, signal}`，明细放 `detail_available:true` 由后续按需取；或在 `evidence_pack` 里对 `years` 做"仅异常年份"裁剪。这样能同时缓解 P2。

### P4【S4】`geju-conditions` 的 12 条 quote 在同一次响应里出现两份
`gateway/reading-conditions.mjs:780`（`candidates` 带完整 `quote`）与 `gateway/decision-brief.mjs:78`（`condition_candidates` 同样带 `quote`）

- 仅 `reasoning` 视图就多出约 1.75 KB（实测记录 1,750 字符）；`evidence_pack` 里 `observation-geju-conditions`（1,796 B）与 `decision-brief.condition_candidates`（1,554 B）**各带一份同样的 quote**，合计重复约 3.3 KB。
- **修复**：`decision-brief` 只保留 `{no, id, locator, book}` 引用，`quote` 由 `reasoning` 那一份提供；这也顺带解决 D3。

---

## 6. 确定性（locale / 时区 / 随机）

正面结论：`reading-conditions.mjs`、`decision-brief.mjs`、`reading.mjs` 三文件内**无** `Date` / `Date.now` / `Math.random` / `toLocale*` / `Intl.*` / `localeCompare` / `process.env.TZ`（grep 全为空）；所有表为字面量常量；`reading-pages.mjs:2` 的 `stable()` 对对象键排序后再 hash，`pack_sha256` 可复算。`judgeStrength` 为纯函数。**没有发现 locale/时区/随机导致的不确定性。**

以下为非确定性**风险**（不是当前 bug）：

### T1【S3】`ANALYSIS_ID` 未纳入 `data/quotes/geju-conditions.json`
`gateway/reading.mjs:16`

```js
const fileNames=[... 'reading-conditions.mjs','...','../data/classics/qiongtong.json','../data/classics/catalog.json'];
```

- `geju-conditions.json` 是本批新增的数据依赖（`reading-conditions.mjs:758`、`decision-brief.mjs:15` 都读它），但**不在 `fileNames` 里** → 该文件内容变化时 `analysis_sha256` / `identity` **不变**。于是两份内容不同的证据包可能共享同一个 `identity.analysis_sha256`，"同一盘、同一版本"的可追溯承诺在这里断了一环。
- 同类缺口（建议一起补）：`data/rules/01-调候用神-穷通宝鉴-120.json`（`reading-conditions.mjs:492`）、`data/rules/04-干支关系-87条.json`（若按 R1/R3 改造后将成为判定输入）。
- **修复**：把 `geju-conditions.json` 加入 `fileNames`（注意 `ANALYSIS_ID` 会变，需同步 `manifest.sha256` 与相关快照）；加一条测试断言「`readFileSync` 出现在 reading 路径的每个 data 文件都在 `fileNames` 中」。

### T2【S4】同一数据文件两条加载路径，降级时机不同
`gateway/decision-brief.mjs:13-18`（模块 import 期 IIFE，失败 → 永久空数组）与 `gateway/reading-conditions.mjs:755-761`（懒加载 + 模块级缓存 `_GEJU_CONDITIONS`，失败后可重试）

- 文件缺失/损坏时：`decision-brief` 永久静默返回空条件候选，`gejuConditionRecord` 首次失败后下次还能恢复——同进程内两个模块行为不一致，且都**静默**（`catch {}` 无日志/无 caveat）。
- **修复**：统一 loader（见 D3），失败时在记录里写 `data_unavailable` 标记而不是静默空。

### T3【S4】`zhuqiaoTimeline.years` 依赖 timeline 记录 id 的字面格式
`gateway/reading-conditions.mjs:897`

```js
const years = (timeline||[]).filter((x) => /^year-\d{4}$/.test(x.id||'')).map(...)
```

- 若上游 `timingRecords` 把 id 改成 `year-2026-x` 或 `solar-year-2026`，`years` 会**静默变成 `[]`**，`claim_checklist:121` 也随之输出「流年 0 年」而不报错（现有测试恰好断言 10 年，能抓到，但只在合成盘上）。
- **修复**：改为按 `kind==='solar_term_year'` 过滤（`yuanhaiReasoning:123` 已经是这个口径，两处应统一），并加非空断言。

### T4【S4】输出顺序依赖数据文件行序
`gateway/reading-conditions.mjs:778-779`、`gateway/decision-brief.mjs:75-76`

- 候选集合由 `rows.filter(...).slice(0,8)` 决定，**文件插行即改变输出**（见 R10：ZG01 若补进来会挤掉 ZG09）。虽然同版本内确定，但对"同版本可复现"是脆弱的。
- **修复**：切片前按 `no` 升序排序，或在数据里加 `priority` 字段后按它排序。

---

## 7. 修复优先级（建议一次性排期）

| 顺序 | 编号 | 严重度 | 一句话 |
|---|---|---|---|
| 1 | **R1** | S1 | 三刑对称化（+双向穷举测试） |
| 2 | **R2** | S1 | `午未` 化火（+与资产一致性断言） |
| 3 | **U1 / D2** | S1 | 单一 `resolveGejuName`；`pattern_identified` 按格名是否成立给 `pass/unknown`；`claim_checklist` 同步 |
| 4 | **I1** | S1 | `decisionBrief` 加流派门控，与 reasoning 层共用 gate |
| 5 | I2 / I3 | S2 | 格局链门控 + `school` 必填；旺衰域拆流派 |
| 6 | D1 | S2 | 旺衰域去重（删 `:70` push） |
| 7 | U2 | S2 | 透传 `ambiguous/notes/exception/derived` |
| 8 | U3 / R3 / R4 | S2 | 岁运冲刑检查如实拆分；`PUNISH` 统一口径；六破接入或登记 |
| 9 | R10 | S3 | 条件索引 95/104 缺口登记 + 按优先级切片 |
| 10 | P1 / P2 / P3 / P4 | S3–S4 | 缓存 model 与 items；按字节切片；记录瘦身；去重 quote |
| 11 | T1 | S3 | `fileNames` 补 `geju-conditions.json` |
| 12 | 其余 S3/S4 | — | U4/U5/U6、R5/R6/R7/R8、I4/I5、D3/D4、T2/T3/T4 |

> 建议顺序上的理由：1–4 是**会输出错误事实或越权断语**的项，且彼此耦合（U1/D2 必须一起改，否则一处修好另一处仍在误导）；5–8 是口径与隔离问题，需要同步改 `decision-brief` 的展示与 `claim_checklist` 的授权文案；9 以后是质量与成本项。

---

## 8. 复现命令（只读，直接粘到仓库根执行）

**A. 三刑方向不对称（R1）**
```bash
node --input-type=module -e "
import {zhuqiaoTimeline} from './gateway/reading-conditions.mjs';
import {cangGanOf,shiShen,changSheng,GAN,ZHI} from './src/core/derive.js';
const gzOf=z=>GAN[(ZHI.indexOf(z)%2===0)?0:1]+z;          // 甲/乙 + z，保证干支阴阳相配
function mk(g){return g.map(gz=>{const cg=cangGanOf(gz[1]);return {gz,gan:gz[0],zhi:gz[1],cg,cgss:cg.map(s=>shiShen(g[2][0],s)),changSheng:changSheng(g[2][0],gz[1])};});}
const run=(a,b)=>{const c={input:{analysis_school:'all'},facts:{pillars:mk([gzOf(a),'丙子','戊午','庚辰']),
  yun:{dayun:[{startAge:1,endAge:11,gz:gzOf(b),startAt:{y:2020}}]}}};
  const s=zhuqiaoTimeline(c,[])[0].steps[0];
  return 'xing='+JSON.stringify(s.xing)+' hai='+JSON.stringify(s.hai)+' chong='+JSON.stringify(s.clashes);};
for(const [a,b] of [['寅','巳'],['巳','寅'],['巳','申'],['申','巳'],['寅','申'],['申','寅'],
                    ['丑','戌'],['戌','丑'],['戌','未'],['未','戌'],['丑','未'],['未','丑'],
                    ['子','卯'],['卯','子']]) console.log('原局'+a+' 大运'+b+' ->', run(a,b));
"
# 期望（修复后）：6 组非自刑对 × 2 方向，xing 均为 [0]
```

**B. `午未` 化神错项（R2）**
```bash
node --input-type=module -e "
import {zhuqiaoTimeline} from './gateway/reading-conditions.mjs';
import {cangGanOf,shiShen,changSheng} from './src/core/derive.js';
const g=['甲午','丙子','戊午','庚申'];
const mk=gg=>gg.map(gz=>{const cg=cangGanOf(gz[1]);return {gz,gan:gz[0],zhi:gz[1],cg,cgss:cg.map(s=>shiShen(gg[2][0],s)),changSheng:changSheng(gg[2][0],gz[1])};});
const c={input:{analysis_school:'all'},facts:{pillars:mk(g),yun:{dayun:[{startAge:1,endAge:11,gz:'己未',startAt:{y:2020}}]}}};
console.log(zhuqiaoTimeline(c,[])[0].steps[0].heDetails);   // hua 期望 '火'，实际 '土'
"
grep -n '午_未合化火' data/rules/04-干支关系-87条.json     # 资产行 125
```

**C. 条件索引 95 vs 附录 104（R10）**
```bash
awk 'NR>=277' docs/final-delivery/agents/geju-draft.md | grep -oE '^\| (M|ZG|QS|CX|YX|SC)[0-9]{2}' | tr -d '| ' | sort -u > /tmp/apx.txt
node -e "
const d=require('./data/quotes/geju-conditions.json');const fs=require('fs');
const apx=new Set(fs.readFileSync('/tmp/apx.txt','utf8').trim().split('\n'));
const data=new Set(d.conditions.map(c=>c.no));
console.log('附录',apx.size,'数据',data.size,'缺:',[...apx].filter(x=>!data.has(x)).join(' '));"
# 期望输出：附录 104 数据 95 缺: CX15 QS13 QS14 QS15 QS18 QS19 YX16 ZG01 ZG24
```

**D. 格名一处三说（D2）**
```bash
node --input-type=module -e "
import {paipan} from './gateway/paipan.mjs';
import {collectReading} from './gateway/reading-export.mjs';
import {decisionBrief} from './gateway/decision-brief.mjs';
const req={api_version:'wenzhen.paipan.v1',calendar:'solar',birth_datetime:'1984-02-09T10:00:00',time_precision:'second',sex:'male',timezone_offset_minutes:480,longitude:120,true_solar_time:'off',late_zi:'off',jieqi_source:'lunar-js',ref_year:2026};
const recs=collectReading(req,'reasoning').records;
const gc=recs.find(r=>r.id==='geju-conditions');
const b=decisionBrief(paipan(req),recs,{});
const gj=b.domains.find(x=>x.domain==='格局');
console.log('记录格名  :',gc.pattern, gc.candidates.map(c=>c.no).join(','));
console.log('brief 候选:',[...new Set(gj.condition_candidates.map(c=>c.no))].join(','));
console.log('清单文案  :',b.claim_checklist.allowed.filter(x=>x.includes('格局')));
"
# 期望：记录=财格(CX)，brief 候选=SC(伤官)，清单文案=财格
```

**E. 流派隔离破口（I1）**
```bash
node --input-type=module -e "
import {paipan} from './gateway/paipan.mjs';
import {collectReading} from './gateway/reading-export.mjs';
import {decisionBrief} from './gateway/decision-brief.mjs';
import {SYNTHETIC_CASES} from './gateway/synthetic-cases.mjs';
const base=SYNTHETIC_CASES['synthetic-2020-male-001'];
for(const school of ['渊海子平','梁湘润']){
 const req={...base,analysis_school:school};
 const recs=collectReading(req,'reasoning').records;
 const b=decisionBrief(paipan(req),recs,{});
 console.log(school,'| zq records:',recs.filter(r=>r.id.startsWith('zhuqiao')).length,
   '| brief verdicts:',b.school_scoped_verdicts.map(v=>v.school+':'+v.verdict),
   '| allowed:',b.claim_checklist.allowed.filter(x=>x.includes('朱鹊桥')).length);
}"
# 期望（修复后）：zq records 0、verdicts []、allowed 0；当前为 0 / ["朱鹊桥:身弱"] / 2
```

**F. unknown 取格被标 pass（U1）**
```bash
node --input-type=module -e "
import {paipan} from './gateway/paipan.mjs';
import {collectReading} from './gateway/reading-export.mjs';
const req={api_version:'wenzhen.paipan.v1',calendar:'solar',birth_datetime:'1984-01-01T14:00:00',time_precision:'second',sex:'male',timezone_offset_minutes:480,longitude:120,true_solar_time:'off',late_zi:'off',jieqi_source:'lunar-js',ref_year:2026};
const recs=collectReading(req,'reasoning').records;
const zg=recs.find(r=>r.id==='zhenguan-pattern'), gc=recs.find(r=>r.id==='geju-conditions');
console.log(paipan(req).facts.pillars.map(p=>p.gz).join(' '));
console.log('zhenguan:',zg.status, zg.formation.result);
console.log('geju-conditions:',gc.pattern, JSON.stringify(gc.checks[0]));
"
# 期望（修复后）：formation unknown → pattern_identified unknown；当前为 pass
```

**G. ambiguous 透传缺失（U2）**
```bash
node --input-type=module -e "
import {paipan} from './gateway/paipan.mjs';
import {judgeStrength} from './src/read/strength.js';
import {zhuqiaoStrength} from './gateway/reading-conditions.mjs';
import {decisionBrief} from './gateway/decision-brief.mjs';
const req={api_version:'wenzhen.paipan.v1',calendar:'solar',birth_datetime:'1990-03-01T00:00:00',time_precision:'second',sex:'male',timezone_offset_minutes:480,longitude:120,true_solar_time:'off',late_zi:'off',jieqi_source:'lunar-js',ref_year:2026};
const c=paipan(req), r=judgeStrength({pillars:c.facts.pillars});
const rec=zhuqiaoStrength(c,()=>({}))[0];
console.log('ambiguous=',r.ambiguous,'notes=',r.notes);
console.log('记录含 ambiguous 字段?', 'ambiguous' in rec, '| brief 键:',Object.keys(decisionBrief(c,[rec],{}).school_scoped_verdicts[0]).join(','));
"
```

**H. 预算与分页代价（P1/P2）**
```bash
node --input-type=module -e "
import {callTool} from './gateway/product.mjs';
import {SYNTHETIC_CASES} from './gateway/synthetic-cases.mjs';
const base=SYNTHETIC_CASES['synthetic-2020-male-001'];
for(const view of ['reasoning','evidence_pack']){
 let cursor=null,calls=0,max=0,total=0;const t0=Date.now();
 do{const r=callTool('corplay_report',{...base,delivery:{view,page_size:3,...(cursor?{cursor}:{})}});
  max=Math.max(max,Buffer.byteLength(JSON.stringify({isError:false,content:[{type:'text',text:JSON.stringify(r)}],structuredContent:r})));
  total+=r.items.length;cursor=r.pagination.next_cursor;calls++;}while(cursor);
 console.log(view,'请求',calls,'片段',total,'最大响应',max,'B / 16384 B','耗时',Date.now()-t0,'ms');
}"
```

**I. 16 KiB 预算被双份序列化吃掉一半（P2）**
```bash
node --input-type=module -e "
import {callTool} from './gateway/product.mjs';
import {SYNTHETIC_CASES} from './gateway/synthetic-cases.mjs';
const base=SYNTHETIC_CASES['synthetic-2020-male-001'];
let cursor=null,maxR=0,maxW=0,maxItems=0,maxPageItems=0;
do{const r=callTool('corplay_report',{...base,delivery:{view:'evidence_pack',page_size:3,...(cursor?{cursor}:{})}});
 const rb=Buffer.byteLength(JSON.stringify(r));
 const wb=Buffer.byteLength(JSON.stringify({isError:false,content:[{type:'text',text:JSON.stringify(r)}],structuredContent:r}));
 const ib=Buffer.byteLength(JSON.stringify(r.items));
 if(wb>maxW){maxW=wb;maxR=rb;maxPageItems=ib;}
 maxItems=Math.max(maxItems,ib);
 cursor=r.pagination.next_cursor;}while(cursor);
console.log('断言对象',maxW,'B | 单份 result',maxR,'B | 该页 items',maxPageItems,'B | 倍数',(maxW/maxR).toFixed(2));
console.log('有效预算 =',Math.floor(16384/(maxW/maxR)),'B');
"
# 期望：断言对象 9,624 B / 单份 result 4,514 B / items 3,280 B / 倍数 2.13
```

---

## 9. 现有测试的盲区（为什么 S1 全绿）

四项相关测试当前**全部通过**（`geju-conditions` / `zhuqiao-timeline` / `zhuqiao-strength` / `decision-brief`），但：

| 盲区 | 涉及 finding | 建议补的断言 |
|---|---|---|
| `hua` 只断言 `∈ ['木','火','土','金','水']`，任何五行都过 | R2 | `HUA` 与 `data/rules/04` 六合组逐条 `(pair, 化神)` 相等 |
| 三刑只断言 `xingCount===xing.length` 与「≥2 → 二刑」 | R1 | 6 组非自刑对 × 2 方向 + 4 个自刑，共 16 个断言 |
| 没有「渊海子平所选流派下 `school_scoped_verdicts` 必须为空」 | I1 | `analysis_school=渊海子平/梁湘润` → `verdicts==[]`、`allowed` 不含朱鹊桥 |
| 没有「domain 内 evidence id 唯一」 | D1 | `new Set(items.map(i=>i.id)).size === items.length` |
| 没有「`geju-conditions.pattern` 与 `condition_candidates` 前缀一致」 | D2 | 命名一致性断言（读 `condition_candidates` 里非 M 行的 2 字前缀） |
| 没有「取格未成立时 `pattern_identified !== 'pass'`」 | U1 | 构造 `formation.result==='unknown'` 的盘（甲日子/寅月） |
| 没有「`candidates[].book` 受流派门控」 | I2 | `analysis_school=渊海子平` → books ⊆ `['渊海子平']` |
| 只断言 `rows.length >= 90` | R10 | `数据条数 + 已登记排除数 === 附录条数`（须先在 meta 登记排除清单） |
| 无 16 KiB 最坏 CJK 用例 | P2 | 选一条最大记录 + `page_size=3`，断言 `bytes ≤ 16 KiB` 且断言"再增 20% 仍不超" |

---

## 10. 未覆盖 / 需他人复核的项

1. **未逐字复核 `data/quotes/geju-conditions.json` 里 95 条 quote**——`tools/geju-conditions.test.mjs` 已做（我复跑通过），本次不重复。
2. **未审 `TIAOHOU_TABLE`（120 条调候表）内容**：`data/rules/01-调候用神-穷通宝鉴-120.json` 的正确性不在本次范围；代码侧 `tiaohouLookup`（`:717-752`）的查读/降级逻辑本身无问题（表未命中 → `insufficient_evidence`，`checks.table_hit=fail`，不编造）。
3. **未审 `judgeStrength` 三判准是否符合朱鹊桥原文**（既有实现，本次只审它被如何消费）；U2 只主张"`ambiguous` 被吞掉"，不主张判准本身错。
4. **未审上游 `paipan`/`timingRecords` 的时区与节气**（固定 `+08:00` + `lunar-js`），本次确定性结论以此为前提。
5. **`R5`（天干五合）需要取舍**：`controls()` 是"相克方向"的窄口径记录，若产品口径就是"只记克"，则应改文案而非加逻辑——需产品确认。
6. **`R2`（午未化土/火）需专业确认**：库内资产写火，但坊间两说并存。修复前建议由专业审核裁定并在 `data/rules/04` 与代码间建立单一真值，不要各写一套。
7. **`R10` 的 9 条排除是否为有意决定**需提交者确认：若是"无电子本不可校验"的合规过滤，应写进 `meta` 与 `geju-draft.md` §12 的脚注；若非有意，则是导入脚本 bug。

---

*本报告为只读审查产物；除本文件外未改动仓库任何文件。运行时验证均使用 `node --input-type=module -e` 内联脚本，无新增测试文件、无临时文件残留（`/tmp/apx.txt` 为一次性中间产物，已删除）。*
