# Corplay 本地研究版

从明确的 Git 提交构建并运行本地 MCP stdio、CLI、Skill 和可选回环 Web。GitHub 保存源码、规则目录、测试证据与交接。当前工程状态为 PARTIAL。

## 安装与验证

使用校验过的 Node 22.23.5。检出所需的完整提交 SHA 后，从仓库根目录执行：

```sh
bash tools/test-local.sh
node tools/install-local.mjs --prefix /absolute/new/corplay-prefix
node tools/doctor-local.mjs --prefix /absolute/new/corplay-prefix
```

更新时选新的前缀安装，旧版继续作为回滚目标。分别运行诊断后，由用户在所用客户端选定启动路径。基础运行时无需网络依赖。紫微依赖可在安装时按锁文件预装，问事及知识工具按运行环境自动发现。按安装说明运行 `corplay serve` 访问回环 Web，或用 CLI 与 MCP 保持纯终端流程。[安装及研究功能](INSTALL_FOR_AGENT.md)

八字四个既有工具默认可用。研究能力包括范围受限的紫微排盘、双盘对照、问事起课和本地元数据检索。传统规则与计算事实分别呈现，审核缺口以明确状态返回。[当前范围与证据](CORPLAY-MANIFEST.json)

历史 V8 安装身份、云端测试记录及旧运行时文件仍可查阅。[历史候选](docs/wz-master/CORPLAY-V8-CANDIDATE.json) · [回滚](docs/backup/ROLLBACK.md)

<details><summary>原八字引擎说明与历史产品文档（旧产品名不是当前入口）</summary>

# 离线八字引擎（bazi-offline）

零运行时依赖、确定性、**可断网验证**的四柱八字排盘与解读引擎。
纯 Node.js（ESM，只用 `node:fs` / `node:path` / `node:url` / `node:module` 四个内置模块），无 npm 依赖、无网络调用、无系统时钟与随机源。
验收环境为 `node v26.0.0` / `darwin arm64`；更早的 Node 版本未实测，理论下限只受 ESM 与 `node:` 前缀支持约束。

> 一句话：给定「年月日时分 + 性别 + 经度 + 时区 + 口径开关」，输出一份**每一条结论都带出处**（`rule` / `source` / `basis`）的命盘。
> 想先看它算出什么：`node bin/bazi.js --date "1990-01-01 00:00"`。

---

## 工程规范（先看这个）

本项目按一套四层 SOP 运作，详见 **[`docs/SOP.md`](docs/SOP.md)**。

| 层 | 在哪 | 管什么 |
|---|---|---|
| **L1 需求规格** | `docs/product/specs/` | 每条需求必须有 Given/When/Then 验收场景，否则不许进 |
| **L2 工程规则** | [`docs/CONSTITUTION.md`](docs/CONSTITUTION.md)、`docs/adr/` | 不可谈判项 + 架构决策记录 |
| **L3 变更检查** | `tools/ci.sh`、`.githooks/`、`docs/DoD.md` | 7 组自动门禁，过不了不许提交/发布 |
| **L4 运行恢复** | `tools/healthcheck.sh`、`docs/runbooks/` | 一键自检 + 回滚/排查/备份 |

### 三条最常用的命令

```bash
bash tools/ci.sh              # 门禁：改完必跑，7 组全过才可交付
bash tools/healthcheck.sh     # 自检：换机器/改数据后跑，回答「现在还能用吗」
bash tools/release.sh         # 发布：门禁全绿才允许打 tag
```

### 改代码之前

先读两份文件，各 1 分钟：

1. [`docs/CONSTITUTION.md`](docs/CONSTITUTION.md) —— 哪些事绝对不能做
2. [`docs/adr/`](docs/adr/) —— 之前为什么这么设计

### 出问题之后

读 [`docs/runbooks/`](docs/runbooks/)，按症状查命令；查不到就补一条进去。

---

## 朱鹊桥口径与解读流水线（2026-11-11 新增）

除了原有的问真口径排盘，本项目现在还支持**以古籍判据驱动解读**的完整流水线。

### 新增能力

| 能力 | 命令 | 说明 |
|---|---|---|
| 朱鹊桥旺弱判定 | `--caliber zhuqiao` | 得令/得地/得势 三判准，附例外覆写 |
| 逐步检索 | 自动 | 本命、每步大运、每个流年**分别**检索古籍判据，含去重与覆盖记录 |
| 解读包 | `--out brief --compact` | 给模型读的输入：命盘事实 + 候选判据（带页锚点）+ 覆盖缺口 |
| 成品合成 | `--out final --reading <解读稿>` | 命盘表 + 模型写的人话解读 → 单文件 HTML |
| 七项验收 | `node tools/verify-interpretation.js` | 禁词 / 溯源 / 雷同 / 自证 / 点名 / 逐句 / 行级 |
| 全量门禁 | `bash tools/ci.sh` | 5 组检查，含隐私检查（命例数据不得入库） |

### 分层职责（参考子平术数、徐子平的三段式）

```
引擎（离线确定性）   排盘 / 旺弱 / 干支关系 / 检索古籍判据
        ↓
解读包 brief.md      候选判据 + 覆盖缺口 + 输出约束
        ↓
模型写人话           只能用包里的判据，逐句挂 key，并且落到行（[key#行号]）
        ↓
七项验收             过不了不许交付
        ↓
成品 HTML            命盘表 + 人话解读（不含出处、不含术语）
```

### 判据库

`data/rules/09-朱鹊桥-解释判据.json`，**969 条**，来自 9 本书的逐页视觉录入（零 OCR）。
每条带 `source_id + pdf页 + 书页 + 页内第几条 + 引文 sha1`，可定位到原文。

覆盖：《子平命理初阶》《进阶》《鹊桥命理【一】～【五】》《子平精粹1》。
规则段全录完（23-55 / 128-143 / 218-229 / 304-317 / 392-407）；缺页 1、2、231、319、371 均在命例段或封面。

### 自审报告

见 [`docs/AUDIT-2026-11-11.md`](docs/AUDIT-2026-11-11.md)。

---

## 目录

1. [快速开始](#1-快速开始)
2. [输入字段与默认值](#2-输入字段与默认值)
3. [口径决策（D1–D10）](#3-口径决策d1d10)
4. [已知差异表](#4-已知差异表)
5. [数据来源与许可](#5-数据来源与许可)
6. [怎么换流派 / 换节气源](#6-怎么换流派--换节气源)
7. [离线校验怎么跑](#7-离线校验怎么跑)
8. [验收状态](#8-验收状态)
9. [项目结构](#9-项目结构)
10. [已知限制与未实现](#10-已知限制与未实现)

---

## 1. 快速开始

```bash
# 默认：公历、男、120°E、UTC+8、真太阳时开、晚子时关、lunar-js 节气表、子平真诠司令
node bin/bazi.js --date "1990-01-01 00:00"

# 农历闰月（`:leap` 后缀）
node bin/bazi.js --date "lunar:2023-02-25:leap 16:28" --sex female --lng 103.85

# 换节气源（对齐问真站点实测口径）
node bin/bazi.js --date "2024-02-04 16:26" --jieqi-source wz

# 同一输入并列两种节气源，直接看差异与原因
node bin/bazi.js --date "2024-02-04 16:26" --compare

# 输出 JSON / 单文件 HTML（无外链、无 CDN、无 JS 依赖）/ 追加逐条出处
node bin/bazi.js --date "1990-01-01 00:00" --out json  > chart.json
node bin/bazi.js --date "1990-01-01 00:00" --out html  > chart.html
node bin/bazi.js --date "1990-01-01 00:00" --explain
```

库内调用：

```js
import { cast } from './src/index.js';

const chart = cast({
  mode: 'solar',                   // 'solar' | 'lunar'（'pillars' 未实现，见 §10）
  solar: { y: 1990, m: 1, d: 1, h: 0, mi: 0, s: 0 },  // 或 "1990-01-01 00:00"
  lunar: null,
  pillars: null,
  sex: 'male',
  lng: 120.0,                      // 东经为正
  tzOffsetMin: 480,                // UTC+8
  truesolar: true,
  lateZi: false,
  jieqiSource: 'lunar-js',         // 'lunar-js' | 'wz'
  rysl: 'zipingzhenquan',          // 人元司令流派，6 家
  refYear: 2026,                   // 流年参考年：必须显式传，引擎不读系统时间
});

chart.pillars;   // 四柱 + 十神/藏干/副星/星运/自坐/旬空/纳音/神煞
chart.yun;       // 大运方向、起运、交运、大运/小运
chart.extras;    // 胎元/胎息/命宫/身宫/人元司令/节气文本
chart.reading;   // 格局/调候/六亲/古籍/断语（每条带 rule+source+basis）
chart.prov;      // 全盘出处台账（D10）
```

`chart` 的形状：`{ meta, input, resolved, pillars, yun, extras, derive, shensha, relations, prov, reading }`。
`meta.warnings` 记录**降级**（可选模块失败但不让整盘崩），`meta.caveats` 记录**口径声明**（D1/D2/D3/D6/真太阳时/日界等）。

---

## 2. 输入字段与默认值

| 字段 | 取值 | 默认 | 说明 |
|---|---|---|---|
| `mode` | `solar` / `lunar` / `pillars` | `solar` | `pillars` 需 `src/read/anticipate.js`，未交付，传了抛 `E_MODE_PILLARS` |
| `solar` | `{y,m,d,h,mi,s}` 或 `"YYYY-MM-DD HH:mm[:ss]"` | — | 无时区墙钟，**按北京时解释** |
| `lunar` | `{y,m,d,isLeap,h,mi,s}` | — | `isLeap:true` 为闰月 |
| `sex` | `male` / `female` | 必填 | 其它值抛 `E_INVALID_SEX` |
| `lng` | `-180..180` | `120.0` | 东经为正 |
| `tzOffsetMin` | `-1440..1440` 整数 | `480` | UTC+8 = 480 |
| `truesolar` | `true` / `false` | `true` | 关掉后民用墙钟直接参与节气比较 |
| `lateZi` | `true` / `false` | `false` | `true` 时 23:00–24:00 作当日「夜子时」（D4） |
| `jieqiSource` | `lunar-js` / `wz` | `lunar-js` | 未知值抛 `E_INVALID_INPUT` |
| `rysl` | `zipingzhenquan` / `sanmingtonghui` / `yuanhaiziping` / `shenfengtongkao` / `xingpinghuihai` / `wanyuwu` | `zipingzhenquan` | 人元司令（月令分野）流派 |
| `refYear` | 整数年 | `2026`（并在 caveats 里声明） | 流年用；**引擎绝不读系统时间** |

时间一律是普通对象 `{y,m,d,h,mi,s}`（`m`/`d` 从 **1** 起），没有 `Date` 实例、没有时区数据库、没有夏令时。

---

## 3. 口径决策（D1–D11）

完整依据与代价见 [`docs/DECISIONS.md`](docs/DECISIONS.md)。摘要：

| 编号 | 决策 | 为什么 |
|---|---|---|
| **D1** | 节气判定按**分钟粒度**：与节气时刻同一分钟即算「入节后」 | 目标站点实测 16:26→甲辰、16:25→癸卯 必须同时成立；秒级比较做不到 |
| **D2** | 节气比较的「框」是**修正后的真太阳时墙钟**，不是绝对时刻 | 站点 T0013 实测：北京 16:28（真太阳 15:59）得癸卯，说明比的是墙钟 |
| **D3** | 节气源双轨：`lunar-js`（默认，2024 立春 16:27:07）/ `wz`（站点实测 16:26:53） | 单轨必然与某一边差一柱；双轨 + `caveats` + `--compare` 才诚实 |
| **D4** | 日界：`lateZi=false` 时 23:00 起日柱进次日；`true` 时 23:00–24:00 用当日日柱（时柱仍为子） | 站点 T0020/T0021 夹逼 |
| **D5** | 起运「三天折一年」（一天=四月、一时辰=十天），只承诺公式与量级 | 站点自身秒级不稳定（曾出现 `60分`），不对齐逐秒 |
| **D6** | 格局取「透干>藏干、本气>中气>余气」的**序判据**（`basis:'order-based'`），**不用五行能量百分比** | 站点用会员黑箱百分比；我们不做假精确 |
| **D7** | 同一神煞多查法**全部计算**，注明变体号，不做单选 | 站点天乙/驿马/空亡各有两法 |
| **D8** | 只入库公版古籍原文与规则/查法；站点专有精评文本不进产出 | 版权边界 |
| **D9** | 经度恰等于标准子午线（如 120.0）时**整段跳过**真太阳时修正，`steps` 标 `skipped:'lng==std'` | 照抄站点 `getSunTime` 的产品约定（非天文规则） |
| **D10** | 规则性结论强制 `prov(value,{rule,source,basis})`，缺字段抛 `E_PROV` | 输出即证据 |
| **D11** | 个人使用默认**不启用真太阳时**（`--truesolar off`），直接用所给钟点 | 出生地常不可知；经度一错时柱整根翻转（实测东经 104° 以西 04:00 由寅落丑）。用户 2026-11-10 明确指示 |

---

## 4. 已知差异表

与目标站点（问真八字）及常见软件/流派的口径差，**全部显式声明、可复现、不静默**：

| # | 项 | 本站行为 | 对方行为 | 影响面 | 处置 |
|---|---|---|---|---|---|
| 1 | 2024 立春时刻 | `lunar-js`：16:27:07 | 站点：16:26:53（差 14 秒） | 16:26 这一分钟出生者年/月柱不同（癸卯/乙丑 vs 甲辰/丙寅） | 默认 `lunar-js`；`--jieqi-source wz` 对齐；`--compare` 可看差异。黄金集 `lunar-js` 18/20、`wz` 20/20，**两种都跑** |
| 2 | 起运秒级 | 「三天一年」折算，秒级不追 | 站点 `qiyunarr` 秒级曾出现 `60分` 未规范化 | 起运时刻可能差小时级 | D5 写明「只承诺公式与量级」，差异进 `caveats` |
| 3 | 格局判据 | 序判据（透/藏、本气/中气/余气） | 五行能量百分比（会员黑箱） | 少数盘格局名不同 | D6：全链路唯一主动不对齐处，输出 `basis:'order-based'` |
| 4 | 节气比较粒度 | 分钟粒度（含等号） | 秒级（部分软件） | 恰在节气同一分钟出生者差一柱 | D1，属站点口径 |
| 5 | 真太阳时的「框」 | 拿真太阳时墙钟比节气墙钟 | 部分软件用绝对时刻比 | 经度偏西时可能差一柱 | D2，对齐站点 |
| 6 | 经度恰 120.0 | 跳过全部修正（含均时差） | 天文上应加均时差（±16 分钟） | 最多 16 分钟偏移不施加 | D9，产品约定；`steps` 里留 `skipped` 痕迹 |
| 7 | 23:00–24:00 时干 | 「子初换日」：时干取**次日**日干起五鼠遁 | 契约字面读法是「按日柱之干」 | 夜子时时干差一位 | 站点 T0021 实测支持前者；`buildPillars({hourStemFrom:'dayPillar'})` 可切回字面读法 |
| 8 | 命宫/身宫 | 「月将加时」推导，顺逆系数仅由退化样例支撑 | 各流派系数不一 | 少数盘差一宫 | `extras.status.notes` 标 UNVERIFIED，不硬编码 |
| 9 | 胎息 | 日干五合 + 日支六合，仅 1 例复核 | 流派另有取法 | 可能不同 | SOURCES #22 标 `UNVERIFIED` |
| 10 | 闰月 / 时区 | 支持闰月；时区只接受 `tzOffsetMin` 数值 | 站点有城市库 + 夏令时 | 历史夏令时区间（如 1986–1991 中国）需调用方自己折算 | 见 §10 |
| 11 | 农历年边界 | 依 `vendor/lunar.js` 的 1900–2100 农历表 | 各家农历表在个别年份有争议 | 极少数日期差一天 | 数据自 `vendor/lunar.js`（MIT） |
| 12 | 未知字段 | **忽略**（JSON 前向兼容） | — | 拼错字段名（如 `latezi`）会静默用默认值 | 已知字段的非法值一律抛错（`E_INVALID_SEX` / `E_INVALID_INPUT` / `E_BAD_MODE`）；调用方请用 CLI 或 TS 类型校验 |
| 13 | 表边界 | 1900-01-01..01-05（首个节气前）抛 `E_OUT_OF_RANGE`；2100-12-22 之后四柱仍可算、运程降级为 `null` 并写 `warnings` | — | 边界年份无运程 | `tests/edge.json` E08a/b/c 固化 |
| 14 | 神煞显示范围 | **按规则表全算**（例：男命 元辰 main=年支 查月/日/时支，命中即出） | 站点四柱栏不显示元辰（只在运程层出现） | 四柱神煞比站点多「元辰」一项 | 这是**展示过滤差异、非算法差异**：样例盘 己巳/丙子/丙寅/戊子 与站点逐柱比对，除元辰外完全一致（年/月/日/时 各柱集合相同）。需要站点样式时可加 `--shensha-hide 元辰`（待实现，见 §10） |

---

## 5. 数据来源与许可

| 数据 | 文件 | 来源 | 许可 / 边界 |
|---|---|---|---|
| 节气表 1900–2100 | `data/jieqi/jieqi-1900-2100.json` | 由 [`tools/build-jieqi.js`](tools/build-jieqi.js) 调用 `vendor/lunar.js` 生成 | 上游 MIT；生成物随本仓库分发 |
| `vendor/lunar.js` | `vendor/lunar.js`（6tail/lunar-javascript） | 本地文件，**不做网络请求** | **MIT**，许可证原文见 [`vendor/lunar.js.LICENSE`](vendor/lunar.js.LICENSE) |
| 站点口径覆盖 | `data/jieqi/overrides-wz.json` | 目标站点 App 实测记录（2024 立春 16:26:53） | 单点事实数据，非表达性内容 |
| 均时差表 | `data/eqtime.json` | 站点前端 `ShiChaXiuZheng` 表（与寿星/常规均时差表同源） | 366 条天文常数；**商用发布建议替换为独立天文表**（见下） |
| 规则/查法 8 份 | `data/rules/01…08` | 《穷通宝鉴》《渊海子平》《三命通会》《子平真诠》等公版古籍整理 | 公版原文 + 查法结构化 |
| 断语库 | `data/rules/08-断语库-十神长生纳音神煞.json` | 目标站点公开分发的前端包（2026-11-10 抓取） | 按 **D8** 仅作研究材料：运行期只用其中的「纳音名 30 条」（公版常识，且有内置兜底表），站点精评文本**不进输出**。商用发布前应整表替换 |
| 古籍原文 | `data/classics/qiongtong.json` | 清·余春台《穷通宝鉴》（《栏江网》）公版原文 | 公版；当前仅「论丙生子月」一篇为种子 |
| 黄金集 | `tests/golden.json` | 目标站点实机观测 20 例（T0002–T0022） | 观测结论（四柱字符串），非文案 |
| 边界集 | `tests/edge.json` | 本仓库按契约/DECISIONS 设计，期望值另经 `vendor/lunar.js` 独立复核 | 自有 |

**许可结论**：代码可按 MIT 使用（若你沿用 `vendor/lunar.js`，请保留其 MIT 声明）。数据层里唯一需要商用前复查的是 `data/eqtime.json` 与 `data/rules/08`，理由见上表。

---

## 6. 怎么换流派 / 换节气源

### 6.1 换人元司令流派（月令分野）

```bash
node bin/bazi.js --date "1990-01-01 00:00" --rysl sanmingtonghui --out json
```

6 家可选：`zipingzhenquan`（默认，子平真诠）、`sanmingtonghui`、`yuanhaiziping`、`shenfengtongkao`、`xingpinghuihai`、`wanyuwu`。
数据在 `data/rules/05-人元司令-6家.json`（每家一张「节后天数 → 司令之干」分段表）。`extras.rysl` 会回显 `{value, school, source, daysAfterJie}`。

**加/改流派**：在 05 文件里追加一家（同结构），并在 `src/input/normalize.js` 的 `RYSL` 白名单里加 id —— 后者属源码改动，需同步 `docs/CHANGELOG.md`。

### 6.2 换节气源

```bash
node bin/bazi.js --date "2024-02-04 16:26" --jieqi-source wz   # 或 lunar-js
```

- `lunar-js`：`data/jieqi/jieqi-1900-2100.json` 原样（上游 lunar-javascript）。
- `wz`：上表叠加 `data/jieqi/overrides-wz.json` 的 `"节气名@年": "YYYY-MM-DD HH:mm:ss"` 覆盖；未覆盖项回落 `lunar-js`。
- 现场看差异：`--compare`（并列两种口径的四柱/节气/起运/大运/格局/用神 + 差异原因）。

**加一条覆盖**（例如拿到站点另一条实测）：编辑 `data/jieqi/overrides-wz.json` 的 `overrides`，键必须是 `节气名@年`（`立春@2024`），值必须是 `YYYY-MM-DD HH:mm:ss`；然后**重算清单**：

```bash
node tools/verify-offline.js --write   # 重写 data/manifest.sha256
node tools/verify-offline.js           # 三项检查必须 PASS
node tests/run.js --source wz          # 黄金集应仍为 20/20
```

### 6.3 换「晚子时」与真太阳时

```bash
node bin/bazi.js --date "2023-03-16 23:28" --late-zi on    # 夜子时：日柱不变
node bin/bazi.js --date "2023-03-16 17:28" --truesolar off # 关闭真太阳时
node bin/bazi.js --date "1990-01-01 00:00" --lng 116.41    # 换经度
```

---

## 7. 离线校验怎么跑

三条命令，任一失败退出码非 0，可直接进 CI：

```bash
# ① 离线/零依赖/确定性三查（网络 API、data 清单哈希、Date.now/new Date()/Math.random/toLocaleString）
node tools/verify-offline.js
#    数据变更后重算清单：
node tools/verify-offline.js --write

# ② 断网实跑（macOS 沙箱，deny network*）
sandbox-exec -p '(version 1)(allow default)(deny network*)' "$(command -v node)" tests/run.js --source wz
#    Linux 等价物：unshare -n node tests/run.js --source wz

# ③ 全量验收
node tests/run.js                       # 黄金集 20 例（默认 lunar-js 口径）
node tests/run.js --source wz           # 黄金集 20 例（站点口径）
node tests/run.js --file tests/edge.json # 边界集 E01–E12
node tests/bench.js                     # 200 例批量计时 + 冷启动
for f in src/*/*.test.mjs src/*.test.mjs bin/*.test.mjs; do node "$f" || exit 1; done   # 21 个模块自测
```

`tools/verify-offline.js` 的三项检查：

| 检查 | 判定标准 |
|---|---|
| a) 网络 API | `src` / `bin` 下无 `http/https/http2/net/tls/dgram/dns/axios/node-fetch/undici/got/…` 的 `require`/`import`，且无 `fetch(`（另查 `XMLHttpRequest`/`new WebSocket`/`sendBeacon(`） |
| b) 数据清单 | `data/manifest.sha256` 覆盖 `data` 下**每个**文件、哈希逐一一致、无幽灵条目；`--write` 重新生成 |
| c) 确定性 | `src` / `bin` 下无 `Date.now()`、无参 `new Date()`、`Math.random()`、`toLocaleString()/toLocaleDateString()/toLocaleTimeString()` |

实现细节（为什么可以自查自己）：只用 `node:fs`/`node:path`，**自带纯 JS SHA-256**（不引 `node:crypto`，与运行时同一纪律），启动时用 3 条已知向量自检哈希，实现有错会立刻 FATAL 而不是给出假 PASS；注释与字符串会先剥离，再按「代码里是否真的引用/调用」判定（并额外区分「字符串里写着 `require('http')`」这种非命中）。它是**静态红线，不是沙箱**——拼接出的模块名无法识别，所以断网实跑（②）必须一起做。

---

## 8. 验收状态

| 项目 | 命令 | 结果 |
|---|---|---|
| 黄金集 20 例（默认 `lunar-js`） | `node tests/run.js` | **18/20**（仅 T0005 / T0010，属 D3 已知 14 秒口径差） |
| 黄金集 20 例（`wz` 站点口径） | `node tests/run.js --source wz` | **20/20** |
| 边界集（12 主题 / 33 用例） | `node tests/run.js --file tests/edge.json` | **33/33**（56 条断言） |
| 模块自测 21 个 | 见 §7 ③ | **全绿**，合计 **1369** 条断言 |
| 离线三查 | `node tools/verify-offline.js` | **PASS 3/3** |
| 断网实跑 | `sandbox-exec`（deny network*） | **通过**（黄金集 20/20、边界集 33/33、三查 3/3、基准正常） |
| 基准 200 例 | `node tests/bench.js` | 单例 **1.3–1.7 ms**（p50 1.2–1.4 / p95 ~2.0–2.7 ms），约 **600–760 例/秒**；首次 cast ~20–23 ms；冷启动 ~28 ms |
| CLI 确定性 | 同输入两次 `--out json` 后 `cmp` | 逐字节一致 |
| HTML 自包含 | `--out html` 后 grep | `https?://`、`<link>`、`<script>`、`src=`、`url(` 均 **0** 命中（单文件 33 KB） |

证据与「逻辑依据 → 验证用例 → 结果」逐条对照表见 [`docs/EVIDENCE.md`](docs/EVIDENCE.md)。

项目当前所处阶段、里程碑、试用记录与下一步见 [`docs/PROGRESS.md`](docs/PROGRESS.md)。

---

## 9. 项目结构

```
bazi-offline/
├── bin/bazi.js                 CLI（--out json|text|html、--explain、--compare、--ref-year）
├── src/
│   ├── index.js                cast(input)：全链路编排 + 降级 + meta/caveats
│   ├── util/                   moment（时间模型）/ prov（出处）/ data（只读本地）/ assert
│   ├── cal/                    jieqi（节气表）/ lunar（农历）/ gz（干支/五虎遁/五鼠遁/旬空）
│   ├── input/                  truesolar（真太阳时）/ normalize（录入归一与校验）
│   ├── core/                   pillars（四柱）/ derive（十神藏干纳音）/ shensha / relations / yun / extras
│   ├── read/                   geju / tiaohou / sixkin / guji / interpret
│   └── out/                    render-json / render-text / render-html
├── data/                       节气表、覆盖表、均时差、8 份规则、古籍、manifest.sha256
├── vendor/lunar.js             MIT，第三方（农历/节气生成，构建期与农历换算用）
├── tests/                      golden.json（黄金集）/ edge.json（边界集）/ run.js / bench.js
├── tools/                      build-jieqi.js（生成节气表）/ verify-offline.js（三查）
└── docs/                       CONTRACT / DECISIONS / SOURCES / CLI / CHANGELOG / EVIDENCE / evidence/
```

数据流：`normalize → toTrueSolar → buildPillars → derive → shensha → relations → yun → extras → interpret → render`。
真太阳时、派生、神煞、关系、运程、附加、农历、解读任一失败都**不崩盘**，只记 `meta.warnings` 并留 `null`/空结构；**四柱失败即抛**（没有盘就没有报告）。

---

## 10. 已知限制与未实现

1. **`mode:'pillars'` 未实现**：四柱反查需 `src/read/anticipate.js`（未交付），传入抛 `E_MODE_PILLARS`，不做臆造。
2. **`extras.minggua` / `extras.chengGu` 恒为 `null`**：`data/` 无对应规则表，按「不臆造」处理。
3. **无 IANA 时区与夏令时**：时区只有 `tzOffsetMin`。历史夏令时（如中国 1986–1991 每年夏令时）需调用方把出生时刻先折算成标准时再传入。
4. **未知时辰拒绝**：公历/农历对象必须显式给出小时 h；unknowhour/unknownhour/unknownHour 非 false 时抛 E_UNKNOWN_TIME，不以零点补全。

4. **时间范围**：公历 1900–2100（`lunar-js` 表）；1900-01-01..01-05 与 2100-12-22 之后属表边界，见 §4 #13。
5. **未知字段被忽略**：拼错参数名不会报错（见 §4 #12）；建议走 CLI 或自行做入参校验。
6. **`reading.notes` 为 17 条**：契约下限定 6 条；喜忌只给调候用神，不评力量、不列忌神（D6）。
7. **格局为序判据**：与「能量百分比」流派的结论可能不同，属主动选择（D6）。
8. **均时差与断语库的商用复查**：见 §5。

---

## 免责声明

本项目是**历法与命理规则的确定性计算工具**，输出不构成任何医疗、法律、投资或人生建议。
古籍与流派的解释空间极大，本引擎只保证「按所声明的口径、可复现地算」，不保证「命理结论为真」。


</details>
