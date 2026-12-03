# CONTRACT — 离线八字引擎 模块契约（施工前冻结）

**所有 agent 必须先读本文件。只写自己负责的文件；不得改动他人目录；不得新增运行时依赖。**

## 0. 全局铁律

1. **零依赖**：运行时不得 `import` 除 `node:fs`/`node:path`/`node:url`/`node:module` 之外的包；不得 `fetch`/`http`/`https`/`net`。
2. **确定性**：不得调用 `Date.now()`、`new Date()`（无参）、`Math.random()`、`toLocaleString()`。所有时间用普通对象 `{y,m,d,h,mi,s}`（m/d 为 1 起）。
3. **数据只读本地**：`data/` 下的 JSON；统一用 `src/util/data.js` 的 `readJson(relPath)`。
4. **每条结论带出处**：凡是由规则/流派/古籍得出的值，必须包一层 `src/util/prov.js` 的 `prov(value, {rule, source, basis})`，输出形如
   `{ value, rule:'SS-天乙贵人', source:'渊海子平·天乙贵人', basis:'以日干查四支' }`。
5. **纯函数优先**：模块不做 IO（除 data 读取）、不写文件、不打印。
6. **每个模块必须自带自测**：在同目录写 `*.test.mjs`，用 `node file.test.mjs` 可独立跑，只验证本模块，**不得 import 尚未存在的他人模块**。
7. **中文注释**；对外文档中文。

## 1. 时间模型

```js
// Moment：民用墙钟，无时区语义
{ y:1990, m:1, d:1, h:0, mi:0, s:0 }
```
- 比较一律用 `minuteKey(m) = y*1e8 + m*1e6 + d*1e4 + h*100 + mi`（**分钟粒度**，这是本站口径，见 docs/DECISIONS.md）。
- 有数值运算时先转 `epochSec(m) = Date.UTC(y,m-1,d,h,mi,s)/1000`（`Date.UTC` 是纯函数，允许）。

## 2. 输入对象（ChartInput）

```js
{
  mode: 'solar' | 'lunar' | 'pillars',
  solar: {y,m,d,h,mi,s} | null,
  lunar: {y,m,d,isLeap,h,mi,s} | null,     // isLeap: 闰月
  pillars: {year,month,day,hour, sex} | null, // 反查
  sex: 'male' | 'female',
  lng: 120.0,                    // 东经为正
  tzOffsetMin: 480,              // UTC+8 = 480
  truesolar: true,
  lateZi: false,                 // 早晚子时：true=23:00-24:00 作当日夜子时
  jieqiSource: 'lunar-js' | 'wz',
  rysl: 'zipingzhenquan'|'sanmingtonghui'|'yuanhaiziping'|'shenfengtongkao'|'xingpinghuihai'|'wanyuwu',
  refYear: 2026,                 // 「今天」用于流年，显式传入，不用 Date.now
  xiaoyunMode: 'child'           // 'child'=童限（到交首步大运那年，默认）| 'full'=旧 110 条；见 DECISIONS D12
}
```

## 3. 模块 API（逐字实现，签名不得改）

### 3.1 `src/cal/jieqi.js`
```js
export const TERMS = ['小寒','大寒','立春',...,'冬至'];            // 24，1 月起
export const JIE = ['立春','惊蛰','清明','立夏','芒种','小暑','立秋','白露','寒露','立冬','大雪','小寒'];
export function loadTable(source='lunar-js'): {meta, years:{[y]:[[name, 'YYYY-MM-DD HH:mm:ss']]}}
export function termAt(moment, source): {prev:{name,at,idx}, next:{name,at,idx}}   // at 为 Moment
export function monthZhi(moment, source): '寅'|'卯'|...   // 节 → 月支
export function isAfterLichun(moment, source): boolean
export function jieqiForDisplay(moment, source): {prev, next} // 人类可读 + 相距天数
```
口径：`moment` 传入**已修正的真太阳时墙钟**（见 docs/DECISIONS.md D2）；比较用 `minuteKey`。

### 3.2 `src/cal/lunar.js`
```js
export function lunarToSolar({y,m,d,isLeap}): {y,m,d}
export function solarToLunar({y,m,d}): {y,m,d,isLeap,cnm,cnd,cnYear}
export function ganzhiDayOfLunarYear(...) // 如不需要可不实现
```
实现用 `vendor/lunar.js`（MIT，本地文件）。

### 3.3 `src/cal/gz.js`
```js
export const GAN, ZHI, SX;
export function gzIndex(gz): number            // 0..59
export function gzOfIndex(i): string
export function yearGZ(year, isAfterLichun): string
export function monthGZ(yearGan, monthZhiIndex): string   // 五虎遁
export function hourGZ(dayGan, hourZhi): string           // 五鼠遁
export function dayGZ(epochDay): string                   // 以 1949-10-01=甲子? 用锚点常量
export function kongWang(gz): string                      // 旬空两字，如 '戌亥'
export function zhiIndex(z), ganIndex(g)
```

### 3.4 `src/input/truesolar.js`
```js
export function toTrueSolar(civil, {lng, tzOffsetMin, truesolar}): {
  civil,            // 原始
  trueSolar,        // 修正后 Moment（truesolar=false 时 === civil）
  offsetSec,        // 总偏移
  steps: [{name:'longitude', deltaSec, note}, {name:'eqtime', deltaSec, note}]
}
```
口径：平太阳时 = 北京时 + 4min×(lng − tzOffsetMin/4)；经度恰等于 `tzOffsetMin/4` 时**跳过全部修正**（本站特判），并在 steps 里写明 `skipped:'lng==std'`；再叠加 `data/eqtime.json` 的均时差。

### 3.5 `src/input/normalize.js`
```js
export function normalize(input): {civil, sex, lng, tzOffsetMin, truesolar, lateZi, jieqiSource, rysl, notes:[]}
```
- `mode:'lunar'` → 调 `lunarToSolar`；`mode:'solar'` 直用；`mode:'pillars'` 交给 `src/read/anticipate.js`（不在此模块做）。
- 校验非法日期（2/30 等）抛 `Error('E_INVALID_DATE')`。

### 3.6 `src/core/pillars.js`
```js
export function buildPillars({civil, trueSolar, sex, lateZi, jieqiSource, tzOffsetMin}): {
  pillars: [ {pos:'year'|'month'|'day'|'hour', gz, gan, zhi} ],
  jieqi: {prev,next},
  dayBoundary: {lateZi, applied:boolean, note},
  caveats: []
}
```
规则：年柱以立春（分钟粒度）；月柱以节；日柱按 `lateZi`（true 时 23:00–24:00 用当日日柱，时柱仍为子）；时柱五鼠遁。

### 3.7 `src/core/derive.js`
```js
export function derive(pillars, opts): {
  ss: string[4],          // 主星（日干=日主/元男/元女）
  cg: string[][],         // 藏干
  cgss: string[][],       // 副星
  changSheng: string[4],  // 星运（日主 × 各支）
  ziZuo: string[4],       // 自坐
  kongWang: {byYear, byDay},
  nayin: string[4],
  counts: {wx:{木:0,...}, yy:{阳:0,阴:0}}
}
```

### 3.8 `src/core/shensha.js`
```js
export function computeShensha({pillars, sex, extraPositions}): {
  byPillar: string[4][],        // 四柱神煞
  byDayun: {gz, list}[] | [],
  detail: {name, pillars:[], rule, source}[]
}
```
规则来自 `data/rules/02-神煞查法-78条.json`（`main` 位置码、`tags`、`sex`、`data`）。位置码：1年干 3日干 7年支 9日支 11大运支 12流年支 13年柱 15日柱 17年纳音…

### 3.9 `src/core/relations.js`
```js
export function computeRelations(pillars, extraGz = []): {
  items: [{kind, pair, positions:[i,j], source}],
  summary: {gan:[], zhi:[]}
}
```
规则来自 `04-干支关系-87条.json`。kind ∈ 六合/三合/半合/三会/暗合/相刑/相冲/相破/相害/天干相冲/天干相克/天干五合。

### 3.10 `src/core/yun.js`
```js
export function buildYun({pillars, sex, birth, jieqi, source}): {
  direction: 'forward'|'backward',
  start: {y,m,d,h,mi,s, basis:'三天一年'|'精确法'},
  jiaoYun: string,
  dayun: [{startAge, endAge, gz, ss, ssZhi}],
  xiaoyun: [{year, gz}],
  caveats: []
}
```

### 3.11 `src/core/extras.js`
```js
export function buildExtras({pillars, civil, lunar, jieqiSource}): {
  taiyuan, taixi, minggong, shenggong,   // 干支 + 纳音
  minggua, chengGu {weight, poem},
  rysl: {value, school, source},          // 人元司令
  jieqiText: string                        // 「出生于大雪后24天12小时…」
}
```

### 3.12 `src/read/geju.js`
```js
export function pickGeju({pillars, rysl, opts}): {
  name, path: string[], basis: 'order-based', rule, source, confidence
}
```
规则来自 `06-格局取法规则.json`；不得引入能量百分比。

### 3.13 `src/read/tiaohou.js`
```js
export function tiaohou(dayGan, monthZhi): {yongshen: string[], source: '穷通宝鉴·论X生Y月', tou: string[], cang: string[]}
```
表来自 `01-调候用神-穷通宝鉴-120.json`。

### 3.14 `src/read/sixkin.js`
```js
export function sixKin(pillars, sex): {kind:'亲属'|'社会', gong, shishen, kin: string[]}[]
```

### 3.15 `src/read/guji.js`
```js
export function matchGuji({pillars, geju}): {book, section, text, hits:[{term, inChart:'透'|'藏'}]}[]
```
条文来自 `data/classics/*.json`（公版原文，自建索引）。**至少实现穷通宝鉴索引键 `论{日干}生{月支}月`**；无条文时返回 `[]`，不得伪造。

### 3.16 `src/read/interpret.js`
```js
export function interpret(chart): {
  geju, tiaohou, relations, sixKin, guji,
  notes: [{text, rule, source, basis}],   // 断语
  order: ['格局','用神','喜忌','十神落宫','大运流年','断语']
}
```

### 3.17 `src/out/render-json.js` / `render-text.js` / `render-html.js`
```js
export function render(chart): string
```
- JSON：`JSON.stringify(chart, null, 2)`，字段顺序固定。
- TEXT：对齐表格，80 列内。
- HTML：**单文件**，内联 `<style>`，无外链、无字体 CDN、无 JS 依赖。

### 3.18 `src/index.js`（集成者写）
```js
export function cast(input): chart   // 编排 §2 → §3 全链路，组装 meta/caveats
```

### 3.19 `bin/bazi.js`（集成者写）
参数见 docs/CLI.md；`--out json|text|html`，默认 text。

## 4. 数据文件约定

| 文件 | 结构 |
|---|---|
| `data/jieqi/jieqi-1900-2100.json` | `{meta, years:{"2024":[["小寒","2024-01-06 04:49:00"],...24]}}` |
| `data/jieqi/overrides-wz.json` | `{meta:{...}, overrides:{"立春@2024":"2024-02-04 16:26:53"}}` |
| `data/eqtime.json` | `{meta, days:{"3-16":{sec,sign,raw}}}` → 修正秒数 = `sec * sign` |
| `data/rules/*.json` | 已就位（8 份） |
| `data/classics/*.json` | `{book, sections:[{key:'论丙生子月', text, source}]}` |

## 5. 自测最低要求（每个 builder）

- 至少 8 条断言，覆盖：正常值、边界、异常。
- 断言写成 `assert(actual === expected, 'msg')`，失败退出码非 0。
- 把关键固化为 `docs/evidence/<module>.md`（3–5 行：验了什么、用哪条数据、结果）。
