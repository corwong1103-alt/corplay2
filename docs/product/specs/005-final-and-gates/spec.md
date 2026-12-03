# Spec 005 · 成品合成、其它输出与全量门禁

> 状态：**as-built**（R2 / 1.2.0 起）
> 代码：`src/out/render-final.js`、`src/out/{render-json,render-text,render-html}.js`、`bin/bazi.js`、
> `tools/verify-offline.js`、`tools/{ci.sh,check-reading-dir.js,check-specs.js,check-release.js}`
> 文档：`docs/CLI.md`、`docs/CONTRACT.md` §0（铁律）
> 场景编号：`S5-01` … `S5-20`（共 20 条）

## 1. 成品的分工

`--out final` 把两份东西合成一个单文件 HTML：

| 部分 | 来源 | 谁保证正确 |
|---|---|---|
| 命盘表格（主星/天干/地支/藏干/副星/星运/纳音/神煞） | `chart`，引擎渲染 | 引擎（不经过模型） |
| 解读正文 | 模型写的 `reading.md`，原样嵌入 | 模型 + spec 004 的七项验收 |

设计意图写在 `render-final.js` 文件头：**命盘由引擎渲染，防止排盘被模型改写**。

**禁词边界（HB-30）**：禁词表（85 条，`src/out/banned.js`）约束的是**解读文字**
（模型写的那部分，由 `tools/verify-interpretation.js` ① 查）。
命盘表格是引擎结构，其**行标签**（天干/地支/藏干）与**十神取值**（偏印/正官/食神/比肩/劫财…）
本身就在禁词表里，按口径**豁免**——不豁免的话，spec 005 S5-02 要求出现的行标签
与 ① 的禁令会互相打架。
落地门禁在 `src/out/render-final.test.mjs`：剥掉 `<table>…</table>` 之后，
全文对 85 词必须**零命中**（实测表格内命中 10–12 词、表格外 0）。

## 2. User Stories

### User Story 1 - 成品合成：命盘引擎渲染、解读原样嵌入 (Priority: P1)

用户最后拿到的是一份能直接打开的 HTML：上面是排盘，下面是解读。
解读里的内部引用标记（`[KEY#n]`）必须剥掉，用户不该看到编号；
末尾的 `【本报告依据】` 是内部留存，**渲染成默认折叠的附录**，不进正文。

**Why this priority**: 这是交付物本身；前面所有环节的产出都在这里与用户见面。

**Independent Test**:
`--out final` 分别跑「无 `--reading`」与「有 `--reading`」，看报错与 HTML 内容。

**Acceptance Scenarios**:

1. **S5-01** — Given `--out final` 但**不给** `--reading`，
   When `node bin/bazi.js --date "1993-05-12 02:00" --sex male --out final`，
   Then stderr 输出 `错误：--out final 需要 --reading <解读文件>`，退出码 **1**（不是 2：参数语法合法，缺的是运行期依赖）。

2. **S5-02** — Given 样例盘 A + `out/reading/癸酉丁巳癸巳癸丑_男.md`，
   When `node bin/bazi.js ... --caliber zhuqiao --out final --reading out/reading/癸酉丁巳癸巳癸丑_男.md`，
   Then stdout 是一个完整 HTML 文档（`<!doctype html>` 开头、`</html>` 结尾），
   含命盘表格的 8 个行标签：`主星 / 天干 / 地支 / 藏干 / 副星 / 星运 / 纳音 / 神煞`。
   ——【口径 HB-30】表格内的行标签与十神值命中禁词表（男稿 10 词、女稿 12 词）**属豁免**；
   表格外全文零命中。门禁断言在 `src/out/render-final.test.mjs`。

3. **S5-03** — Given 同一输出，
   Then 成品里 `ZQ-` 出现 **0** 次、`本报告依据` 出现 **0** 次：
   引用标记被剥掉，依据段被抽出来渲染成**默认折叠**的 `<details>` 附录
   （无 `open` 属性、不进正文），附录只给可核对的计数：
   `<summary>依据附录 · 36 条判据（44 处行级引用）</summary>`（男稿；女稿 21 条 / 29 处），
   正文为 `参与写作的每条判据都逐行核对过；完整清单保留在解读稿里，不随成品展示。`——
   附录**不列**判据编号、标题、书名与页码——列标题会把身弱/則/喜神/大運 这类禁用词带进成品（实测 17 词）。
   解读中的 `[推断]` 则转成 `<span class="infer">推断</span>` 徽标（样例盘 A 的成品里有 **2** 个）。

> **成品清洗口径**：`--out final` 渲染前先 `stripInternalRefs()` 剥掉所有 `[ZQ-/JP-…]`
> （含全角 `＃`、全角括号、半全角混排、未闭合方括号、裸露 key 令牌），再转 HTML；
> CI 第 3 组对生成的 `out/reading/*.html` 再扫一遍 `(ZQ|JP)-[A-Z0-9]+` 与 `【本报告依据】`，
> 零命中才算过（审计 H1；spec 004 S4-34 是同一道防线的源稿侧）。

4. **S5-04** — Given 同一输出，
   Then 解读正文的板块标题（`【性格】`…）被转成 `<h3>【性格】</h3>`；
   报告标题按**文本角色**定级：以 `【】` 开头的标题恒 `<h3>`（章节），
   其余一级标题（`#`）是报告标题 `<h2>`，更深的非章节标题也是 `<h3>`——
   模型把【章节】写成 `##` 还是 `###` 都不影响成品层级（HB-16 / N-2）。
   实测两份成品：`<h2>` 报告标题 + 12 个 `<h3>` 章节、`<h4>` 计数 **0**；
   `<style>` 内联在文档里。
   成品**校验**解读稿与命盘是否同一个人（HB-15）。
   **同一条的负例**：Given 样例盘 A（男）+ 女稿 `out/reading/乙亥甲申壬寅壬寅_女.md`，
   When `node bin/bazi.js --date "1993-05-12 02:00" --sex male --caliber zhuqiao --out final --reading "out/reading/乙亥甲申壬寅壬寅_女.md"`，
   Then 退出码 **1**，stderr 为
   `错误：解读稿与命盘不是同一人：命盘 癸酉 丁巳 癸巳 癸丑 男｜解读稿 乙亥 甲申 壬寅 壬寅 女（…）。请核对 --date/--sex 与 --reading 是否配对。`
   ——【隐性】旧行为不校验，女稿塞进男盘也能合成成功；R2 起拒绝。

### User Story 2 - 其它输出格式 (Priority: P2)

同一份 chart 有四种输出：`json`（给程序）、`text`（给人看）、`html`（单文件报告）、
`report`（LEGACY，已被 `final` 取代）。键序与分节都是固定的，便于 diff。

**Why this priority**: 下游（脚本、审计、旧版报告）依赖这些格式；但用户主路径是 `final`。

**Independent Test**:
分别跑四种输出，核对 json 顶层键序、html 无外链、text 的分节标题。

**Acceptance Scenarios**:

5. **S5-05** — Given 样例盘 A、`--out json`，
   Then 顶层键序恰为
   `meta, input, resolved, pillars, yun, extras, reading, derive, prov, relations, shensha`（11 个，顺序固定）。

6. **S5-06** — Given 同一入参、`--out html`，
   Then 输出是单个 HTML 文件、`<style>` 内联，全文**不含** `http://` 或 `https://` 外链
   （离线可看；样例盘 A 实测 30470 字节，Node v26.0.0）。

7. **S5-07** — Given 同一入参、`--out text`，
   Then 首行 `八字排盘 · 癸酉 丁巳 癸巳 癸丑`，
   依次出现 `柱位 / 主星 / 天干 / 地支 / 藏干 / 副星 / 星运 / 自坐 / 空亡 / 纳音 / 神煞` 行与
   `五行`、`阴阳`、`大运`、`小运`、`解读` 段。

8. **S5-08** — Given `--out report`（LEGACY），
   Then 仍能输出一份 HTML（`<!doctype html>` 开头），退出码 0，
   并在 **stderr** 打一行弃用警告：
   `警告：--out report 已弃用（LEGACY），请改用 --out final --reading <解读文件>；本次仍按旧格式输出。`
   ——【隐性】旧行为没有任何提示，用户不会去翻文档表格；R2 起运行时提示（HB-14）。

### User Story 3 - `--explain`：依据台账 (Priority: P2)

在任意输出上追加「每条结论的依据」。实现是遍历整棵 chart，把带 `rule+source` 的节点摊平成编号列表。

**Why this priority**: 审计与问「凭什么」的入口；不改变排盘，属增强信息。

**Independent Test**:
加/不加 `--explain` 跑两次 `--out text`，比首行；再数 json 里 `explain` 行数。

**Acceptance Scenarios**:

9. **S5-09** — Given 样例盘 A、`--out text --explain`，
    Then 正文之后追加 `依据（--explain）` 段，末尾 `共 129 条结论带出处`，
    每条含 `路径 / 值（可选）/ 规则 / 出处 / 依据（可选）` 五个字段中的至少四个。
    —— 129 是**剪枝后**剩下的带出处节点数，不是依据总数，换盘会变（HB-12，spec 002 §6）。

10. **S5-10** — Given 同一入参加与不加 `--explain`，
    Then 两次输出首行完全相同（`八字排盘 · 癸酉 丁巳 癸巳 癸丑`）；
    `--out json --explain` 只是多一个顶层 `explain` 数组（129 条），其余字段不变。

### User Story 4 - `--compare`：并列两种节气源 (Priority: P2)

同一输入分别用 `lunar-js` 与 `wz` 排一遍，并列表格 + 只列有差异的字段，并给出差异原因（D3）。

**Why this priority**: 这是「为什么两种软件算出来不一样」的现场解释工具；不参与主流程。

**Independent Test**:
用一个已知会换柱的时刻（2024 立春前后）跑 `--compare`，看差异段。

**Acceptance Scenarios**:

11. **S5-11** — Given `2024-02-04 16:26`、男、`--compare --out text`，
    Then 表格同时给出 `四柱  癸卯/乙丑/戊戌/庚申` 与 `甲辰/丙寅/戊戌/庚申`，
    差异段逐条列 `四柱 / 年柱 / 月柱 / 前节气 / 后节气 / 起运日 / 大运` 等字段，
    并注明原因（`节气时刻差异（D3）导致换柱`、`节气表差 14 秒`）。

12. **S5-12** — Given 一个 `wz` 未覆盖的时刻（如样例盘 A），
    Then 差异段打印 `无差异：wz 未覆盖本例节气时刻，两口径得盘一致。`，
    并说明 `wz` 只覆盖已实测到的节气；退出码 0（「无差异」不是错误）。

### User Story 5 - 离线三查：不联网、数据一致、不用时间/随机源 (Priority: P1)

发布前必须能证明：`src`/`bin` 里没有网络 API、`data/` 每个文件哈希与清单一致、
没有 `Date.now()` / 无参 `new Date()` / `Math.random()`。

**Why this priority**: 「离线」是本项目对用户的核心承诺（出生信息不出本机）；破了这条，隐私承诺就没了。

**Independent Test**:
`node tools/verify-offline.js`，看 3 项 PASS 与结论行。

**Acceptance Scenarios**:

13. **S5-13** — Given 干净仓库，When `node tools/verify-offline.js`，
    Then 三行分别为
    `[1/3] 网络 API（src, bin）                   PASS  扫描 68 个文件，0 处命中`、
    `[2/3] 数据清单（data/manifest.sha256）         PASS  22 个数据文件 / 清单 22 条，0 处问题`、
    `[3/3] 确定性 API（src, bin）                  PASS  扫描 68 个文件，0 处命中`，
    结论 `PASS（3/3）`，退出码 0。

14. **S5-14** — Given 改动 `data/` 下任意文件（不改清单），
    Then 第 2 项 FAIL、退出码 1——哈希不一致会立刻暴露
    （恢复清单用 `node tools/verify-offline.js --write`）。
    —— 本场景是**破坏性验证**，不要在共享工作区执行；只需知道门禁会拦。

15. **S5-15** — Given 任意一次运行，Then 工具自己在结论后打印局限声明
    `注：静态红线，不是沙箱；拼接出的模块名无法识别。断网实跑见 docs/EVIDENCE.md。`——
    规格化的意思是：**不要**把这项检查当成安全边界。

### User Story 6 - 全量门禁：七组一次跑完 (Priority: P1)

`bash tools/ci.sh` 串起七组：
模块自测 → 离线三查 → 解读成品验收 → 数据完整性 → 隐私 → **规格一致性** → **版本一致性**。
任何一组失败，整条门禁非零退出；「跳过」单独计数，不算通过。

**Why this priority**: 这是「能不能发」的唯一命令行答案，CI 与本地共用同一入口。

**Independent Test**:
`bash tools/ci.sh | tail -40`，看 `[1/7]`…`[7/7]` 与结论行。

**Acceptance Scenarios**:

16. **S5-16** — Given 干净仓库，When `bash tools/ci.sh | tail -40`，
    Then 依次打印 `[1/7] 模块自测`（`共 30 个模块`）、`[2/7] 离线三查`、
    `[3/7] 解读成品验收`（两份成品七项全过 + ③ 4.8%）、
    `[4/7] 数据完整性`（`判据 969 条 | 缺锚点 0 | 缺原文 0`）、`[5/7] 隐私`、
    `[6/7] 规格一致性`、`[7/7] 版本一致性`，退出码 0；
    结论行按跳过数二选一：`结论：PASS（7/7 组全过）`，或
    `结论：PASS（N/7 组通过，M 组跳过并已说明原因）`。

17. **S5-17** — Given `out/reading/` 下没有任何成品，第 3 组由 `tools/check-reading-dir.js` 三态判定：
    - `out/briefs/` 也空、且未声明 `BAZI_EXPECT_READING=1` → 打印
      `~ 跳过：out/reading 下无成品（不计 PASS；写出第一份成品后本组自动生效）`，
      退出码 2，**计入 SKIP**，结论行随之变成「N/7 组通过，M 组跳过」；
    - `out/briefs/` 有包却没有成品 → **明确失败**（退出码 1）：
      `✗ out/briefs 下有 N 份解读包，但 out/reading 下没有任何成品。`
    ——【隐性】旧行为在两种情况下都打「跳过」、不计失败也不计 SKIP，
    「从没写过成品」与「成品全过」是同一个绿灯（HB-24）。

18. **S5-18** — Given spec 层就绪（本目录存在，且每个 spec 都有形如 `S1-01` 的场景标记），
    When `node tools/check-specs.js | tail -12`，
    Then 第 6 组通过：逐文件打印
    `✓ specs/00X-…/spec.md：N 条场景 / M 条命令（执行 X、静态核对 Y）`，
    末尾 `合计：133 条场景 / … 条命令（执行 …、静态核对 …）`，
    随后第 6 组的 ✓ 行为 `✓ spec 里的验收命令可落地（可判定退出码的命令已执行，其余已静态核对）`，退出码 0；
    若 spec 未就绪（找不到 spec 目录），退出码 **2**，门禁打印
    `~ 跳过：spec 层未就绪（不是 PASS；就绪后本组自动生效）` 并计入 SKIP。

19. **S5-19** — Given 版本声明（`src/index.js` 的 `ENGINE.version`）、`docs/CHANGELOG.md`、发行 tag 三者，
    When `node tools/check-release.js | tail -12`，
    Then 第 7 组通过，打印 `版本声明（src/index.js ENGINE.version）：<X.Y.Z>`、
    `CHANGELOG：有 <X.Y.Z> 条目`、`发布 tag：最新为 v<X.Y.Z>` 与
    `✓ 版本声明 / CHANGELOG / 发布 tag 一致`，退出码 0。
    **未发布段不算失败**：CHANGELOG 里若有比版本声明更高的条目，只打一行
    `⚠ CHANGELOG 里存在比版本声明更新的条目：v<更高版本>（可能是未发布记录；发布前请对齐）`，
    仍判一致；发布时由 Lead 把 `ENGINE.version` 抬到该版本，这行警告自动消失。
    缺 CHANGELOG 条目时退出码 **2**（跳过并说明），版本冲突时退出码 **1**（FAIL）。
    **当前工作区实测**：版本声明 `1.2.1`、CHANGELOG 最新 `1.3.0`（未发布）、tag 最新 `v1.2.1`，
    输出多一行 `⚠ …v1.3.0…`，结论仍是 `✓ 版本声明 / CHANGELOG / 发布 tag 一致`。

### User Story 7 - 隐私：命例数据不入库 (Priority: P1)

`out/briefs/` 与 `out/reading/` 含真实出生信息，必须被 `.gitignore` 排除且**不被 git 跟踪**。
门禁第 5 组专门查这条（自审 P0-1 的教训）。

**Why this priority**: 出生年月日时 + 性别可直接定位到人；仓库是公开的。

**Independent Test**:
`git ls-files` 过滤 `out/(briefs|reading)`，看是否为空；再看门禁第 5 组。

**Acceptance Scenarios**:

20. **S5-20** — Given 当前仓库，
    When `git ls-files | grep -E '^out/(briefs|reading)/'`，
    Then **无任何输出**；`bash tools/ci.sh` 第 5 组打印
    `✓ out/briefs 与 out/reading 均未被跟踪`；
    若有人 `git add -f` 了这类文件，门禁第 5 组 FAIL 并打印文件名。

## 3. 现状输出形态

| 输出 | 形态 | 关键约束 |
|---|---|---|
| `--out json` | 11 个顶层键，固定顺序 | 键序稳定，可 diff |
| `--out text` | 等宽分节表 + `解读` 段 | 中文按双宽对齐 |
| `--out html` | 单文件、内联 CSS | 无外链、无网络请求 |
| `--out report` | LEGACY HTML | stderr 一行弃用警告，退出 0 |
| `--out brief` | Markdown 六节（spec 003） | 需 `--caliber zhuqiao`（未开则退出 1） |
| `--out final` | 单文件 HTML（命盘 + 解读） | 需 `--reading`；校验同一人；剥标记；依据段折叠附录 |

## 4. 已知局限

1. **`--out report` 仍是活着的 LEGACY**：只加警告，没有开关能关掉它。
2. **`--explain` 的条数随盘变化**（样例盘 A 为 129），不是固定值；比对时只比标签（HB-12）。
3. **门禁第 3 组的三态判定依赖目录内容**：`out/briefs` 有包而 `out/reading` 为空即失败；
   两个都空才跳过——这是有意的，不是漏检（HB-24）。
4. **禁词豁免按表格结构识别**：剥 `<table>…</table>` 是靠正则，表格外若有人手写一段
   「主星：偏印」这类文字，仍会被门禁抓到（这是期望行为）。
5. **依据附录只给计数**：不列判据编号/标题/书名/页码，是 N-1 的修复方式（列标题会把禁用词带进成品）；
   想核对完整清单只能回解读稿文件。
