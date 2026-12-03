# Spec 002 · 盘面派生：大运、神煞、关系、格局、出处

> 状态：**as-built**
> 代码：`src/core/{yun,shensha,relations,extras,derive}.js`、`src/read/{interpret,strength,fortune}.js`、
> `src/index.js` 第 4–16 步
> 文档：`docs/DECISIONS.md` D5/D6/D7/D10、`docs/CONTRACT.md` §3.6–§3.12
> 场景编号：`S2-01` … `S2-22`（共 22 条）

## 1. 范围

四柱排好之后、写人话之前，盘面上还长着这些**可观测的派生结果**：

| 区块 | 字段 | 现状 |
|---|---|---|
| 大运 | `chart.yun.direction / start / jiaoYun / dayun / xiaoyun / caveats` | 12 步 + 小运 3 条（默认童限，D12）；`--xiaoyun full` 为 110 条 |
| 神煞 | `chart.shensha.byPillar / byDayun / byLiunian / detail` | 样例 A 命中 50 条 |
| 关系 | `chart.relations.items / summary` | 样例 A 四柱内 4 条 |
| 附加 | `chart.extras.*` | 胎元/胎息/命宫/身宫/人元司令 |
| 解读 | `chart.reading.geju / tiaohou / relations / sixKin / order` | 格局 + 调候 + 六亲落宫 |
| 出处 | `chart.prov.*` | 11 类，`--explain` 摊平成 129 行 |

不管：检索与解读包（spec 003）、七项验收（spec 004）。

## 2. 非目标

- 起运「逐秒对齐站点」：D5 明确只承诺折算公式与量级。
- 格局用五行能量百分比选强：D6 明确改为序判据（`basis:"order-based"`）。
- 神煞单选某一查法：D7 明确多查法并存、全部输出。
- 命卦 / 秤骨（`minggua` / `chengGu`）：无本地规则表，输出 `null`，不臆造。

## 3. User Stories

### User Story 1 - 大运顺逆与起运 (Priority: P1)

同一个人、同一个八字，性别不同，大运要**反过来走**。起运按「出生到最近节气（节）的天数」
三天折一年折算（D5）。用户看到的是「1-11 岁走辛亥」这种年龄区间 + 干支 + 十神。

**Why this priority**: 大运方向错一次，往后七十年的每一步都反了，且报告读起来完全自洽——最难被发现的那类错。

**Independent Test**:
`node tests/run.js --file tests/edge.json`（全量 33 例）：
其中 E09m/E09f 是同一时刻的男女两条，四柱必须相同、方向必须相反
（用例里带 `samePillarsAs` / `directionOppositeOf` 跨用例断言，所以这两条必须一起跑）。

**Acceptance Scenarios**:

1. **S2-01** — Given 1990-01-01 00:00、`truesolar:true`、男，
   When `node tests/run.js --file tests/edge.json --only E09m`，
   Then 输出 `✅ E09m   期望 己巳/丙子/丙寅/戊子`，且用例断言 `yun.direction === "backward"` 通过
   （己巳阴年 → 阴男逆排）。

2. **S2-02** — Given 同刻女命，When `node tests/run.js --file tests/edge.json`
   （E09f 的两条断言是跨用例比对，必须与 E09m 一起跑；单独 `--only E09f` 会因缺 E09m 而报错），
   Then 输出 `✅ E09f   期望 己巳/丙子/丙寅/戊子`，且跨用例断言「四柱与 E09m 相同」「方向与 E09m 相反」通过
   （阴女顺排 `forward`），全量 `33/33 用例通过（56 条断言）`，退出码 0。

3. **S2-03** — Given 样例盘 A、`--caliber zhuqiao`、`--out json`，
   Then `yun.direction` 为 `"forward"`；`yun.start` 含
   `{"y":1994,"m":4,"d":23,"h":2,"basis":"三天一年","daysToJie":4.41,"jieqi":{"name":"立冬"}}`
   （`daysToJie` 是到「立冬」的真实天数；`src/index.js` 的 `prevNextJie()` 先把「中气」归一到相邻的「节」，
   所以起运吃的是真实天数而不是平均节气间距。上面是 `yun.start` 的子集，另有 `age:{y:1,m:5,d:20}` 与 `jieqi.at`）。

4. **S2-04** — Given 同一入参、女命，
   Then `yun.direction` 为 `"backward"`，`yun.start.y` 为 `2001`，
   `daysToJie` 为 `25.71`、对应节为 `寒露`（逆排数的是「出生前」的节）。

5. **S2-05** — Given 样例盘 A，When `--caliber zhuqiao --out text`，
   Then 输出含 `运程    起运 逢甲、己年 清明后14天 交大运 · 顺行 · 三天一年`，
   `大运` 段含 `1-11` 与 `辛亥`；JSON 里 `yun.dayun.length` 为 `12`，
   `yun.dayun[0]` 含 `{"startAge":1,"endAge":11,"gz":"辛亥","ss":"偏印","ssZhi":"劫财","startAt":{…}}`。

6. **S2-06** — Given 任意盘、`--out json`，
   Then `meta.caveats` 同时含这四条与起运/交运有关的声明：
   `起运按三天折一年粗略法`、`大运岁数按起运年数取整给整岁区间`、
   `交运文本「逢X、Y年」`、`交运「节气后N天」由出生侧节气按平均节气间距外推`。
   （D5 的代价必须写在输出里，不许静默。）

### User Story 2 - 神煞多查法并存 (Priority: P1)

同一个神煞（天乙贵人 / 驿马 / 空亡 / 华盖 / 桃花）站点有两种起算位。
引擎两种都算、都输出，并在 `detail` 里注明用的是哪一法（D7）。

**Why this priority**: 单选一种会让不同流派的用户觉得「算错了」；全给才是可核对的。

**Independent Test**:
`--out json` 数 `shensha.detail.length`、看每柱 `pillars[].shensha` 是否非空。

**Acceptance Scenarios**:

7. **S2-07** — Given 样例盘 A、`--out json`，
   Then `shensha.detail.length` 为 `50`，`shensha.byPillar` 四个长度依次为 `5 / 2 / 5 / 4`，
   且 `pillars[i].shensha` 与 `shensha.byPillar[i]` 一致（同一份数据挂到柱上）。

8. **S2-08** — Given 同一入参、`--out text`，
   Then `神煞` 行含 `太极贵人`、`国印贵人`、`红艳煞`、`劫煞`、`空亡`、`丧门` 中的至少 5 个，
   且每柱神煞按柱位分行显示（不是把四柱合成一坨）。

9. **S2-09** — Given 同一入参、`--caliber zhuqiao`，
   Then `shensha.byDayun` 有 12 个键（`0`…`11`，对应 12 步大运），
   `shensha.byLiunian` 只有 `0` 一个键（只有 `refYear` 那一年），
   两者都不为空对象——即大运/流年槽位也参与了查法。

10. **S2-10** — Given `--explain` 或直接读 `chart.prov.shensha`，
    Then `prov.shensha.value` 为 `"50 条"`，`basis` 含
    `同一神煞多查法并存（D7），全部输出`，`rule` 为 `SS-神煞（78 条查法）`。

### User Story 3 - 干支关系 (Priority: P2)

四柱之间的三合 / 三会 / 三刑 / 相冲 / 相破 / 相害，逐组比对，成局后抑制碎关系。
每条关系都要能指回 `04-干支关系-87条.json` 的第几条。

**Why this priority**: 关系是「什么时候发生事」的主要线索；但它是解释素材，不是排盘本体，故 P2。

**Independent Test**:
`--out json` 看 `relations.items` 的 `kind/pair/positions/source` 四件套。

**Acceptance Scenarios**:

11. **S2-11** — Given 样例盘 A、`--out json`，
    Then `relations.items.length` 为 `4`，`kind` 依次为 `三会 / 相刑 / 相冲 / 相破`，
    `summary.zhi` 为 `["三会","相刑","相冲","相破"]`，`summary.gan` 为 `[]`（本例天干无合冲）。

12. **S2-12** — Given 同一入参，Then 每条 `items[]` 都含
    `source`（形如 `04-干支关系-87条.json#56·地支三会·地支拱三会局（申_戌拱会酉）`）、
    `id`（表条目号）、`labels`（如 `["年支","月支"]`）与 `prov{rule,source,basis}`。

13. **S2-13** — Given 同一入参、`--out text`，
    Then `解读 → 关系` 段逐条打印，每条形如
    `三会 申戌（年柱·月柱） · 04-干支关系-87条.json#56·地支三会·地支拱三会局（申_戌拱会酉）`，
    且三刑条目为 `相刑 丑戌未（月柱·日柱·时柱）`。

### User Story 4 - 附加盘：胎元、胎息、命宫、身宫、人元司令 (Priority: P3)

这四样是排盘报告里的固定栏目，用户会对照别家软件核。
本地有规则的（胎元/胎息/命宫/身宫/司令）算出来；本地**没有**规则的（命卦/秤骨）输出 `null`，
并在 `caveats` 里写明「无本地规则表，未实现（不臆造）」。

**Why this priority**: 少一个栏目用户会以为漏了；但算错了比空着更糟，所以没规则的宁可空。

**Independent Test**:
`--out json` 读 `extras`，逐个字段核对；再读 `caveats` 第 20 条。

**Acceptance Scenarios**:

14. **S2-14** — Given 样例盘 A、`--out json`，
    Then `extras.taiyuan` 为 `{"gz":"辛丑","nayin":"壁上土"}`、`taixi` 为 `{"gz":"戊午","nayin":"天上火"}`、
    `minggong` 为 `{"gz":"丙午","nayin":"天河水"}`、`shenggong` 为 `{"gz":"壬寅","nayin":"金箔金"}`。

15. **S2-15** — Given 同一入参，
    Then `extras.minggua` 与 `extras.chengGu` **均为 `null`**（不是空字符串、不是 `{}`），
    且 `meta.caveats` 含 `契约 §3.11 的 minggua / chengGu 无本地规则表，未实现（不臆造）`。

16. **S2-16** — Given 同一入参，
    Then `extras.rysl.value` 为 `"戊"`、`extras.rysl.school` 为 `"zipingzhenquan"`、
    `extras.rysl.daysAfterJie` 为 `25.8`；文本输出 `司令    戊 · zipingzhenquan`。

### User Story 5 - 格局与调候：序判据，不做能量评分 (Priority: P1)

站点用会员黑箱的「五行能量百分比」挑格局。本项目改成**可解释的排序判据**
（透干>藏干、本气>中气>余气，D6），并把这条口径差写进 `caveats` 和 `basis`。
调候只给穷通宝鉴的用神，不做力量评分。

**Why this priority**: 这是全链路唯一**主动不对齐**站点的地方；如果规格里不写清楚，后来的人会当成 bug 去「修」。

**Independent Test**:
`--out json` 读 `reading.geju`（含 `path` 逐步路径与 `basis`）与 `reading.tiaohou`；
再确认 `caveats` 有 D6 声明。

**Acceptance Scenarios**:

17. **S2-17** — Given 样例盘 A、`--caliber zhuqiao`、`--out json`，
    Then `reading.geju.name` 为 `"正官格"`、`confidence` 为 `0.6`、`basis` 为 `"order-based"`、
    `rule` 为 `"GJ-4"`，`path` 为 6 步可读推导（`日主癸，月令戌` → … → `定正官格`）。

18. **S2-18** — Given 同一入参，
    Then `reading.tiaohou.yongshen` 为 `["辛","甲","壬","癸"]`，
    `source` 为 `"穷通宝鉴·论癸生戌月"`，`tou` 为 `["壬","癸"]`，`cang` 为 `["辛"]`。

19. **S2-19** — Given 同一入参、`--out text`，
    Then `解读` 段含 `格局  正官格`、`判据  order-based · GJ-4 · 格局取法规则·（四）月令的藏干都不透`、
    `用神  辛 甲 壬 癸（穷通宝鉴·论癸生戌月）`。

20. **S2-20** — Given 任意盘、`--out json`，
    Then `meta.caveats` 含以 `D6：格局按「透干>藏干、本气>中气>余气」序判据（order-based）` 开头的一条，
    且 `reading.geju.basis` 必须为 `"order-based"`（不许出现百分比字段）。

### User Story 6 - 出处台账：每条结论都能追 (Priority: P2)

规则性结论一律 `prov()` 包装（D10），`--explain` 把整棵 chart 里的 `rule/source/basis`
摊平成一张台账，编号打印。缺字段直接抛 `E_PROV`。

**Why this priority**: 「这条结论哪来的」是命理产品的基本可信度；但它是辅助信息，不影响排盘，故 P2。

**Independent Test**:
`--out json` 数 `prov` 的键；`--explain` 看末尾「共 N 条结论带出处」。

**Acceptance Scenarios**:

21. **S2-21** — Given 样例盘 A、`--out json`，
    Then `prov` 恰好含这 11 个键：
    `year, month, day, hour, jieqi, dayBoundary, trueSolar, shensha, relations, yun, extras`。

22. **S2-22** — Given 同一入参、`--out text --explain`，
    Then 末尾出现 `共 129 条结论带出处`，且加 `--explain` 前的首行（四柱标题）与加之后完全相同
    （`八字排盘 · 癸酉 丁巳 癸巳 癸丑`）——`--explain` 只补充依据，不改变排盘。

## 4. 现状取值表（样例盘 A，便于对照）

| 字段 | 值 |
|---|---|
| `yun.direction` | `forward` |
| `yun.start` | 1994-04-23 02:00，`basis:"三天一年"`，`daysToJie:4.41`，节 `立冬` |
| `yun.jiaoYun` | `逢甲、己年 清明后14天 交大运` |
| `yun.dayun[0]` | `1-11 岁 / 辛亥 / 偏印（干）/ 劫财（支）` |
| `yun.xiaoyun` | 默认 **3 条**（D12 童限：1992 甲寅 / 1993 乙卯 / 1994 丙辰）；`--xiaoyun full` 为 110 条（1992–2101） |
| `shensha.detail` | 50 条 |
| `relations.items` | 4 条：三会 申戌 / 相刑 丑戌未 / 相冲 丑未 / 相破 戌未 |
| `extras` | 辛丑 壁上土 · 戊午 天上火 · 丙午 天河水 · 壬寅 金箔金 |
| `reading.geju` | 正官格 / 0.6 / order-based / GJ-4 |
| `reading.tiaohou` | 辛 甲 壬 癸（穷通宝鉴·论癸生戌月） |
| `reading.order` | `格局,用神,喜忌,十神落宫,大运流年,断语` |
| `reading.sixKin` | 30 条（干/藏干分别落宫，故同宫同十神可重复出现，`from` 不同） |
| `prov` | 11 类 |

## 5. 顺带说明为什么 `--caliber zhuqiao` 是开关

不带 `--caliber zhuqiao` 时：`reading.strength` 为 `null`、`reading.fortune` 为 `null`、
`reading.brief` 为 `null`（见 S3-01）。格局/调候仍会算（它们不依赖旺弱），但旺弱、大运吉凶、
流年吉凶、解读包**全部不产出**。这是现状，不是权限控制。

## 6. 隐性行为登记（HB-12 / HB-13）

> 来源：`docs/product/specs/HIDDEN-BEHAVIOR.md` 的 HB-12、HB-13。
> 每条固定写四段：现象 → 原因 → 影响 → 是否改。
> 本节不新增 `S2-xx` 场景，避免改动全仓的场景计数（见 spec 005 S5-18）。

### HB-12 `--explain` 只认「同时有 rule 与 source」的节点，条数是剪枝后的结果

- **现象**：`explainRows()` 深度遍历整棵 chart，命中
  `if (node.rule && node.source)` 就记一条并**停止下钻**（`return`）：
  1. `rule` 与 `source` **都有** → 记一条，其子树里的依据**不再单独列出**；
  2. 只有 `rule`、没有 `source` → 当普通对象继续下钻；
  3. 两者都没有 → 当普通对象继续下钻。
  因此「共 N 条结论带出处」里的 N 是**剪枝后剩下的带出处节点数**，
  不是「依据总数」，也不等于 `prov` 台账键数。样例盘 A 实跑为 **129 条**。
- **原因**：没有给 prov 包装对象打类型标记，只能靠「形状」（同时有 `rule` 与 `source`）
  识别它是不是一条结论；识别到就当成叶子，避免重复计数，
  代价是子树被整体折叠。
- **影响**：`--explain` 的行数**换一张盘就会变**，不能当指标横向比较；
  想看子树里的具体出处，得直接读 `--out json` 的 `prov` 段。
  对排盘本身没有任何影响（S2-22 已锁「加不加 `--explain` 首行完全相同」）。
- **是否改**：**不改**。改成「继续下钻」会把同一结论的多个出处重复计数，
  台账反而更难读；文档写清剪枝规则即可。**规格口径：`--explain` 的行数 =
  剪枝后剩下的带出处节点数，样例盘 A 为 129，不是一个固定值。**

复现：

```bash
node bin/bazi.js --date "1993-05-12 02:00" --sex male --out text --explain | tail -2
# → 共 129 条结论带出处

node bin/bazi.js --date "1993-05-12 02:00" --sex male --out json --explain \
  | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).explain.length))'
# → 129（与文本口径同源）
```

### HB-13 `xiaoyun` 默认只排童限（D12），`--xiaoyun full` 保留 110 条

- **原现象**：`buildYun()` 的核心循环上界写死 `110`，小运从出生年一直排到 110 岁
  （样例盘 A 110 条：1992 甲寅 … 2101 癸卯），CLI 没有任何截断开关。
- **现状（已修）**：`xiaoyunMode` 两档（D12，依据《三命通会·论小运》
  「童限未交大运，专用此法」）：
  - **`child`（默认）**：条数 = `max(1, 首步大运 startAt.y − 出生年 + 1)`，
    即「出生年到交首运年（含）」；样例盘 A = **3 条**：1992 甲寅 / 1993 乙卯 / 1994 丙辰。
    `prov.yun.xiaoyun` 文案为 `自 癸丑 起 顺排 3 步（童限，至交首运年止）`。
  - **`full`**：保留旧行为，110 条（1992–2101），CLI `--xiaoyun full`，
    文案 `自 癸丑 起 顺排 110 步（full）`。
  - 非 `child` / `full` 的值直接报错：退出码 **2**，消息
    `参数错误：--xiaoyun 只接受 child / full，收到 "foo"（童限口径是默认，别写错）`。
  - `--out text` 把小运打成一行（默认 3 条全显示；110 条时取前 8 条）。
- **原因（原）**：小运本是「起运前逐年补位」的干支，旧实现排满 110 岁属口径误用（D12）。
- **影响**：默认 JSON 体量显著变小（单 `yun.xiaoyun` 从 110 个对象降到 3 个）；
  想看长跨度的人必须显式 `--xiaoyun full`。不影响四柱、大运与解读。
- **是否改**：**已修（Unreleased，v1.2.1 之后）**。口径依据：`docs/DECISIONS.md` D12；
  索引/体积政策另见 `docs/adr/0005-解读包索引策略.md`。

复现：

```bash
node -e 'import("./src/index.js").then(({cast})=>{const c=cast({mode:"solar",solar:{y:1993,m:5,d:12,h:2,mi:0,s:0},sex:"male"});console.log(c.yun.xiaoyun.length, JSON.stringify(c.yun.xiaoyun), c.prov.yun.xiaoyun.value)})'
# → 3 [{"year":1992,"gz":"甲寅"},{"year":1993,"gz":"乙卯"},{"year":1994,"gz":"丙辰"}] 自 癸丑 起 顺排 3 步（童限，至交首运年止）

node bin/bazi.js --date "1993-05-12 02:00" --sex male --xiaoyun full --out json \
  | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const j=JSON.parse(s);console.log(j.yun.xiaoyun.length, j.prov.yun.xiaoyun.value)})'
# → 110 自 癸丑 起 顺排 110 步（full）

node bin/bazi.js --date "1993-05-12 02:00" --sex male --xiaoyun foo --out json
# → 退出码 2，参数错误：--xiaoyun 只接受 child / full，收到 "foo"（童限口径是默认，别写错）
```
