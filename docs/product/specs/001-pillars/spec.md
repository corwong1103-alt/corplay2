# Spec 001 · 排盘：输入口径与四柱

> 状态：**as-built**（按现有实现回写）
> 代码：`src/index.js` `cast()`、`src/input/normalize.js`、`src/input/truesolar.js`、
> `src/core/pillars.js`、`src/cal/{jieqi,lunar,gz}.js`
> 文档：`docs/CONTRACT.md` §2/§3.18/§3.19、`docs/DECISIONS.md` D1/D2/D3/D4/D9/D11、`docs/CLI.md`
> 场景编号：`S1-01` … `S1-26`（共 26 条）

## 1. 范围

管「给一个出生时刻 + 性别，拿到四柱和它的时间依据」。

产出：`chart.pillars[0..3]`（年月日时，各含 `pos/gz/gan/zhi`）+ `chart.resolved`
（`civil / trueSolar / offsetSec / steps / lunar / jieqi / dayBoundary / notes`）+ `chart.meta`（`caveats / warnings`）。

不管：大运、神煞、关系、解读（见 spec 002/003）。

## 2. 非目标（现有实现明确没做）

- `mode=pillars`（四柱反查公历）：`src/read/anticipate.js` 未交付，`cast()` 直接抛 `E_MODE_PILLARS`。
- 1899 年及以前、2101 年及以后：节气表与农历表只到 1900–2100，越界抛 `E_OUT_OF_RANGE`。
- 秒级节气比较：D1 只比到分钟，秒不参与。
- 任何网络校时、任何系统时间读取（见 S1-26）。

## 3. User Stories

### User Story 1 - 公历时刻排出四柱 (Priority: P1)

用户说「1990 年 1 月 1 日晚上 11 点，男」，引擎给出四柱，不解释别的。
四柱是下游一切（大运顺逆、神煞、解读包）的唯一输入，所以四柱这一层**不许降级**：
其余模块失败只记 `meta.warnings`，四柱失败直接抛错。

**Why this priority**: 四柱错一位，整份报告全错，且错误不可在后续任何环节被发现。

**Independent Test**:
`node tests/run.js --only T0002` —— 只跑一条黄金用例，看输出是否 `✅`，与解读层无关。

**Acceptance Scenarios**:

1. **S1-01** — Given 黄金用例 T0002（1990-01-01 23:00、男、`truesolar:true`、`lateZi:false`），
   When `node tests/run.js --only T0002`，
   Then 输出含 `✅ T0002  期望 己巳/丙子/丁卯/庚子` 与 `1/1 用例通过（1 条断言）`，退出码 0。

2. **S1-02** — Given 样例盘 A（1993-05-12 02:00、男、不加任何时间开关），
   When `node bin/bazi.js --date "1993-05-12 02:00" --sex male --out text`，
   Then 首行为 `八字排盘 · 癸酉 丁巳 癸巳 癸丑`。

3. **S1-03** — Given 同一入参，When `--out json`，
   Then `pillars` 长度为 4、`pillars[].gz` 依次为 `壬申 / 庚戌 / 癸未 / 癸丑`，
   且 `resolved.civil` 为 `{"y":1993,"m":5,"d":12,"h":2,"mi":0,"s":0}`。

4. **S1-04** — Given 只给 `--date` 不给 `--sex`，When `node bin/bazi.js --date "1993-05-12 02:00"`，
   Then stderr 首行 `参数错误：--sex 必填（male / female）。性别决定大运顺逆，不能默认。`，退出码 **2**。
   （这条挡的是「静默按男命排、整条大运序列反过来」的旧缺陷，见自审 P1-1。）

### User Story 2 - 真太阳时默认关闭 (Priority: P1)

用户给的通常就是「凌晨一点」这种钟点，出生地常不可知。经度一错，时柱可能整根翻。
所以默认**不修正**（D11）；要天文口径得显式 `--truesolar on`。

**Why this priority**: 默认值选错，等于悄悄算错一柱；而这一柱正好决定很多结论。

**Independent Test**:
同一时刻跑 `--truesolar off` 和 `--truesolar on` 两条命令，比时柱。

**Acceptance Scenarios**:

5. **S1-05** — Given 1993-05-12 **01:05**、男、`--lng 113.26`、不加 `--truesolar`，
   When `node bin/bazi.js --date "1993-05-12 01:05" --sex male --lng 113.26 --out text`，
   Then 首行时柱为 `癸丑`（整行 `八字排盘 · 癸酉 丁巳 癸巳 癸丑`）。

6. **S1-06** — Given 同上但加 `--truesolar on`，
   Then 时柱翻成 `壬子`（`八字排盘 · 壬申 庚戌 癸未 壬子`）；
   JSON 里 `resolved.trueSolar` 为 `00:54:27`、`resolved.offsetSec` 为 `-633`。

7. **S1-07** — Given `--truesolar off`（默认），When `--out json`，
   Then `resolved.offsetSec` 为 `0`、`resolved.steps` 只有 1 条且 `skipped` 为 `"truesolar=false"`，
   `meta.caveats` 含 `真太阳时已关闭：civil 直接作为与节气比较的墙钟`。

8. **S1-08** — Given 经度恰为 `120.0`、`--truesolar on`、`--out json`，
   Then `resolved.steps[0].skipped` 为 `"lng==std"` 且 `offsetSec` 为 `0`
   （D9 特判：`lng === tzOffsetMin/4` 时整段跳过修正，这是产品约定不是天文规则）。

### User Story 3 - 节气边界按分钟判定 (Priority: P1)

立春交节那一分钟前后，年月两柱会整个换掉。目标站点（问真）的实测口径是
「出生分钟 ≥ 节气分钟」即算入节后（D1），秒不参与；节气比较拿的是**真太阳时墙钟**（D2）。

**Why this priority**: 边界时刻是唯一会让两柱同时错的输入；秒级比较会得出与站点相反的结果。

**Independent Test**:
`node tests/run.js --file tests/edge.json --only E01a` 与 E01c/E01d/E01e 四条，
只改节气源与一分钟，看四柱是否按 D1/D3 切换。

**Acceptance Scenarios**:

9. **S1-09** — Given 2024-02-04 **16:27**（wz 立春 16:26:53 之后）、`--jieqi-source wz`，
   When `node tests/run.js --file tests/edge.json --only E01a`，
   Then 输出 `✅ E01a   期望 甲辰/丙寅/戊戌/庚申`。

10. **S1-10** — Given 2024-02-04 **16:25**（wz 立春前 2 分）、`--jieqi-source wz`，
    Then `✅ E01c   期望 癸卯/乙丑/戊戌/庚申`（换年柱+月柱，日时柱不动）。

11. **S1-11** — Given 同一时刻 `2024-02-04 16:26`，When 默认源（`lunar-js`，立春 16:27:07），
    Then `✅ E01d   期望 癸卯/乙丑/戊戌/庚申`（节前）；
    When 换 `--jieqi-source wz`，Then `✅ E01e   期望 甲辰/丙寅/戊戌/庚申`（节后）。
    —— 同一分钟、两个口径、两种结果，这是 D3 双轨的可复现样本。

12. **S1-12** — Given 任意盘、`--out json`，
    Then `resolved.jieqi.prev` 与 `.next` 都含 `name`、`at{y,m,d,h,mi,s}`、`atText`，
    且 `meta.caveats` 含 `节气比较按分钟粒度（D1）` 与 `D2：节气比较的框`。

### User Story 4 - 日界与早晚子时 (Priority: P1)

23:00 以后算哪一天，两派不同。默认 `lateZi=false`：23:00 起日柱进次日（D4）；
`--late-zi on`：23:00–24:00 作当日「夜子时」，日柱不变、时柱仍是子。

**Why this priority**: 23:00–24:00 出生的人，日柱会整根不同，而日柱是「我」本身。

**Independent Test**:
`node tests/run.js --file tests/edge.json --only E03a`（及 E03b/E03c/E03d/E03e），
只切 `--late-zi` 一个开关。

**Acceptance Scenarios**:

13. **S1-13** — Given 2023-03-16 **23:00**、`lateZi=false`，
    Then `✅ E03a   期望 癸卯/乙卯/甲戌/甲子`，且 `resolved.dayBoundary.applied` 为 `true`。

14. **S1-14** — Given 同一 23:00、`lateZi=true`，
    Then `✅ E03b   期望 癸卯/乙卯/癸酉/甲子`（日柱退回当日，时柱仍子）。

15. **S1-15** — Given **23:59**，`lateZi=true` → `✅ E03c   期望 癸卯/乙卯/癸酉/甲子`；
    `lateZi=false` → `✅ E03d   期望 癸卯/乙卯/甲戌/甲子`。

16. **S1-16** — Given 次日 **00:00** + `lateZi=false`，
    Then `✅ E03e   期望 癸卯/乙卯/甲戌/甲子`（与 23:00 同柱，跨日闭合）；
    命令行侧等价检查：`node bin/bazi.js --date "1993-05-12 23:30" --sex male --late-zi off` 日柱 `甲申`，
    改 `--late-zi on` 日柱 `癸未`。

### User Story 5 - 农历与闰月入口 (Priority: P2)

用户可以只记得农历生日。入口写成 `lunar:YYYY-MM-DD[:leap] HH:mm`，
引擎换算成公历再排盘，并把换算结果写进 `resolved.civil`。

**Why this priority**: 农历入口只做一次换算，换算错了后面全错；但用的人少于公历入口。

**Independent Test**:
`node bin/bazi.js --date "lunar:2023-02-25:leap 16:28" --sex female --out json`，
看 `resolved.civil` 是否等于 2023-04-15 16:28。

**Acceptance Scenarios**:

17. **S1-17** — Given `lunar:2023-02-25:leap 16:28`、女，
    Then 四柱 `癸卯/丙辰/癸卯/庚申`，`resolved.civil` 为 `2023-04-15 16:28`，
    `resolved.lunar` 含 `isLeap:true` 与 `cnm:"闰二"`。

18. **S1-18** — Given 不存在的闰月 `lunar:2023-03-25:leap`（2023 年闰二月，没有闰三月），
    Then 退出码 **1**，stderr 含 `E_INVALID_DATE` 与 `非法`。

19. **S1-19** — Given 农历入口、`--out json`，
    Then `input.solar` 为 `null`、`input.lunar` 回显用户给的 `{y,m,d,isLeap,h,mi,s}`，
    换算后的公历只出现在 `resolved.civil`（不重复写两处）。

### User Story 6 - 非法输入显式报错，不静默修正 (Priority: P1)

输入不合法就要停下来并说清楚是哪个参数、哪条规则，**不许**自己猜一个值继续算。
参数错退出码 2，运行期数据错退出码 1。

**Why this priority**: 静默修正比报错危险得多——用户拿到的是一份看起来正常、实则错的盘。

**Independent Test**:
五条短命令，分别喂缺性别、2 月 30 日、越界经度、未知参数、非法出口格式。

**Acceptance Scenarios**:

20. **S1-20** — Given `--date "2023-02-30 10:00"`、男，
    Then 退出码 **1**，stderr 首行 `错误：E_INVALID_DATE: solar 日 d=30 必须是 1..28 的整数`
    （2 月按 2023 年的实际天数校验，报出的上界是 28）。

21. **S1-21** — Given `--lng 999` → 退出码 **2**，消息 `--lng 必须是 -180..180 的数字`；
    Given `--out xml` → 退出码 **2**，消息 `--out 只支持 json / text / html / report`；
    Given `--caliber foo` → 退出码 **2**，消息
    `--caliber 只接受 wenzhen / zhuqiao，收到 "foo"（拼错会静默关闭解读层，所以不放行）`
    （HB-01：旧行为不校验、退出 0，等于静默关掉解读）；
    Given 未知参数 `--foo 1` → 退出码 **2**，消息 `未知参数 --foo（--help 看用法）`。
    —— 现状注记：`--out` 实际还接受 `brief` / `final`，但这条错误文案仍只列四个旧格式，
    属文案不精确，不影响校验结果。

22. **S1-22** — Given 直接调库 `cast(input)` 且 `sex:"x"`，
    Then 抛错且信息含 `E_INVALID_SEX: sex=x 只能是 male / female`。

23. **S1-23** — Given 直接调库 `cast({mode:"pillars", ...})`，
    Then 抛错且信息含 `E_MODE_PILLARS: mode=pillars 需先由 src/read/anticipate.js 反查出公历再归一化`。

24. **S1-24** — Given `--date "1899-06-01 12:00"`、男，
    Then 退出码 **1**，stderr 含 `E_OUT_OF_RANGE` 与 `超出 1900–2100 支持范围`；
    对应边界集用例 `E08b` 期望的就是 `ERROR E_OUT_OF_RANGE`。

### User Story 7 - 确定性与黄金集门槛 (Priority: P2)

同一入参，逐字节一致：不读系统时间、不用随机数、不联网。
黄金集（20 例实机观测）用默认节气源时允许 2 例已知差（T0005/T0010，D3 的代价），
换 `wz` 源必须 20/20。

**Why this priority**: 确定性是「可复核」的前提；黄金集是唯一能证明排盘没跑偏的回归网。

**Independent Test**:
跑两遍同一命令比 sha256；再跑 `node tests/run.js | tail -3` 与 `node tests/run.js --source wz | tail -3` 两遍。

**Acceptance Scenarios**:

25. **S1-25** — Given 同一入参，
    When 连续两次 `node bin/bazi.js --date "1993-05-12 02:00" --sex male --out json | shasum -a 256`，
    Then 两个哈希完全相同；且 `meta.refYear` 为 `2026`（引擎冻结年，不是系统年）。

26. **S1-26** — Given 默认 `lunar-js`，When `node tests/run.js`，
    Then `18/20 用例通过（20 条断言），2 失败`，失败恰为 `T0005` 与 `T0010`，
    且末尾提示语含 `D3 已知口径差`；
    When `node tests/run.js --source wz`，Then `20/20 用例通过（20 条断言）`；
    When `node tests/run.js --file tests/edge.json`，Then `33/33 用例通过（56 条断言）`。

## 4. 现状字段表（可观测输出）

`--out json` 时本 spec 负责的字段：

| 路径 | 现状 |
|---|---|
| `meta.engine` / `meta.name` / `meta.version` | `bazi-offline` / `离线八字引擎` / `1.0.0` |
| `meta.refYear` | 默认 `2026`；未显式传入时 `meta.caveats` 追加一条「refYear 未提供」 |
| `meta.caveats` | 字符串数组，去重保序；样例盘 A 共 22 条（含 D1/D2/D3/D5/D6 声明） |
| `meta.warnings` | 仅可选模块降级时非空；样例盘 A 为 `[]` |
| `input.mode` | `solar` / `lunar` 回显；`input.caliber` 缺省为 `null`，只接受 `wenzhen` / `zhuqiao`（其他值退出码 2） |
| `resolved.civil` | 用户给的公历（农历入口为换算结果） |
| `resolved.trueSolar` | 关=与 civil 相同；开=修正后的墙钟 |
| `resolved.offsetSec` | 关=`0`；开=经度+均时差合计秒数（样例 A 关时为 0） |
| `resolved.steps` | 修正步骤数组，每步带 `prov`；关闭或 `lng==std` 时只有 1 条 `skipped` |
| `resolved.jieqi.prev/next` | `{name, at, idx, atText}` |
| `resolved.dayBoundary` | `{lateZi, applied, note}` |
| `pillars[].pos/gz/gan/zhi` | 四柱本体 |

## 5. 已知边界（口径代价，不是缺陷）

- **D1 的代价**：wz 立春为 16:26:53，但分钟粒度下 16:26:00 就算入节后，
  即 16:26:00–16:26:53 出生的 53 秒窗口会被判早于真实交节。这是站点口径，照做。
- **D2 的代价**：物理上不严谨（真太阳时是地方时，节气是绝对时刻），但这是目标站点的做法。
- **D3 的代价**：默认 `lunar-js` 下 T0005/T0010 各差一柱；改 `wz` 可对齐，但 `wz` 只覆盖已实测时刻。
- **D5**：起运只承诺公式与量级，秒级与站点有小时级差（见 spec 002）。

## 6. 隐性行为登记（HB-03）

> 来源：`docs/product/specs/HIDDEN-BEHAVIOR.md` 的 HB-03。每条固定写四段：
> 现象 → 原因 → 影响 → 是否改。本层原则是**规格跟着实现走**，这里记的是现状，不是期望。
> 本节不新增 `S1-xx` 场景，避免改动全仓的场景计数（见 spec 005 S5-18）。

### HB-03 `refYear` 的「未提供」caveat 在 CLI 路径下永远不可达

- **现象**：`cast()` 在 `input.refYear` 不是整数时取引擎冻结年 `DEFAULT_REF_YEAR = 2026`，
  并向 `meta.caveats` 追加一条 `refYear 未提供：取引擎冻结年 2026（不用系统时间，保证确定性）`。
  但 CLI 的 `parseArgv` 在没给 `--ref-year` 时也先把值填成 `2026` 再传给 `cast()`，
  所以 CLI 路径下 `cast()` 收到的 `refYear` 永远是整数，这条 caveat **不会出现**。
  实跑（样例盘 A）：`--out json` 里该 caveat **0 条**；直接调库 `cast()` 且不传 `refYear` 时 **1 条**。
- **原因**：caveat 的判据是「调用方传进来的 `input.refYear` 是不是整数」，
  而 CLI 在进 `cast()` 之前就把默认值填成了显式值。
  `chart.input.refYear` 回显的又是**解析后**的值（恒 `2026`），
  所以从输出上无法反推用户到底有没有给过；`--ref-year` 本身校验 1900–2100（越界退出码 2）。
- **影响**：对 CLI 用户**没有功能影响**——默认值本来就是显式写出的 2026，也不读系统时间。
  真正的影响只有一条：库调用者看到的 `meta.caveats` 比 CLI 用户多一项。
  只看 JSON 的人容易误以为「CLI 也会声明自己用了默认年」。
- **是否改**：**不改**。给 CLI 补打这条等于把「显式默认值」说成「缺省」，反而误导。
  规格口径定为：**CLI 恒有 `refYear`（默认 `2026`，可用 `--ref-year` 覆盖），
  因此「refYear 未提供」这条 caveat 只在直接调库时出现**。

复现（逐条可执行）：

```bash
# CLI 路径：0 条
node bin/bazi.js --date "1993-05-12 02:00" --sex male --out json | grep -c "refYear 未提供"

# 库调用路径：1 条
node -e 'import("./src/index.js").then(({cast})=>{const c=cast({mode:"solar",solar:{y:1993,m:5,d:12,h:2,mi:0,s:0},sex:"male"});console.log(c.meta.caveats.filter(x=>x.includes("refYear 未提供")))})'
```
