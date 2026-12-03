# EVIDENCE — 逻辑依据 → 验证用例 → 结果（对照表）

本文件是**验收证据**：每一条核心规则，都能在这里找到「依据（流派/古籍）→ 数据/实现 → 验证用例 → 本机实测结果」。
排版约定：`用例` 列里 `T00xx` 是 [`tests/golden.json`](../tests/golden.json)（站点实机观测 20 例），`E0x` 是 [`tests/edge.json`](../tests/edge.json)（边界集 12 主题 / 33 用例），`xxx.test.mjs N/N` 是模块自测断言数。

- 运行环境：`node v26.0.0` · `darwin arm64`（Apple Silicon）
- 证据生成时间：本次提交的验收运行（数字均为实跑，非估算）
- 判定标准：**退出码 0** 才算通过；失败必带 `文件:行` 或 `用例 id`

---

## 0. 一页速览

| 门槛 | 命令 | 结果 |
|---|---|---|
| 黄金集（默认 `lunar-js`） | `node tests/run.js` | 18/20（仅 T0005/T0010，D3 已知 14 秒口径差） |
| 黄金集（`wz` 站点口径） | `node tests/run.js --source wz` | **20/20** |
| 边界集 | `node tests/run.js --file tests/edge.json` | **33/33**（56 条断言） |
| 模块自测（30 个） | `node src/**/*.test.mjs`、`node bin/**/*.test.mjs`、`node tools/**/*.test.mjs` | **全绿**，合计 5358 条断言（2026-11-11 复跑） |
| 离线三查 | `node tools/verify-offline.js` | **PASS 3/3** |
| 断网实跑 | `sandbox-exec …(deny network*)` | **通过**（黄金集 20/20、边界 33/33、三查 3/3、基准正常） |
| 基准 200 例 | `node tests/bench.js` | 1.3–1.7 ms/例、约 600–760 例/秒（p50 1.2–1.4 ms / p95 ~2.0–2.7 ms，随机器负载浮动） |
| CLI 确定性 | 同输入两次 `--out json` → `cmp` | 逐字节一致 |
| HTML 自包含 | `--out html` → grep 外链特征 | 0 命中（单文件 30,470 字节 ≈ 30 KB） |

---

## 1. 排盘层（年/月/日/时柱、真太阳时、节气）

| # | 规则 | 依据（流派/古籍） | 数据 / 实现 | 验证用例 | 结果（实测值） |
|---|---|---|---|---|---|
| 1 | 24 节气为绝对时刻，1900–2100 | 天文历算（太阳黄经每 15°） | `data/jieqi/jieqi-1900-2100.json`（`tools/build-jieqi.js` 由 `vendor/lunar.js` 生成） | `src/cal/jieqi.test.mjs` 108/108；表值抽检 | 通过。抽检值：1989 大雪 **1989-12-07 11:20:57**、1990 小寒 **1990-01-05 22:33:14**、2024 立春 **16:27:07**、2024 惊蛰 **10:22:45**；前两条与站点逐秒一致 |
| 2 | 年柱以立春换年 | 子平「年以立春」 | `jieqi.isAfterLichun` + `moment.minuteKey` | T0008（16:25→癸卯/乙丑）↔ T0005*（`wz` 16:26→甲辰/丙寅）双向夹逼；E01a/b/c/E01e | 通过。E01c（wz 16:25）= 癸卯/乙丑/戊戌/庚申；E01a（wz 16:27）= 甲辰/丙寅/戊戌/庚申 |
| 3 | 月柱以「节」换月（非中气）＋五虎遁 | 子平月建 | `jieqi.monthZhi` + `gz.monthGZ` | E02a/b/c；E04a | 通过。惊蛰 10:22:45 → E02a（10:21）甲辰/**丙寅**/戊辰/丁巳，E02b（10:22）甲辰/**丁卯**/戊辰/丁巳 |
| 4 | 日柱以子初换日；早晚子时两档 | 子平两说并存（D4） | `core/pillars.js` + `lateZi` | E03a–E03f；T0020/T0021 | 通过。23:00 lateZi=off→**甲戌**、=on→**癸酉**；23:59 on→癸酉、off→甲戌；次日 00:00 off→甲戌（跨日闭合）；22:59 on→癸酉（`applied:false`，特区外不参与） |
| 5 | 时柱五鼠遁 | 子平 | `gz.hourGZ` | E11a/E11b（日干丙→甲午；丁→丙午）；T0022（壬戌） | 通过。E11a = 己巳/丙子/丙寅/**甲午**；E11b = 己巳/丙子/丁卯/**丙午** |
| 6 | 真太阳时＝平太阳时＋均时差 | 天文（地方时） | `input/truesolar.js` + `data/eqtime.json`（366 日表） | E05；T0013 | 通过。E05 新加坡 103.85°E：offset **-4059 s** → 真太阳 **1989-12-31 22:52:21**（跨日回退，日柱 乙丑）；T0013 北京 116.41°E：offset **-1703 s** → **15:59:37** |
| 7 | 经度恰等于标准子午线时整段跳过修正 | **站点产品约定**（D9，非天文规则） | `truesolar.js` 特判 → `steps[].skipped='lng==std'` | E06 | 通过。`offsetSec=0`、`trueSolar=civil`、`steps` 含 `skipped:'lng==std'`、`caveats` 含 D9 说明 |
| 8 | 节气比较按**分钟粒度**（含等号） | **站点口径**（D1） | `moment.minuteKey` | E01e（wz 16:26 对节气 16:26:53）；E02b（10:22 对 10:22:45） | 通过。E01e → 甲辰（已入节后）；E02b → 卯月（已换月） |
| 9 | 节气比较的「框」＝**真太阳时墙钟** | **站点口径**（D2） | `core/pillars.js` 用 `trueSolarAt` 比较 | T0013 | 通过。民用 16:28 本已在立春后，真太阳 15:59:37 → 得 癸卯/乙丑（与站点一致） |

\* T0005 在默认 `lunar-js` 口径下为 癸卯（D3 已知差），在 `wz` 口径下为 甲辰。

### 1.1 D3 双轨口径的可复现样本（同一时刻、两个节气源）

| 用例 | 输入 | 节气源（立春时刻） | 四柱 | 结论 |
|---|---|---|---|---|
| E01d | 2024-02-04 16:26 | `lunar-js`（16:27:07） | 癸卯/乙丑/戊戌/庚申 | 16:26 < 16:27 → 节前 |
| E01e | 2024-02-04 16:26 | `wz`（16:26:53） | 甲辰/丙寅/戊戌/庚申 | 同分钟 → 节后（D1） |

`node bin/bazi.js --date "2024-02-04 16:26" --compare` 会并列两盘并打印差异原因（直接可读，已实跑）。

---

## 2. 派生层（十神/藏干/长生/旬空/纳音/神煞）

下列「实测值」取自同一条盘（`1990-01-01 00:00`，男，120°E，`lunar-js`）＝ T0007 盘：**己巳 / 丙子 / 丙寅 / 戊子**。

| # | 规则 | 依据 | 数据 / 实现 | 验证用例 | 结果（实测值） |
|---|---|---|---|---|---|
| 10 | 十神（同我异我、生我我生） | 子平 | `core/derive.js` | `derive.test.mjs` 63/63 | 通过。年干己=**伤官**、月干丙=**比肩**、日干丙=**元男**、时干戊=**食神** |
| 11 | 地支藏干（本气/中气/余气） | 子平通说 | `data/rules/07-地支藏干默认.json` | `derive.test.mjs` 63/63 | 通过。巳=**丙庚戊**、子=**癸**、寅=**甲丙戊**、子=癸 |
| 12 | 十二长生（阳顺阴逆） | 《三命通会》 | `derive.js` | `derive.test.mjs` 63/63 | 通过。丙对巳=**临官**、丙对子=**胎**、丙对寅=**长生** |
| 13 | 旬空（年柱法/日柱法） | 六十甲子旬 | `derive.kongWang` | `derive.test.mjs` 63/63 | 通过。`{byYear:'戌亥', byDay:'戌亥'}` |
| 14 | 纳音六十甲子 | 《三命通会》 | `derive.js` 表（30 名） | `derive.test.mjs` 63/63 | 通过。**大林木 / 涧下水 / 炉中火 / 霹雳火** |
| 15 | 神煞 78 条查法 | 《渊海子平》《三命通会》 | `data/rules/02-神煞查法-78条.json` + `core/shensha.js` | `shensha.test.mjs` 129/129 | 通过。`byPillar` = 年[天德贵人·德秀贵人·天厨贵人·禄神·亡神] 月[天乙贵人·福星贵人·德秀贵人·元辰·飞刃] 日[福星贵人·德秀贵人·国印贵人·红艳煞·词馆·披麻·劫煞] 时[天乙贵人·福星贵人·德秀贵人·元辰·飞刃] |
| 16 | 神煞多查法并存（D7） | 流派差异 | 同表多条目（`rule` 带变体号） | `shensha.test.mjs` 129/129 | 通过。`detail[].rule/source` 逐条注明起算位与查找位，不单选 |

## 3. 运程层（大运/起运/交运/小运）

| # | 规则 | 依据 | 实现 | 验证用例 | 结果（实测值） |
|---|---|---|---|---|---|
| 17 | 大运顺逆：阳男阴女顺、阴男阳女逆 | 子平 | `core/yun.js` | E09m / E09f | 通过。同一时刻（1990-01-01 00:00，己巳**阴**年）：男命 `backward`、女命 `forward`，**四柱完全相同**（E09f 用 `samePillarsAs` + `directionOppositeOf` 双向断言） |
| 18 | 起运「三天折一年」（一天=四月、一时辰=十天） | 古法 | `yun.js` + `index.prevNextJie()` 把中气归一到「节」 | T0007 盘 | 通过。`daysToJie=24.53`、`age={y:8,m:2,d:3}`、`start=1998-03-04`、`basis:'三天一年'`。秒级与站点存在小时级差异（D5 已声明） |
| 19 | 交运表达形式 | 站点表达 | `yun.jiaoYun` | T0007 盘 | 通过。「起运 逢戊、癸年 立春后26天 交大运」 |
| 20 | 小运从时柱起（童限口径 D12） | 《三命通会·论小运》「童限未交大运，专用此法」 | `yun.xiaoyun` + `xiaoyunMode` | `yun.test.mjs` 63/63 | 通过。默认 `child`：样例盘 A **3 条**（1992 甲寅 / 1993 乙卯 / 1994 丙辰）；`--xiaoyun full` 110 条（1992–2101）；非法值退出码 2 |

## 4. 命盘附加（胎元/胎息/命宫/身宫/人元司令）

| # | 规则 | 依据 | 实现 | 验证用例 | 结果（实测值） |
|---|---|---|---|---|---|
| 21 | 胎元＝月干进一、月支进三 | 《三命通会》 | `core/extras.js` | T0007 盘 | 通过。丙子月 → **丁卯**（纳音 炉中火） |
| 22 | 胎息＝日干五合＋日支六合 | 古法（仅 1 例复核，SOURCES #22 标 UNVERIFIED） | `extras.js` | `extras.test.mjs` 61/61 | 通过。丙寅日 → **辛亥**（钗钏金） |
| 23 | 命宫/身宫（月将加时） | 《三命通会》通行法 | `extras.js` + `status.notes` | `extras.test.mjs` 61/61 | 通过。**命宫 己巳 / 身宫 丁丑**；顺逆系数未被非退化样例区分，已在 `caveats` 标 UNVERIFIED |
| 24 | 人元司令（6 家分日诀） | 子平真诠 / 三命通会 / 渊海子平 / 神峰通考 / 星平会海 / 万育吾 | `data/rules/05-人元司令-6家.json` | T0007 盘；E04 系列 | 通过。子月、节后 24.99 天 → **癸**（`school:'zipingzhenquan'`，`source` 指向 `05…json#1`） |

## 5. 解读层（调候/格局/六亲/古籍）

| # | 规则 | 依据 | 数据 / 实现 | 验证用例 | 结果（实测值） |
|---|---|---|---|---|---|
| 25 | 调候用神 120 格 | 《穷通宝鉴》（栏江网） | `data/rules/01-调候用神-穷通宝鉴-120.json` + `read/tiaohou.js` | `tiaohou.test.mjs` 17/17；T0007 盘 | 通过。丙生子月 → 用神 **壬·戊·己**，`source:'穷通宝鉴·论丙生子月'`，透 **戊·己** |
| 26 | 月令透干取格（四条＋例外），序判据 | 《子平真诠》＋ D6 | `data/rules/06-格局取法规则.json` + `read/geju.js` | `geju.test.mjs` 39/39；T0007 盘 | 通过。丙生子月 → **正官格**，`basis:'order-based'`，path 5 步（日主丙→月令子→藏干癸本气→癸为丙之正官→定正官格） |
| 27 | 建禄 / 羊刃特殊处理 | 《子平真诠》 | 同 `06` | `geju.test.mjs` 39/39 | 通过 |
| 28 | 专旺 / 从弱特殊格 | 子平变格 | 同 `06` | `geju.test.mjs` 39/39 | 通过（开关 + 判据分支） |
| 29 | 十神→六亲（男女两套＋社会） | 子平六亲 | `read/sixkin.js` | `sixkin.test.mjs` 33/33；T0007 盘 | 通过。年干伤官 →（亲属）**奶奶/孙女/外母**、（社会）**下属/晚辈/技术合作者**，每条带 `prov{rule,source,basis}` |
| 30 | 古籍索引键 `论{日干}生{月支}月` | 《穷通宝鉴》分篇体例 | `data/classics/qiongtong.json` + `read/guji.js` | `guji.test.mjs` 21/21；T0007 盘 | 通过。命中 **论丙生子月**，原文「十一月冬至阳生…先壬，戊佐之」，并标注 戊/己 为**透**。无条文时返回 `[]`（不伪造） |

## 6. 渲染层

| # | 规则 | 实现 | 验证用例 | 结果 |
|---|---|---|---|---|
| 31 | JSON 键序固定 | `out/render-json.js` | `render-json.test.mjs` 18/18；CLI 两次输出 `cmp` | 通过（逐字节一致） |
| 32 | TEXT 对齐、80 列内 | `out/render-text.js` | `render-text.test.mjs` 33/33；`--out text` 实跑 | 通过 |
| 33 | HTML 单文件 `<style>` 内联、无外链/CDN/JS | `out/render-html.js` | `render-html.test.mjs` 44/44；`grep -oE 'https?://\|<link\|<script\|src=\|url\('` | 通过。30,470 B（样例盘 A），外链特征 **0** 命中 |

## 7. 出处强制（D10）

| 检查 | 实现 | 证据 |
|---|---|---|
| 规则性结论必须 `prov(value,{rule,source,basis})` | `src/util/prov.js`（缺字段抛 `E_PROV`） | 上表 10–30 的实测值均带 `rule/source/basis`；`chart.prov` 汇总 year/month/day/hour/jieqi/dayBoundary/trueSolar/shensha/relations/yun/extras |
| CLI 可逐条打印 | `bin/bazi.js --explain` | 实跑：text 追加台账段、json 追加顶层 `explain`、html 插入 `<section>`（仍无外链） |

---

## 8. 边界集（`tests/edge.json`）逐主题结果：33/33

12 个主题、33 条用例（双侧边界必须两个探针才能夹逼，故 id 用 `E01a`/`E01b` 形式）：

| 主题 | 用例 | 期望 | 实测 | 结果 |
|---|---|---|---|---|
| E01 立春前后（`wz`） | E01a 16:27 / E01b 16:29 / E01c 16:25 | 甲辰 / 甲辰 / 癸卯 | 同左 | ✅✅✅ |
| E01（顺带证 D3） | E01d 16:26 `lunar-js` / E01e 16:26 `wz` | 癸卯 / 甲辰 | 同左 | ✅✅ |
| E02 惊蛰前后（节气 10:22:45） | E02a 10:21 / E02b 10:22 / E02c 10:23 | 丙寅 / 丁卯 / 丁卯 | 同左 | ✅✅✅ |
| E03 23:00 / 23:59 / 00:00 × lateZi | E03a–E03f | 见 edge.json | 全部一致（含 `applied` 断言） | ✅×6 |
| E04 闰月 2023 闰二月廿五 | E04a / E04b / E04c | 丙辰月·癸卯日 / 乙卯月·癸酉日 / 与 E04a 同盘 | 同左（农历 2023-04-15 ⇄ 公历同日闭合） | ✅✅✅ |
| E05 海外 GMT+8 | E05 新加坡 103.85°E | 己巳/丙子/乙丑/丁亥，真太阳 1989-12-31 22:52:21，offset −4059 | 同左 | ✅ |
| E06 经度恰 120.0 | E06 | 己巳/丙子/丙寅/戊子，offset 0，`lng==std`，caveat 含 D9 | 同左 | ✅ |
| E07 非法日期 | E07a 2024-02-30 / E07b 24:00 | 抛 `E_INVALID_DATE` | 同左 | ✅✅ |
| E08 节气表边界 | E08a 2100-12-31 / E08b 1900-01-01 / E08c 1900-01-07 | 庚申/戊子/丁未/丙午＋`E_BAD_JIEQI` 警告 / 抛 `E_OUT_OF_RANGE` / 己亥/丁丑/庚辰/丙子 | 同左 | ✅✅✅ |
| E09 男女同刻 | E09m / E09f | 四柱相同、方向 `backward`↔`forward` | 同左（跨用例断言） | ✅✅ |
| E10 未知输入 | E10a `sex:'M'` / E10b `jieqiSource:'ziqi'` / E10c `mode:'astro'` | `E_INVALID_SEX` / `E_INVALID_INPUT` / `E_BAD_MODE` | 同左 | ✅✅✅ |
| E11 相邻两天日柱差一位 | E11a / E11b | 丙寅 / 丁卯，日柱序号 +1 | 同左（`dayDelta` 断言） | ✅✅ |
| E12 黑名单月 1953-06 | E12a 06-15 / E12b 06-30 | 癸巳/戊午/丁酉/丙午、癸巳/戊午/壬子/丙午，无警告 | 同左 | ✅✅ |

实测输出尾行：

```
口径 source=lunar-js  file=tests/edge.json  · 边界集 E01–E12（12 个边界主题 / 33 条用例）
──────────────────────────────────────────────────────────────────────────────
33/33 用例通过（56 条断言）
```

**期望值不是「跑一遍抄下来」**：全部 33 条的日柱/月柱另用 `vendor/lunar.js`（第三方 MIT 库，不经本仓库 `src/`）独立复核过——
例如 2023-04-15 日柱 癸卯、1953-06-15 日柱 丁酉、2100-12-31 日柱 丁未、1989-12-31 日柱 乙丑，均与 `Lunar.fromDate(...).getDayInGanZhi()` 一致；
闰月反查 `Lunar.fromYmd(2023, -2, 25) → 2023-04-15` 与引擎的 `lunarToSolar` 一致。

---

## 9. 离线可验证性三查（`tools/verify-offline.js`）实跑原文

```text
$ node tools/verify-offline.js
离线可验证性检查  root=/Users/bigcor/Documents/常规杂项/bazi-offline
node v26.0.0 · 只用 node:fs / node:path 实现（含纯 JS SHA-256，启动自检通过）
──────────────────────────────────────────────────────────────────────────────
[1/3] 网络 API（src, bin）                   PASS  扫描 46 个文件，0 处命中
[2/3] 数据清单（data/manifest.sha256）         PASS  12 个数据文件 / 清单 12 条，0 处问题
[3/3] 确定性 API（src, bin）                  PASS  扫描 46 个文件，0 处命中
──────────────────────────────────────────────────────────────────────────────
结论：PASS（3/3）—— src/bin 无网络依赖、data 清单一致、无时间/随机源
注：静态红线，不是沙箱；拼接出的模块名无法识别。断网实跑见 docs/EVIDENCE.md。
```

三项分别验了什么：

| 检查 | 判定 | 额外自测（负向） |
|---|---|---|
| a) 网络 API | `src`/`bin` 全量 `.js`/`.mjs` 里没有 `http/https/http2/net/tls/dgram/dns/axios/node-fetch/undici/got/…` 的 `require`/`import`，也没有 `fetch(`/`XMLHttpRequest`/`new WebSocket`/`sendBeacon(` | 造了 `src/bad-net.js`（`import https from 'node:https'` + `fetch('http://…')`）→ 检查报 `src/bad-net.js:2`、`:3` 两处命中并退出 1 |
| b) 数据清单 | `data/manifest.sha256` 覆盖 `data` 下每个文件（**不限扩展名**，`.bin` 也算）、哈希逐一一致、无幽灵条目；`--write` 重建 | ① 删掉清单 → 报「清单缺失」；② 改一个字节 → 报「哈希不符」（`e3464320…` vs `0f117a2a…`）；③ 新增文件未入册 → 报「未在册」（塞 `data/blob.bin` 也被抓）；④ 清单里写幽灵路径 → 报「幽灵条目」。清单哈希另用系统 `shasum -a 256` 复核一致 |
| c) 确定性 | `src`/`bin` 里没有 `Date.now()`、无参 `new Date()`、`Math.random()`、`toLocaleString()` 系列 | 造了 `src/bad-det.js` 三行违规 → 全部命中并退出 1；同时造了「注释/字符串里写着 `require('http')`、`fetch(`」的文件 → **不误报** |

实现说明：SHA-256 是工具内自带的纯 JS 实现（不引 `node:crypto`，与运行时「只用四个 `node:` 模块」同一纪律），启动时先跑 3 条已知向量自检。
扫描前先剥离注释与字符串，并用「引号是否落在字符串内部」区分 `import x from 'node:https'` 与 `"文中提到 require('http')"`。

---

## 10. 断网实跑（沙箱禁网）

命令（本机 macOS 26 的 `sandbox-exec` 要求显式 `version`，且 `node` 要绝对路径）：

```bash
NODEBIN="$(command -v node)"
PROFILE='(version 1)(allow default)(deny network*)'

sandbox-exec -p "$PROFILE" "$NODEBIN" tests/run.js --source wz          # 黄金集
sandbox-exec -p "$PROFILE" "$NODEBIN" tests/run.js --file tests/edge.json  # 边界集
sandbox-exec -p "$PROFILE" "$NODEBIN" tools/verify-offline.js           # 三查
sandbox-exec -p "$PROFILE" "$NODEBIN" tests/bench.js                    # 基准
```

先确认沙箱**真的**在禁网（否则这个证据等于没做）：

```text
$ sandbox-exec -p "$PROFILE" "$NODEBIN" -e 'require("node:net").connect(80,"93.184.216.34").on("error",e=>{console.log("网络被拒绝:",e.code);process.exit(0)})'
网络被拒绝: EPERM
```

四条实跑结果（退出码均为 0）：

```text
### 1) 断网 · 黄金集（wz 口径）
$ sandbox-exec -p "(version 1)(allow default)(deny network*)" <node> tests/run.js --source wz
口径 source=wz  file=tests/golden.json  · 黄金集 20 例
…
──────────────────────────────────────────────────────────────────────────────
20/20 用例通过（20 条断言）
退出码=0

### 2) 断网 · 边界集
$ sandbox-exec -p "(version 1)(allow default)(deny network*)" <node> tests/run.js --file tests/edge.json
…
33/33 用例通过（56 条断言）
退出码=0

### 3) 断网 · 离线三查
$ sandbox-exec -p "(version 1)(allow default)(deny network*)" <node> tools/verify-offline.js
…
结论：PASS（3/3）—— src/bin 无网络依赖、data 清单一致、无时间/随机源
退出码=0

### 4) 断网 · 基准
$ sandbox-exec -p "(version 1)(allow default)(deny network*)" <node> tests/bench.js
冷启动（node 启动 + ESM 图 + 本文件）                    27.57 ms
引擎冷加载（缓存击穿后重新 import）                          1.09 ms
首次 cast（读节气表 + 建 201 年索引）                     22.76 ms
批量 200 例（预热 20 例后）                           273.01 ms
单例均值                                           1.36 ms/例
吞吐                                              733 例/秒
min / p50 / p95 / max                     1.00 / 1.26 / 1.98 / 2.89 ms
确定性抽检（同输入两次输出一致）                              20/20
盘面多样性（不同四柱组合数）                              200/200
失败例数                                              0
退出码=0
```

> 任务书写的是 `sandbox-exec -p '(deny network*)'`；本机 `sandbox-exec` 缺 `(version 1)` 会直接报 `no version specified` 而**什么都没跑**（等于假通过），故补 `version` 与 `allow default`，并用上面的 `EPERM` 探测证明禁网生效。Linux 等价物：`unshare -n node tests/run.js --source wz`。

---

## 11. 基准（`tests/bench.js`）

口径：`process.hrtime.bigint()`（单调时钟），不读 `Date.now()`；200 例由固定种子 xorshift32 生成（**不用 `Math.random()`**），覆盖 1901–2099 × 12 月 × 7 个经度 × 男女 × `lateZi` 开关，每 10 例有 1 例走 `wz`。

同机连跑三次（非沙箱）：

| 轮次 | 冷启动 total | 引擎冷加载 | 首次 cast | 200 例总时长 | 均值 | p50 | p95 | max | 吞吐 |
|---|---|---|---|---|---|---|---|---|---|
| run1 | 33.41 ms | 1.10 ms | 20.81 ms | 273.64 ms | 1.37 ms | 1.23 ms | 2.03 ms | 3.23 ms | 731 例/秒 |
| run2 | 28.12 ms | 1.02 ms | 20.04 ms | 270.32 ms | 1.35 ms | 1.22 ms | 1.92 ms | 2.72 ms | 740 例/秒 |
| run3 | 27.69 ms | 0.96 ms | 20.62 ms | 270.64 ms | 1.35 ms | 1.20 ms | 2.06 ms | 2.71 ms | 739 例/秒 |

- **冷启动 ≈ 28 ms**：`process.uptime()` 在模块顶层读一次 —— 含 node 自身启动 + 本文件与 `src/index.js` 整张 ESM 图加载。
- **引擎冷加载 ≈ 1.0 ms**：`import('./src/index.js?cold=1')` 击穿模块缓存再加载一遍，隔离出引擎代码图本身。
- **首次 cast ≈ 20 ms**：首次排盘要读 `data/jieqi/*.json` 并构建 201 年节气索引与规则表，是真冷路径。
- **稳态 ≈ 1.3–1.4 ms/例（≈720–760 例/秒）**，p95 ≈ 2 ms；机器负载高时单次可到 1.66 ms/例（602 例/秒），故只报区间不报单点。200 例盘面多样性 200/200（不是同一柱刷出来的假基准）。
- 确定性抽检：同输入两次 `JSON.stringify(chart)` **20/20 逐字节一致**。

> 机器负载会影响绝对值，换提交比较时请在同一台机器上跑 3 次取中位数。

---

## 12. 与契约 / 口径的偏差（不许悄悄存在）

| # | 偏差 | 为什么 | 影响 / 处置 |
|---|---|---|---|
| 1 | `mode:'pillars'` 未实现（抛 `E_MODE_PILLARS`） | 契约 §3.5 把四柱反查交给 `src/read/anticipate.js`，该模块未交付 | 不做臆造反查；CLI `--mode` 只接受 solar/lunar 并在报错里指明缺哪个模块 |
| 2 | `extras.minggua` / `extras.chengGu` 恒为 `null` | 契约 §3.11 有此二项，但 `data/` 无规则表 | `buildExtras.status.notes` 注明「不臆造」 |
| 3 | 边界集是 **33 条用例**（12 个主题）而非 12 条 | 双侧边界（立春前后、23:00 开/关、表头/表尾）必须两条探针才能夹逼；农历/公历互验也是两条 | `tests/edge.json` 的 `meta.themes` 明确列出 12 个主题；本文件 §8 按主题汇总 |
| 4 | 未知字段被忽略（`latezi` 这类拼写错误会静默用默认值） | 契约未要求严格字段白名单；JSON 前向兼容更常见 | **已知字段的非法值一律抛错**（`E_INVALID_SEX`/`E_INVALID_INPUT`/`E_BAD_MODE`/`E_INVALID_DATE`）；已在 README §4 #12 声明。未改 `src/`（改动会影响集成层传参，属产品决策） |
| 5 | 1900-01-01..01-05 抛 `E_OUT_OF_RANGE`，2100-12-22 之后运程降级为 `null` | 节气表区间 1900–2100 的物理边界：表头之前没有「上一个节」可定月建 | 表头**明确报错**（不臆造）；表尾四柱照算、运程 `null` 并写 `meta.warnings`；E08a/b/c 固化 |
| 6 | 黄金集默认口径 18/20 | D3：`lunar-js` 立春 16:27:07 vs 站点 16:26:53（14 秒，分钟粒度下恰好跨柱） | 默认口径**不许悄悄改**；`--source wz` 20/20；`--compare` 可看差异；两种口径都进验收 |
| 7 | 起运秒级不对齐站点 | D5：只承诺「三天一年」公式与量级（站点自身秒级曾出现 `60分`） | 差异进 `yun.caveats` |
| 8 | 格局判据与「五行能量百分比」流派不同 | D6：拒绝黑箱百分比，改序判据 | 输出 `basis:'order-based'`，README 与 caveats 双声明 |
| 9 | `data/rules/08-断语库…json` 来源于站点前端包 | D8：站点专有精评文本不能进产出；该文件已在 `data/` 中（非本角色可改） | 运行期只用其中 30 条**纳音名**（公版常识，且有内置兜底表），精评文本不进任何输出；README §5 标注「商用发布前应整表替换」 |
| 10 | `data/eqtime.json` 来源为站点前端 `ShiChaXiuZheng` 表 | 均时差是天文常数（366 条），与寿星/常规表同源，不构成独创表达 | README §5 标注「商用发布建议替换为独立天文表」 |

---

## 13. 怎么复现本页全部数字

```bash
cd bazi-offline

# 1) 模块自测（30 个，全部退出码 0）
for f in src/*/*.test.mjs src/*.test.mjs bin/*.test.mjs tools/*.test.mjs; do node "$f" || exit 1; done

# 2) 黄金集两口径
node tests/run.js                # 18/20（仅 T0005/T0010，D3）
node tests/run.js --source wz    # 20/20

# 3) 边界集
node tests/run.js --file tests/edge.json          # 33/33
node tests/run.js --file tests/edge.json --json   # 机器可读

# 4) 离线三查（含清单重建）
node tools/verify-offline.js
node tools/verify-offline.js --write

# 5) 断网实跑
PROFILE='(version 1)(allow default)(deny network*)'
sandbox-exec -p "$PROFILE" "$(command -v node)" tests/run.js --source wz
sandbox-exec -p "$PROFILE" "$(command -v node)" tests/run.js --file tests/edge.json
sandbox-exec -p "$PROFILE" "$(command -v node)" tools/verify-offline.js
sandbox-exec -p "$PROFILE" "$(command -v node)" tests/bench.js

# 6) 基准与确定性
node tests/bench.js
node bin/bazi.js --date "1990-01-01 00:00" --out json > /tmp/a.json
node bin/bazi.js --date "1990-01-01 00:00" --out json > /tmp/b.json
cmp /tmp/a.json /tmp/b.json && echo 逐字节一致
node bin/bazi.js --date "1990-01-01 00:00" --out html | grep -cE 'https?://|<link|<script|src=|url\(' || echo 外链 0 命中
```

模块自测断言数（1.0.x 基线：21 个模块、逐个退出码 0；当前 30 个模块的复跑见本表下方注）：

| 模块 | 断言 | 模块 | 断言 |
|---|---|---|---|
| `cal/gz` | 218/218 | `read/geju` | 39/39 |
| `cal/jieqi` | 108/108 | `read/guji` | 21/21 |
| `cal/lunar` | 51/51 | `read/interpret` | 58/58 |
| `core/derive` | 63/63 | `read/sixkin` | 33/33 |
| `core/extras` | 61/61 | `read/tiaohou` | 17/17 |
| `core/pillars` | 93/93 | `out/render-json` | 18/18 |
| `core/relations` | 53/53 | `out/render-text` | 33/33 |
| `core/shensha` | 129/129 | `out/render-html` | 44/44 |
| `core/yun` | 51/51 | `input/normalize` | 47/47 |
| `index` | 94/94 | `input/truesolar` | 37/37 |
| `bin/bazi` | 101/101 | **合计** | **1369** |

> **2026-11-11 复跑（30 个模块，合计 5,358 条断言）**：相对上表，`core/yun` 51/51 → **63/63**、`input/normalize` 47/47 → **51/51**、`index` 94/94 → **102/102**、`bin/bazi` 101/101 → **102/102**；新增 `out/banned` 905/905、`out/render-brief` 2576/2576、`out/render-final` 114/114、`read/retrieve` 162/162、`read/strength` 24/24、`read/explain-zq` 136/136、`read/relations-zq` 16/16、`util/hanzi` 6/6、`tools/verify-interpretation` 25/25。
>
> 解读包体积（ADR-0005 修正版，样例盘 A）：compact **214,699 字节**、完整包 **366,339 字节**；
> 第一版「所有范围只列入选」曾到 176,443 / 328,083，但制造了 11 个假阴性，故回退（见 ADR-0005）。
