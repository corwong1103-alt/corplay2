# 隐性行为清单（现有行为没有明确规格的地方）

> 用途：把「代码实际这么做、但文档/spec 没写、或写了却与实现不符」的地方一次列清。
> **本清单不改代码。** 每条只写：现象 → 为什么算隐性 → 复现命令 → 影响 → 建议归属。
> 状态的判定基准：**以 1.3.0 发版前最后一次全量实跑为准**（Node v26.0.0，2026-11-11）；
> 不写死某个 commit hash——hash 一合入就过期。

分三类：

- **A 类「没写」**：行为真实存在，但任何文档都没提。共 18 条。
- **B 类「虚假通过」**：检查项在特定输入下判 PASS，但语义上不该过。共 6 条。
- **C 类「偏差」**：文档/注释声称一种行为，实现是另一种。共 4 条（登记为 `D-01`…`D-04`）。

合计 **28 条**（R2/R3 登记 9 条、R4 独立审计登记 10 条 —— HB-25…HB-43，见文末两节）。

> **状态基准（2026-11-11）**：`v1.2.0` / `v1.2.1` 已发布；第三轮（检索层收尾）的改动尚未发版，标「已修（Unreleased）」。
> 逐条给状态，条目与复现命令一律保留，不删历史。
> 原 28 条沿用三类状态：
> - **已修（v1.2.0）**：R2 已改代码，实跑复核通过。
> - **已知限制**：行为保留不改，已写进对应 spec，验收按现状执行。
> - **不修**：明确决定不改，理由写在该条下。
>
> R2/R3 新增的 9 条（HB-25…HB-33）用更细的状态：**已修** / **已知限制** / **口径** / **已知代价**。
> 当前（按实跑复核）：原 28 条 = 已修 **26**（HB-06/07/08/13 未发布）、不修 2（HB-03、HB-12）、已知限制 0；
> 新增 19 条（HB-25…HB-43）= 已修 16（HB-25、HB-26、HB-27、HB-31、HB-32、HB-33、HB-34…HB-43）、
> 口径 2（HB-28、HB-30）、已知代价 1（HB-29）；
> 合计 **47 条**，无「悬空」项。
>
> 读法：**已修条目的「现象」与「复现」两段记的是修复前**，保留作历史；
> 修后行为写在每条的 `> 状态：` 行里，复现命令现在会得到与「现象」不同的结果。

---

## A 类：行为存在，但没写进任何文档

### HB-01 `--caliber` 不校验取值，写错等于没开

> 状态：**已修（v1.2.0）**——`--caliber foo` 现在退出码 2，并提示只接受 wenzhen / zhuqiao。

- **现象**：`--caliber foo` 不报错、退出码 0，`input.caliber` 原样存成 `"foo"`，
  但旺弱/吉凶/解读包全为 `null`——效果与不写 `--caliber` 完全一样。
- **为什么隐性**：`--sex`/`--jieqi-source`/`--rysl`/`--out` 都严格校验取值，只有 `--caliber` 不校验。
  参数表里 `--caliber` 只列了 `zhuqiao` 一个值，用户会以为写错会被拦。
- **复现**：
  ```bash
  node bin/bazi.js --date "1993-05-12 02:00" --sex male --caliber foo --out json \
    | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const j=JSON.parse(s);console.log(j.input.caliber, j.reading.strength)})'
  # → foo null     （退出码 0，无警告）
  ```
- **影响**：拼错 `zhuoqiao` 会安静地退化成「只有排盘、没有解读」，用户以为引擎坏了。
- **建议归属**：`bin/bazi.js` 参数校验（spec 001 US6 的同类项）。

### HB-02 `--out brief` 在未开 caliber 时退出码 0

> 状态：**已修（v1.2.0）**——未开 caliber 时 `--out brief` 退出码 1、stdout 为空，stderr 给原因。

- **现象**：不满足出包条件时，stdout 只有一行 `（解读包需要 --caliber zhuqiao）`，退出码 **0**。
- **为什么隐性**：其余「做不了」的情况（缺 `--reading`、非法日期）都是退出码 1 + `错误：`。
  脚本按退出码判断成功会拿到一份只有一行提示的「解读包」。
- **复现**：`node bin/bazi.js --date "1993-05-12 02:00" --sex male --out brief; echo "exit=$?"` → `exit=0`
- **影响**：管道里会把提示语当包写进 `out/briefs/*.md`，下一步模型读到一句中文提示。
- **建议归属**：`bin/bazi.js` 第 560 行附近（spec 003 S3-01 已按现状记录）。

### HB-03 `refYear` 的「未提供」caveat 在 CLI 路径下永远不可达

> 状态：**不修**——代码不必改。CLI 恒把 `refYear` 填成 2026，caveat 只在直接调库时出现；口径已写进 spec 001 §6。

- **现象**：`cast()` 在 `input.refYear` 非整数时用冻结年 2026 并追加 caveat
  `refYear 未提供：取引擎冻结年 2026（不用系统时间，保证确定性）`；
  但 CLI 的 `parseArgv` 永远把 `refYear` 显式填成 2026，所以走 CLI 永远看不到这条 caveat。
- **为什么隐性**：这条 caveat 的存在意义就是「告诉调用方你用的是默认值」，而唯一入口永远不给它机会。
- **复现**：
  ```bash
  # CLI：没有这条 caveat
  node bin/bazi.js --date "1993-05-12 02:00" --sex male --out json | grep -c "refYear 未提供"   # → 0
  # 直接调库：有
  node -e 'import("./src/index.js").then(({cast})=>{const c=cast({mode:"solar",solar:{y:1993,m:5,d:12,h:2,mi:0,s:0},sex:"male"});console.log(c.meta.caveats.filter(x=>x.includes("refYear 未提供")))})'
  ```
- **影响**：无（对 CLI 用户而言默认值是显式的），但「库调用者与 CLI 用户看到的信息不同」这件事没写。
- **建议归属**：`docs/CONTRACT.md` 或 spec 001 §4 已记；代码不必改。

### HB-04 每个盘都常驻一条数据台账警告

> 状态：**已修（v1.2.0）**——`DATA_RULES` 补入 `09-朱鹊桥-解释判据.json`；实测末条 caveat 不再是「9 ≠ 8」。

- **现象**：`meta.caveats` 最后一条恒为 `data/rules 下 JSON 数量 9 ≠ 台账 8`。
- **为什么隐性**：`src/index.js` 的 `DATA_RULES` 列了 8 个文件，但 `data/rules/` 实际有 9 个
  （多出 `09-朱鹊桥-解释判据.json`，即解读包用的判据库）。`dataSelfCheck()` 每次 `cast()` 都比较，
  于是**所有**盘都带这条警告。
- **复现**：
  ```bash
  node bin/bazi.js --date "1950-01-01 00:00" --sex female --out json \
    | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).meta.caveats.slice(-1)))'
  # → [ 'data/rules 下 JSON 数量 9 ≠ 台账 8' ]
  ```
- **影响**：真正的环境异常会被这条常驻噪声淹没；用户读 caveats 时先看到一条「台账对不上」，会怀疑数据坏了。
- **建议归属**：`src/index.js` `DATA_RULES`（加一行即可），属代码变更。

### HB-05 流年截断是「不对等截断」：selected 25，只展示 4/6，且没有索引

> 状态：**已修（v1.2.0）**——流年段改为「匹配 N 条，入选 25 条，本节展示 4/6 条」，并按年补「附：未展示」索引（匹配数 = 展示数 + 索引条数）。

- **现象**：本命截断后包里有 `### 附：未展示但同样匹配的判据（616 条，仅列 key 与标题）`；
  流年每段 `入选 25 条`，但包内只渲染 **4 条**（`--compact`）或 **6 条**（完整包），
  其余 19/21 条**既不在包里、也没有索引**。
- **为什么隐性**：`render-brief.js` 里 `d.candidates.slice(0, compact ? 4 : 6)` 是硬编码；
  而「截断要披露」的规格（自审 P0-2 修复）只对本命做了全量索引。
- **复现**：
  ```bash
  node bin/bazi.js --date "1993-05-12 02:00" --sex male --caliber zhuqiao --out brief --compact > /tmp/b.md
  awk '/^## 五、流年/{f=1} f' /tmp/b.md | grep -c '^· \|^- \[ZQ\|^- \[JP'   # 40 = 10 年 × 4 条
  node bin/bazi.js --date "1993-05-12 02:00" --sex male --caliber zhuqiao --out brief \
    | grep -c '^- \[ZQ\|^- \[JP'   # 440 = 80 + 300 + 60（流年 10×6）
  ```
- **影响**：模型会以为「流年只有 4/6 条依据」，覆盖记录里却说 25 条——包内自相矛盾的地方。
- **建议归属**：`render-brief.js` 流年段（或改用 `selected` 与 `shown` 两个数并披露差值）。

### HB-06 每条判据最多带 2 行原文

> 状态：**已修（Unreleased，v1.2.1 之后）**——`.slice(0, 2)` 改为参数 `lineCap`（默认 2、可配），候选新增 `hiddenLines`
> 披露被截掉的适用行数，包内打「另有 N 行同类判据未展示」；规格已同步到 spec 003 §6 / S3-16。

- **现象**：`pickLines()` 末尾 `.slice(0, 2)`：一条判据即使有 9 行适用，包里也只给 2 行。
- **为什么隐性**：`docs/` 没说这个上限；用户看到 `[KEY#1]`、`[KEY#2]` 会以为这条就只有两行。
- **复现**：`grep -n "slice(0, 2)" src/read/retrieve.js`；任意包的候选块最多两行 `· [KEY#n]`。
- **影响**：模型无法引用第 3 行及以后；行号仍对（保原始下标），不会错，只是覆盖不全。
- **建议归属**：`retrieve.js` `pickLines`；至少写进 spec 003（已写 S3-16）。

### HB-07 「小兒/小儿」类判据行被无条件过滤

> 状态：**已修（Unreleased，v1.2.1 之后；行过滤 + 童限加权）**——`factsOf()` 仍不产出 age，
> 改由 `retrieveAll` 按 scope 注入（本命 null / 大运起运年龄 / 流年 年份−出生年）；
> 童限范围（`0 < age < 12`）再对「小兒/小儿」或标题「童限/幼年」的判据 **+6**，并在 `score < 4` 淘汰**之前**放行。
> 实测样例盘 A：包内含「小兒/小儿」的行 **0 → 10**（默认包）/ **0 → 30**（`--ref-year 1993`）；
> 大运 matched `1-11岁` 116 → **122**、`11-21岁` 77 → **83**（本命 696、2026 起流年 86 不变）；
> 入选童限判据 3 条：`ZQ-V3-YUNCHENG-15`、`ZQ-JP2-LIUQIN-21`、`ZQ-JP2-LIUQIN-20-RUO`。

- **现象**：`pickLines` 里 `if (/小兒|小儿/.test(L) && !(f.age != null && f.age < 12)) return false;`
  但 `factsOf()` 返回的对象里**从来没有 `age` 字段**，所以 `f.age != null` 恒为假
  → 所有含「小兒/小儿」的行永远被丢。
- **为什么隐性**：这看起来像「有年龄就放行」的逻辑，实际是死代码；没有注释说它已失效。
- **复现**：`grep -n "age" src/read/retrieve.js`（只有第 114 行引用 `f.age`，无赋值处）。
- **影响**：儿童相关判据完全不可用；解读包里不会出现幼年论述（对成人无害，对儿童盘是缺失）。
- **建议归属**：`retrieve.js`（补 `age` 计算或删掉这个条件）。

### HB-08 两个「算了但没用」的字段

> 状态：**已修（Unreleased，v1.2.1 之后）**——`xi` 与「十神→五行组」映射已删除；`factsOf(chart, strength)` 返回键不含 xi；
> `opts` JSDoc 只剩 `natalCap / stepCap / lineCap / thinThreshold`；
> `liunianFrom / Count` 仍不被读取，口径以 spec 003 §6 为准（要改流年范围应改 `fortuneList`）。

- **现象**：
  1. `factsOf()` 计算 `xi: new Set(喜用…映射成五行组)`，全文再无引用（`grep "\.xi"` 无命中）；
  2. `retrieveAll(chart, strength, fortune, opts)` 的 JSDoc 声明 `opts { liunianFrom, liunianCount }`，
     代码只读 `opts.natalCap / opts.stepCap`，流年区间实际上来自 `fortune.liunian`（固定 10 年）。
- **为什么隐性**：JSDoc 承诺了一个不存在的参数，调用方传了也不会生效（静默忽略）。
- **复现**：`grep -n "liunianFrom\|liunianCount\|\.xi\b" src/read/retrieve.js`
- **影响**：想改流年范围的人会白改一次；`xi` 是纯浪费。
- **建议归属**：`retrieve.js`（删 `xi`，或实现 `liunianFrom/Count`）。

### HB-09 「覆盖：无缺口」不等于「所有匹配都被归类」

> 状态：**已修（v1.2.0）**——检索层产出 `classified / unclassified / domainHits`，解读包每个范围补「未归入任何方面：N 条」一行（样例盘 A 共 23 处；本命 347 条、31-41岁 步 9 条）。

- **现象**：样例盘 A 本命 `matched=696`，八个方面的 `covered[].n` 之和为 **536**，
  仍有 160 条匹配但不属于八个方面中的任何一个；`missing=[]` 只表示**八个方面各有依据**。
- **为什么隐性**：`coverage` 的措辞是「已覆盖（按完整匹配统计）」「缺口：无」，
  读起来像「696 条都归好类了」；实际是「八个方面都有，另有一批不归类」。
- **复现**：
  ```bash
  node -e 'import("./src/index.js").then(({cast})=>{const c=cast({mode:"solar",solar:{y:1993,m:5,d:12,h:2,mi:0,s:0},sex:"male",caliber:"zhuqiao"});const n=c.reading.brief.natal;console.log(n.matched, n.coverage.covered.reduce((a,x)=>a+x.n,0), n.coverage.missing)})'
  # → 696 536 []
  ```
- **影响**：把「有 160 条判据没归入任何人生方面」误读成「全都覆盖了」。
- **建议归属**：`retrieve.js` 覆盖统计（补一个 `unclassified` 计数）。

### HB-10 「单薄」的口径是 `n === 1`，不是「少于 3 条」

> 状态：**已修（v1.2.0）**——`thin` 口径改为 `0 < n < 3`（阈值可配），包内文案改为「单薄（不足 N 条依据）」。

- **现象**：`if (n === 1) thin.push(dom)`。2 条依据的方面既不进 `thin` 也不进 `missing`。
- **为什么隐性**：`thin` 的中文标签是「单薄（仅 1 条依据）」，字面没错；
  但直觉上「单薄」是「依据不足」，2 条同样单薄，现状不标。
- **复现**：`grep -n "n === 1" src/read/retrieve.js`；样例盘 A `31-41岁` 步的 `thin` 只有 `["兄弟"]`。
- **影响**：写报告时会把 2 条依据的方面当成「够用」。
- **建议归属**：`retrieve.js`（阈值可配）。

### HB-11 包的统计尾行只报本命缺口

> 状态：**已修（v1.2.0）**——包尾改为「缺口汇总」，按本命 + 12 步大运 + 10 个流年逐范围列出缺/单薄。

- **现象**：包末 `> 本命缺口：无`。大运/流年各步的缺口只在各自小节出现，不在汇总里。
- **为什么隐性**：读包的人（模型）如果只看尾行，会漏掉「某几步缺兄弟」这种信息。
- **复现**：任意包 `tail -2`；再搜 `- **缺口**：兄弟` 有 5 处（样例盘 A）。
- **影响**：模型可能漏写「这一步某方面没依据」。
- **建议归属**：`render-brief.js` 尾行。

### HB-12 `--explain` 只认「同时有 rule 与 source」的节点

> 状态：**不修**——剪枝规则写进 spec 002 §6；行数（样例盘 A 129）不作指标用。

- **现象**：遍历时 `if (node.rule && node.source) { …; return; }`。只有 `rule` 没有 `source` 的对象
  会被当成普通对象继续下钻；两者都有的对象**不再下钻**（其子树里的依据不会单独列出）。
- **为什么隐性**：条数（样例盘 A 129）取决于这个剪枝规则，换一个人的盘条数会变，且无法从输出反推出规则。
- **复现**：`grep -n "node.rule && node.source" bin/bazi.js`。
- **影响**：`--explain` 的行数不是「依据总数」，是「剪枝后剩下的带出处节点数」，不能当指标用。
- **建议归属**：`bin/bazi.js`（文档里说清剪枝规则即可）。

### HB-13 `xiaoyun` 固定 110 条，无开关

> 状态：**已修（Unreleased，v1.2.1 之后）**——默认 `child`：条数 = `max(1, 首步大运 startAt.y − 出生年 + 1)`，
> 样例盘 A 为 **3 条**（1992 甲寅 / 1993 乙卯 / 1994 丙辰）；`--xiaoyun full` 保留 **110 条**；
> 非 `child`/`full` 退出码 2。口径依据 `docs/DECISIONS.md` D12；spec 002 §6 已同步。

- **现象**：小运从出生年一直排到 110 岁（样例盘 A 110 条），没有参数能截断。
- **为什么隐性**：参数表里没有相关选项；输出体积（尤其 JSON）因此变大。
- **复现**：
  ```bash
  node -e 'import("./src/index.js").then(({cast})=>{const c=cast({mode:"solar",solar:{y:1993,m:5,d:12,h:2,mi:0,s:0},sex:"male"});console.log(c.yun.xiaoyun.length, c.yun.xiaoyun.at(-1).year)})'
  # → 110 2101     （从出生年排到 2101 年，即 110 条）
  ```
- **影响**：`--out json` 体积大（单是 `yun.xiaoyun` 就 110 条）；文本输出里小运只打印一行，信息浪费。
- **建议归属**：`src/core/yun.js`。

### HB-14 `--out report`（LEGACY）无弃用警告

> 状态：**已修（v1.2.0）**——`--out report` 在 stderr 打一行弃用警告，仍按旧格式输出。

- **现象**：`--out report` 仍能输出 HTML，不打印任何「已废弃」提示；只有 `docs/CLI.md` 表格里写了 LEGACY。
- **为什么隐性**：命令行是主要入口，用户不会去翻文档表格。
- **复现**：`node bin/bazi.js --date "1993-05-12 02:00" --sex male --out report | head -1` → HTML 正常输出。
- **影响**：两套解读路径继续并存（自审 P1-4 想解决但只标了文档）。
- **建议归属**：`bin/bazi.js`（stderr 打一行警告即可）。

### HB-15 `--out final` 不校验解读与命盘是否同一人

> 状态：**已修（v1.2.0）**——`--out final` 解析解读稿四柱 + 性别与命盘比对，不一致即报错、退出码 1。

- **现象**：把女盘解读传给男盘命盘，`--out final` 照样合成成功，成品里命盘是男、解读是女的。
- **为什么隐性**：文件头只写了「分工」，没写「不校验」。
- **复现**：
  ```bash
  node bin/bazi.js --date "1993-05-12 02:00" --sex male --out final \
    --reading out/reading/乙亥甲申壬寅壬寅_女.md | head -3   # 正常输出
  ```
- **影响**：拿错文件时不报错，成品自相矛盾。
- **建议归属**：`render-final.js`（比对 reading 里的四柱与 chart 的四柱）。

### HB-16 `--out final` 会把 `# 一级标题` 降级成 `<h3>`

> 状态：**已修（v1.2.0）**——标题按**文本角色**定级：`【…】` 恒 `<h3>`（章节），其余一级 `#` → `<h2>`（报告标题），更深 → `<h3>`。
> 实测两稿都是「3 个 `<h2>`（命盘 / 解读 / 报告标题）+ 12 个 `<h3>` 章节、`<h4>` 计数 0」；模型把章节写成 `##` 还是 `###` 都不影响成品层级。

- **现象**：`md2html` 对 `#{1,4}` 一律输出 `<h3>`。真实成品开头的 `# 癸酉 … · 女 解读报告`
  在 HTML 里是 `<h3>…</h3>`，和 `【性格】` 同级。
- **为什么隐性**：没人规定标题层级必须保留，但报告首行标题与板块标题同级，视觉上分不出主次。
- **复现**：`grep -o '<h3>[^<]*</h3>' /tmp/f3.html | head -3` → 第一条就是报告标题。
- **影响**：排版层级丢失（CSS 里 `h3` 样式会被套到文档标题上）。
- **建议归属**：`render-final.js` `md2html`。

### HB-17 依据段在成品里被「抽出后丢弃」

> 状态：**已修（v1.2.0）**——依据段渲染成默认折叠的 `<details>` 附录（不进正文、无 `open`）；
> 附录**只给条数与行级引用数**（男 36 条判据 / 44 处引用，女 21 条 / 29 处），
> 不列判据编号、标题、书名、页码——列标题会把身弱/則/喜神/大運 这类禁用词带进成品（实测 17 词）。

- **现象**：`renderFinal` 里有 `let basis = '';` 并在 `【本报告依据】` 处切出来，但后面**没有任何地方使用**；
  成品里既没有依据段，也没有折叠区。
- **为什么隐性**：切出来的动作看起来像是要「折叠展示」，实际是死代码；用户与维护者都会误解。
- **复现**：`grep -n "basis" src/out/render-final.js`（只在第 89–91 行出现）。
- **影响**：无功能影响（依据本就不给用户看），但代码意图与行为不一致。
- **建议归属**：`render-final.js`（删掉，或改为 `<details>` 折叠）。

### HB-18 `pickBrief` 按「key 命中数」选包，不校验盘的身份

> 状态：**已修（v1.2.0）**——按成品里的四柱 + 性别精确匹配包文件名（`四柱_性别_brief.md`），匹配不上即 FAIL。

- **现象**：验收脚本从成品里抽 key，再在 `--briefs` 目录里选「包含最多这些 key」的那份包。
  若两份包的判据大量重叠（同性别/同格局的两张盘很常见），可能选中**别人**的包；
  命中数并列时取目录排序里第一个（`compact` 文件被排到最后）。
- **为什么隐性**：注释说「不依赖文件名/四柱格式」，但没写「可能选错」。
- **复现**：`grep -n "bestHit" tools/verify-interpretation.js`；
  把两份盘的同名 key 成品混在一起传，观察 `② 溯源` 仍可能 PASS。
- **影响**：② 会假通过（key 在「别人的包」里也能找到）；⑦ 的「key 在包里」同样会假通过。
- **建议归属**：`tools/verify-interpretation.js`（用成品里的四柱去匹配包首行，而不是猜）。

---

## B 类：检查项在特定输入下「真空通过」

### HB-19 ⑤ 点名：没有 `【】` 板块时判 PASS

> 状态：**已修（v1.2.0）**——板块数少于 12 即 FAIL，不再对 0 个板块判 PASS。

- **现象**：`blocks` 为空数组 → 循环不执行 → `bad=[]` → `pass:true`，输出 `PASS  0 个板块均点到具体对象`。
- **为什么隐性**：输出里的 `0 个板块` 就是证据，但没有人会盯着这个数字；CI 只看 `PASS`。
- **复现**：
  ```bash
  printf '这是一份没有任何板块标题的成品，长度超过十二个汉字。\n' > /tmp/noh.md
  node tools/verify-interpretation.js /tmp/noh.md --briefs out/briefs | grep '⑤'
  # → [⑤ 点名]   PASS  0 个板块均点到具体对象
  ```
- **影响**：一份完全没有分板块的成品，⑤ 不会拦。
- **建议归属**：`verify-interpretation.js`（`blocks.length > 0` 才算过）。

### HB-20 ⑥ 逐句：0 句时判 PASS

> 状态：**已修（v1.2.0）**——0 句即 FAIL，不再按 0% 真空通过。

- **现象**：`sents.length === 0` → `ratio = 0` → `pass:true`，输出 `0 句：… 无归属 0（0%）`。
- **为什么隐性**：同上，数字 `0 句` 是唯一线索。
- **复现**：
  ```bash
  printf '【性格】\n无内容\n' > /tmp/tiny.md
  node tools/verify-interpretation.js /tmp/tiny.md --briefs out/briefs | grep '⑥'
  # → [⑥ 逐句]   PASS  0 句：…（0%）
  ```
- **影响**：空成品在 ⑤⑥ 双真空通过，全靠 ④⑦ 兜底。
- **建议归属**：`verify-interpretation.js`。

### HB-21 ③ 雷同：同名文件互相覆盖，检查静默跳过

> 状态：**已修（v1.2.0）**——两份成品同名直接 FAIL，不再互相覆盖后静默跳过。

- **现象**：`texts[name] = text` 以 **basename** 为键。两份不同目录下的同名文件会互相覆盖，
  `names.length` 变成 1 → ③ 整段不执行 → 结论仍 PASS。
- **为什么隐性**：永远不会报错、也没有「跳过了」的提示。
- **复现**：
  ```bash
  mkdir -p /tmp/duptest && cp docs/product/specs/fixtures/pass-min.md /tmp/duptest/pass-min.md
  node tools/verify-interpretation.js docs/product/specs/fixtures/pass-min.md /tmp/duptest/pass-min.md --briefs out/briefs | tail -2
  # → 结论：PASS（全部检查通过）   ← 两份内容完全相同，却比不出雷同
  ```
- **影响**：批量验收时只要文件名重复，雷同检查就形同虚设。
- **建议归属**：`verify-interpretation.js`（键用完整路径，或直接在数组上比）。

### HB-22 ④ 自证：三条正则都能被「蹭」过

> 状态：**已修（v1.2.0）**——④ 改查真实四柱（年月日时四个干支）、`性别：男/女` 或 `男命/女命`、`出生/公历` 同行的真实年月日。

- **现象**：性别判 `/男|女/`（「子女」里的「女」算）、出生判 `/\d{4}[-年]\d{1,2}[-月]\d{1,2}|公历/`（写「公历」两字算）。
- **为什么隐性**：输出只说 `含四柱/性别/出生`，不说「按什么判的」。
- **复现**：
  ```bash
  node tools/verify-interpretation.js docs/product/specs/fixtures/loophole-selfproof.md --briefs out/briefs | grep '④'
  # → [④ 自证]   PASS  含四柱/性别/出生      （全文只写了「子女」和「公历」）
  ```
- **影响**：成品可以不写真实性别与出生日期，④ 仍 PASS。
- **建议归属**：`verify-interpretation.js` `checkSelfProof`。

### HB-23 ① 禁词只查依据段之前

> 状态：**已修（v1.2.0）**——① 改为全文查（`【本报告依据】` 之后也查），只豁免「行首是判据 key」的行。

- **现象**：`bodyOf()` 在第一个 `【本报告依据】` 处截断，之后的内容不查禁词。
- **为什么隐性**：`docs/SKILL-解读.md` 说「成品里不许出现」，没写「依据段除外」。
- **复现**：在 `docs/product/specs/fixtures/pass-min.md` 的依据段里写 `格局`，① 仍 PASS（可自行试）。
- **影响**：把术语塞进依据段可绕过 ①；语义上依据段本就不给用户看，这条是可接受的豁免，但没写明。
- **建议归属**：`verify-interpretation.js` 或文档（二选一，说清就行）。

### HB-24 门禁第 3 组可被「空目录」跳过

> 状态：**已修（v1.2.0）**——门禁第 3 组改由 `tools/check-reading-dir.js` 三态判定；「无成品」计入 SKIP 或明确失败。

- **现象**：`if compgen -G "out/reading/*.md"` 无匹配时打印「跳过」，不计失败。
- **为什么隐性**：门禁结论是 `PASS（7/7 组全过）`，其中第 3 组实际没跑，且这一组不增加 SKIP 计数。
- **复现**：`sed -n '/3\/7/,/4\/7/p' tools/ci.sh`（看 `else` 分支）。
- **影响**：「从没写过成品」与「成品全过」在门禁上是同一个绿灯。
- **建议归属**：`tools/ci.sh`（区分「无成品」与「有成品但没过」的结论措辞）。

---

## C 类：文档/注释声称 A，实现是 B（偏差登记）

### D-01 包内禁词表比验收端窄，「照包写」会被打回

> 状态：**已修（v1.2.0）**——禁词表提到 `src/out/banned.js` 做唯一真源，包内与验收端 import 同一份（实测两侧均 85 条）。

- **声称**：`src/out/render-brief.js` 注释写「与 verify 的 BANNED 保持一致：那边可以多，这边不能少」。
- **实际**：包内 **75** 条、验收 **83** 条；包内缺
  `調候、调候、扶抑、專旺、专旺、從格、从格、建祿、建禄、羊刃` 共 10 个字符串，
  包内多 `if `、`then ` 两条。
- **复现**（spec 003 S3-22 已收录）：
  ```bash
  node -e 'Promise.all([import("./src/out/render-brief.js"),import("node:fs")]).then(([m,fs])=>{const t=fs.readFileSync("tools/verify-interpretation.js","utf8");const vb=t.match(/const BANNED = \[([\s\S]*?)\];/)[1].match(/\x27([^\x27]*)\x27/g).map(s=>s.slice(1,-1));console.log("brief",m.BANNED.length,"verify",vb.length);console.log("缺",vb.filter(x=>!m.BANNED.includes(x)))})'
  ```
- **影响**：模型照包里的清单自查通过，到验收才被 ① 打回——正是注释想避免的返工。
- **建议归属**：`render-brief.js` 的 `BANNED`（以验收端为超集）。

### D-02 `data/rules` 台账少一项（与 HB-04 同一根因，单列为偏差）

> 状态：**已修（v1.2.0）**——与 HB-04 同一改动。

- **声称**：`DATA_RULES` 是「本引擎真正读的文件」台账。
- **实际**：判据库 `09-朱鹊桥-解释判据.json` 被 `retrieve.js` 读取，但不在台账里，
  导致 `dataSelfCheck()` 每次都报数量不符。
- **复现**：同 HB-04。
- **建议归属**：`src/index.js` `DATA_RULES`。

### D-03 `verify-interpretation.js` 顶部注释的 ⑦ 描述与实现不一致

> 状态：**已修（v1.2.0）**——文件头补上 ⑦ 的前置条件：引用数必须 > 0，零引用直接 FAIL。

- **声称**（文件头第 17–19 行）：⑦「行号在判据 logic 范围内、且该行原文与引用所在句子的汉字 2-gram 重叠 ≥ 25%；
  「引用不成立」占比 > 10% 判失败」。
- **实际**：还有一条前置条件「**引用数必须 > 0**」，且**零引用**时的文案是
  「正文没有任何 [key#行号] 引用」——这条在文件头没写。
- **复现**：`docs/product/specs/fixtures/loophole-selfproof.md` 正文无引用 → `[⑦ 行级] FAIL  正文没有任何…`。
- **影响**：只看文件头的人会以为「0 处引用 → 比率 0 → 通过」。
- **建议归属**：`tools/verify-interpretation.js` 文件头注释。

### D-04 ④ 自证声称「含四柱、性别、出生时刻」，实际是三条宽松正则

> 状态：**已修（v1.2.0）**——`checkSelfProof` 改为抽真四柱 / 性别标记 / 出生日期，不再靠三条宽松正则。

- **声称**：`checkSelfProof` 的 `need` 三项注释为「四柱 / 性别 / 出生时刻」。
- **实际**：性别 = `/(男|女)(命|性)?/`、出生 = `/\d{4}[-年]\d{1,2}[-月]\d{1,2}|公历/`。
  任意含「女」的句子、任意含「公历」的句子都能满足。
- **复现**：见 HB-22。
- **影响**：见 HB-22。
- **建议归属**：`checkSelfProof`（改成从成品里抽真日期/真性别，与 chart 比对）。

---

## R2 / R3 新发现（新增登记，2026-11-11）

> 这 9 条是第二/三轮修缺陷时顺手暴露或新引入的口径与代价。格式同上：现象 → 复现 → 影响 → 状态。
> 前 28 条早已存在的缺陷仍留在上面的 A/B/C 三类里，不搬家。

### HB-25 成品页脚文案含禁用词「古籍」（N-1）

> 状态：**已修（v1.2.0）**——页脚改为「命盘部分由确定性排盘引擎计算；解读部分的每句话都对应到具体依据…」，
> 不含书名词；`src/out/render-final.test.mjs` 用「除 `<table>` 外全文零命中 85 词」守住。

- **现象**：`--out final` 的页脚注文案曾写「依据古籍判据写成」。`古籍` 在 85 词禁词表里，
  属于「成品正文之外也泄露结论来源」的一处。
- **复现**：`grep -n "古籍" src/out/render-final.js`（旧版文档/文案命中；现在正文里已无），
  或生成成品后按 HB-30 的门禁扫「除 `<table>` 外全文」。
- **影响**：用户会看到「古籍」二字，等于告诉用户「这些话是抄书的」，违反「成品完全不显示出处」。

### HB-26 章节标题层级随稿件 `##`/`###` 深度漂移（N-2）

> 状态：**已修（v1.2.0）**——标题按**文本角色**定级而不是按 `#` 个数：
> `【…】` 恒 `<h3>` 章节，其余一级 `#` → `<h2>` 报告标题，更深的非章节标题 → `<h3>`。
> 实测两稿：`<h2>` **3 个**（命盘 / 解读 / 报告标题）+ `<h3>` 章节 12 个 + `<h4>` 0 个。

- **现象**：HB-16 修成「按 Markdown 深度映射」后，女稿把章节写成 `### 【性格】`，
  被渲染成 `<h4>`——章节层级丢失，而 CSS 只给 h2/h3 上了样式。
- **复现**：`grep -c '<h4>' /tmp/ff.html`（修复前非 0）；现在两份成品的 `<h4>` 计数都是 **0**。
- **影响**：模型换一种标题写法，成品排版就变一档；同一批报告深浅不一。

### HB-27 未给 `--briefs` 时 ② 只比 key 字面（N-3）

> 状态：**已修（Unreleased，v1.2.1 之后）**——未给 `--briefs` 时 ② 直接 FAIL：
> `未提供 --briefs，无法核验这些判据是否真在解读包里（只比 key 字面 = 什么都没核）`，
> 并打印用法提示；退出码 1。`--briefs` 从「事实必填」变成「显式必填」。

- **现象**：`node tools/verify-interpretation.js 成品.md` 不传 `--briefs` 时，② 只检查
  `【本报告依据】` 非空、且 key 以字面形式出现在依据段里，**无法确认 key 在不在解读包内**。
- **复现**：
  `node tools/verify-interpretation.js docs/product/specs/fixtures/pass-min.md`
  → `[② 溯源]   PASS  列出 1 条判据（未给 --briefs，只比 key 字面，未核包内存在）`。
- **影响**：单文件验收时 ② 是弱检查，模型挂一个包外 key 也能过；但输出已如实说明「未核包内存在」，
  不静默假装查过。配对验收（门禁第 3 组）始终带 `--briefs`，主路径不受影响。

### HB-28 ① 对依据段「行首判据 key 的引文行」豁免（N-4）

> 状态：**口径**（spec 004 S4-05 与 §5 写明）——不是漏检，豁免条数显式打印。

- **现象**：`【本报告依据】` 里每条引文行形如 `- KEY#n 判据标题…`。标题是
  `data/rules/09-朱鹊桥-解释判据.json` 的**逐字转录**，天然含身旺/印卩/官殺/則 这类内部术语；
  ① 查全文（HB-23）之后，若不一并豁免，真实成品永远过不了 ①。
- **复现**：`node tools/verify-interpretation.js out/reading/*.md --briefs out/briefs`
  → ① PASS，并打印 `依据段 44 条判据引文行按「逐字转录的判据标题」豁免`（女稿 **29**）。
- **影响**：豁免只按「行首是判据 key」识别一行；依据段里的其它文字
  （包括模型自己写的「书里说」）照样查。豁免条数显式打印，不静默。

### HB-29 流年全量索引使 compact 包 159KB → 约 254KB（N-5）

> 状态：**已知代价（ADR-0005 修正版）**——第一版「所有范围只列入选」把 compact 压到 176,443 字节，
> 但砍掉本命 616 条索引后，两份真实成品有 **11 个被引 key（男 6 / 女 5）** 被判「不在包内」（假阴性）。
> 修正版恢复本命全量索引（`M−K` = 616 条），大运/流年仍只列入选未展示（`S−K`）；
> 体积回到 compact **214,699 字节**、完整包 **366,339 字节**——比 R2 的 259,523 / 411,034 小，
> 但比第一版大。这笔体积是「不误伤正确引用」的代价，已写进 spec 003 §5。

- **现象**：HB-05 修复后，每个流年小节补「附：未展示」全量索引（并拆「入选但未展示 / 未入选」）。
  样例盘 A 的 compact 包从 159KB 涨到 **259,523 字节（约 254KB）**，完整包 411,034 字节。
- **复现**：
  `node bin/bazi.js --date "1993-05-12 02:00" --sex male --caliber zhuqiao --out brief --compact | wc -c`
  → `259523`。
- **影响**：模型读入的 token 变多；换来的是「入选 25 / 展示 4」的数字自洽与可回查。

### HB-30 命盘表与禁词表的口径冲突（表格内豁免）

> 状态：**口径**（spec 005 §1 / S5-02 写明）：禁词表约束解读文字，命盘表是引擎结构，豁免。

- **现象**：成品命盘表（`render-final.js` 渲染）的行标签「天干/地支/藏干」与
  主星/副星值（偏印/正官/食神/比肩/劫财…）**本身就在 85 词里**；
  而 spec 005 S5-02 又要求这些行标签必须出现在成品里。两者直接打架。
  实测：男稿表格内命中 **10** 词、女稿 **12** 词；表格外全文命中 **0**。
- **复现**：
  ```bash
  node bin/bazi.js --date "1993-05-12 02:00" --sex male --caliber zhuqiao --out final \
    --reading "out/reading/癸酉丁巳癸巳癸丑_男.md" > /tmp/final.html
  node -e 'Promise.all([import("./src/out/banned.js"),import("node:fs")]).then(([b,fs])=>{const h=fs.readFileSync("/tmp/final.html","utf8");const t=(h.match(/<table>[\s\S]*?<\/table>/g)||[]).join("");const r=h.replace(/<table>[\s\S]*?<\/table>/g,"");console.log("表内",b.BANNED.filter(w=>t.includes(w)).length,"表外",b.BANNED.filter(w=>r.includes(w)).length)})'
  # → 表内 10 表外 0
  ```
- **影响**：若不划边界，要么 S5-02 的行标签要求与 ① 互斥，要么只能放宽禁词表（会漏掉正文里的真外泄）。
- **落地门禁**：`src/out/render-final.test.mjs` 扫「除 `<table>` 以外的全文」必须零命中 85 词
  （禁词表从 `src/out/banned.js` import）。

### HB-31 `--jieqi-source` / `--rysl` 的非法值走库层错误、与其它枚举参数出口不一致

> 状态：**已修（Unreleased，v1.2.1 之后）**——`bin/bazi.js` 加 CLI 白名单，两个参数非法值均
> `参数错误：…`、退出码 **2**，与 `--sex` / `--out` / `--caliber` / `--xiaoyun` 一致，不再落到库层 `E_INVALID_INPUT`（退出码 1）。

- **现象**：`--jieqi-source foo` / `--rysl foo` 在 CLI 层不拦，传进 `cast()` 后由
  `normalize()` 抛 `E_INVALID_INPUT`，退出码 **1**；而其它枚举参数（`--sex`、`--out`、`--caliber`、
  `--xiaoyun`）都在 CLI 就报「参数错误」并退出 **2**。同类错误两种出口。
- **复现**：
  ```bash
  node bin/bazi.js --date "1993-05-12 02:00" --sex male --jieqi-source foo --out text
  # → 退出码 2，参数错误：--jieqi-source 只接受 lunar-js / wz，收到 "foo"
  node bin/bazi.js --date "1993-05-12 02:00" --sex male --rysl foo --out text
  # → 退出码 2，参数错误：--rysl 只接受 zipingzhenquan / sanmingtonghui / yuanhaiziping / shenfengtongkao / xingpinghuihai / wanyuwu，收到 "foo"
  ```
- **影响**：脚本按退出码区分「参数错（2）」与「数据/运行错（1）」时会被误导；参数拼错难自查。

### HB-32 `--out text` 把小运的年份行标签写成「流年」，且两种小运口径无区分

> 状态：**已修（Unreleased，v1.2.1 之后）**——行标签改为「年份」，
> 标题按口径显示「小运（童限）」/「小运」，不再与未来十年流年表混淆。

- **现象**：`--out text` 的小运段把年份行标签写成「流年」，读起来像流年表；
  童限（默认 3 条）与 `--xiaoyun full`（110 条）两种口径的标题完全一样。
- **复现**：
  ```bash
  node bin/bazi.js --date "1993-05-12 02:00" --sex male --out text | grep -A2 '^小运'
  # → 小运（童限） / 年份  1992甲寅 1993乙卯 1994丙辰
  node bin/bazi.js --date "1993-05-12 02:00" --sex male --xiaoyun full --out text | grep -A2 '^小运'
  # → 小运 / 年份 1992甲寅 1993乙卯 …（前 8 条）
  ```
- **影响**：用户会把童限小运误当流年；两种口径看不出差别，容易误读表格。

### HB-33 `verify-interpretation.js` 传不存在的成品路径时抛 `node:fs` 栈

> 状态：**已修（Unreleased，v1.2.1 之后）**——改为 `错误：找不到成品文件 <path>`、退出码 **2**；
> 并补 `tools/verify-interpretation.test.mjs`（25/25）锁住。

- **现象**：`node tools/verify-interpretation.js /nonexistent/x.md` 直接抛
  `ENOENT` + `node:fs` 调用栈，退出码 1，看起来像「验收失败」而不是「用法错」。
- **复现**：
  ```bash
  node tools/verify-interpretation.js /nonexistent/x.md; echo "exit=$?"
  # → 错误：找不到成品文件 /nonexistent/x.md
  # → exit=2
  ```
- **影响**：CI/脚本无法区分「路径写错（用法）」与「成品没过（质量）」；日志里是栈而不是人话。

## R4 独立审计新增（HB-34…HB-43，2026-11-11）

> 一名**不看历史**的独立审计员对着代码与成品复跑，指出这些是「该 FAIL 却 PASS」。
> 本轮全部修完并加测试；格式同上：现象 → 复现 → 影响 → 状态。

### HB-34 全角 `＃` 让引用整条消失，成品 HTML 漏出判据编号

> 状态：**已修（Unreleased）**——⑦ 先 NFKC 再扫；以 `[ZQ-`/`[JP-` 开头但格式不合规的方括号**硬失败**；
> `render-final.js` 新增 `stripInternalRefs`（全角/混排/裸令牌/未闭合都剥）；
> CI 第 3 组对生成的 HTML 复扫 `(ZQ|JP)-[A-Z0-9]+` 与 `【本报告依据】`。

- **现象**：`[ZQ-…＃2]` 用全角 `＃`，⑦ 的正则不认，整条引用被当成普通文字——
  真稿 74 处引用会静默变成 73 处且不报警；同时 `--out final` 只剥 ASCII `#`，
  判据编号会漏进给用户看的 HTML。
- **复现**：把成品里的 `[KEY#6]` 改成 `[KEY＃6]` → 现在 ⑦ 归一后仍按 1 处真引用核；
  改成 `[KEY#]`（格式不合规）→ ⑦ `FAIL …其中 1 条引用格式不合规`。
- **影响**：少一条引用不报警 = 行级验收漏检；HTML 里露出 ZQ-/JP- 编号 = 违反「成品不显示出处」。

### HB-35 ① 禁词三类绕过：LRM / 跨行 / 依据段引文行整行豁免

> 状态：**已修（Unreleased）**——① 改为**整篇归一形**扫（NFKC + 去 `\p{Cf}` + 去空白）并映射回原行号；
> 依据段改为**逐词**按被引记录的 title / book / 页码 / 该行 logic 豁免，不再整行放行。

- **现象**：三种写法能绕过 ①：① `格<LRM U+200E>局`；② `格` 换行 `局`；
  ③ 依据段引文行整行豁免 → 行尾可夹带「格局和调候」。
- **复现**：三种各造一份 pass-min 变体 → 现在分别 `FAIL 1 / 1 / 2 处`。
- **影响**：禁词检查形同虚设，术语可藏进零宽符、换行或引文行尾。

### HB-36 ⑤ 被「日子」的「子」蒙混

> 状态：**已修（Unreleased）**——`OBJECTS` 去掉 `子/女/婚/病` 单字，补 `子女/孩子/婚姻/疾病` 等；
> 再加 `肝/脾/肺/肾/胃` 等身体部位词。PASS 文案打印命中的对象词。

- **现象**：`OBJECTS` 含单字「子」，12 个板块全写「日子过得还行」也能过 ⑤。
- **复现**：12 板块全写「日子过得还行，不用太较真 [推断]」→
  现在 `FAIL 未点名：性格、父母、…（10 个板块）`。
- **影响**：「点名」检查被最常见的「日子」二字打穿。

### HB-37 ⑥ 三处真空：首板块前段落、长 `###` 标题、冒号结尾结论

> 状态：**已修（Unreleased）**——元信息只在**第一个板块之前**豁免；长标题 / 带句读的标题参与统计；
> 冒号结尾句仅在后面紧跟列表（小标题）时豁免。

- **现象**：把结论写在第一个 `【】` 之前、写成很长的 `###` 标题、或让句子以冒号结尾，⑥ 都不计入。
- **复现**：三种各造一份 → 现在 ⑥ 的句数各 +1（无归属句随之计入）。
- **影响**：⑥ 的「无归属 ≤10%」被结构性绕过。

### HB-38 ⑦ 可被 HTML 注释满足

> 状态：**已修（Unreleased）**——⑥⑦ 先剥 HTML 注释（含未闭合）；① 仍扫注释（注释里的禁词照样算）。

- **现象**：正文可见引用 0 条，但把 `[KEY#n]` 写进 `<!-- -->`，⑦ 仍判 PASS。
- **复现**：把 pass-min 的唯一引用包进注释 →
  现在 `⑦ FAIL 正文没有任何 [key#行号] 引用`。
- **影响**：注释读者看不见，等于零引用也能过行级验收。

### HB-39 ② 接受「首行没有四柱」的包

> 状态：**已修（Unreleased）**——包首行必须含四柱且与文件名一致，否则 ② FAIL 并标注原因。

- **现象**：② 只按文件名匹配，包首行写「# 随便一个包名」也能通过。
- **复现**：把夹具包首行改成 `# 随便一个包名，没有四柱` →
  ② `FAIL …现有：…［首行没有四柱］`。
- **影响**：改名 / 放错目录的包可能被当成这张盘的依据。

### HB-40 CLI 布尔开关反向

> 状态：**已修（Unreleased）**——显式取值只认 `on/off/true/false/1/0`，其它值 `参数错误` + 退出码 2。

- **现象**：`--compact=false` 反而开 compact、`--explain=false` 反而开 explain。
- **复现**：`--out brief --compact=false` → 现在输出完整包（366,339 字节，带「原文/锚点」）；
  `--compact=maybe` → `参数错误：--compact 只接受 on/off（或 true/false），收到 "maybe"`、exit 2。
- **影响**：脚本里写 `--compact=false` 会得到相反结果。

### HB-41 `--explain` 对 brief/final/report 静默无效

> 状态：**已修（Unreleased）**——stderr 警告 `警告：--explain 只对 json / text / html 生效，本次已忽略`，退出码不变。

- **现象**：`--out brief --explain` 不报错也不生效。
- **复现**：上述命令 → 现在 stderr 一行警告、exit 0。
- **影响**：用户以为加了台账，实际没有。

### HB-42 路径类型错误抛栈

> 状态：**已修（Unreleased）**——三条都改成人话 + 非零退出；`verify` 成品不存在 → exit 2。

- **现象**：`--reading <目录>`、`--briefs <文件>`、成品路径不存在 → 抛 `node:fs` 栈。
- **复现**：
  ```bash
  node bin/bazi.js --date "1993-05-12 02:00" --sex male --out final --reading out/reading
  # → 错误：--reading 需要普通文件，收到的是目录：out/reading（exit 1）
  node tools/verify-interpretation.js docs/product/specs/fixtures/pass-min.md \
    --briefs docs/product/specs/fixtures/pass-min.md
  # → 错误：--briefs 需要目录，收到的是文件：…（exit 2）
  node tools/verify-interpretation.js /nonexist/x.md
  # → 错误：找不到成品文件 /nonexist/x.md（exit 2）
  ```
- **影响**：日志里是栈不是人话，退出码也无法区分「用法错」与「质量错」。

### HB-43 healthcheck 漏跑验收脚本自测

> 状态：**已修（Unreleased）**——healthcheck 第 4 组改用 `find src bin tools`，与 CI 第 1 组一致（**30 个模块**）。

- **现象**：healthcheck 只跑 src+bin 的 29 个自测，漏 `tools/verify-interpretation.test.mjs`；CI 跑 30 个。
- **复现**：`bash tools/healthcheck.sh` → 现在打印「模块自测 30 个全过」。
- **影响**：本机健康检查与 CI 的模块集不一致，验收脚本自身坏了可能查不出。

## 复审顺序建议（只看「规格该不该容忍」）

| 优先级 | 条目 | 理由 |
|---|---|---|
| 1 | D-01 包内禁词表窄于验收 | 直接造成返工；改一行数据即可 |
| 2 | HB-01 `--caliber` 不校验 | 拼错即静默降级，用户最难自查 |
| 3 | HB-19/HB-20/HB-21 三条真空通过 | 验收的「PASS」在最坏情况下没有意义 |
| 4 | HB-18 `pickBrief` 猜包 | ②⑦ 可能对着别人的包判通过 |
| 5 | HB-05 流年不对等截断 | 包内数字自相矛盾（25 入选 vs 4 展示） |
| 6 | HB-04 / D-02 常驻台账警告 | 淹没真警告，一天就能改 |
| 7 | HB-17 / HB-16 成品渲染死代码与标题层级 | 纯清理 |

> 以上 6 条若修，修完请同步更新 spec 001/003/004 的对应场景与本节清单（本层原则：规格跟着实现走，不反过来）。

> **R2 执行记录（2026-11-11）**：上面 6 条由 A/B/C/D 分头修，规格侧由 E 同步；
> 每条的实际状态看标题下的 `> 状态：`，不在这张优先级表里重复。

