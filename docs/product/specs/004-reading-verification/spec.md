# Spec 004 · 人话成品与七项验收

> 状态：**as-built**（R2 / 1.2.0 起；按 `tools/verify-interpretation.js` 现状回写）
> 代码：`tools/verify-interpretation.js`、`src/out/banned.js`（禁词唯一真源）、`src/util/hanzi.js`
> 文档：`docs/SKILL-解读.md`（模型侧铁律）、`docs/AUDIT-2026-11-11.md` P3 改造说明
> 场景编号：`S4-01` … `S4-23`（共 23 条）
> 夹具：`docs/product/specs/fixtures/*.md` + `docs/product/specs/fixtures/briefs/`
>（每个 `fail-*.md` 只违反一项；`pass-min.md` 是 12 板块的最小合格成品）

## 1. 分工

| 角色 | 谁做 | 产出 |
|---|---|---|
| 出包 | 引擎（spec 003） | `out/briefs/*.md` |
| 写人话 | 模型 | `out/reading/*.md` |
| 验收 | `tools/verify-interpretation.js` | PASS/FAIL + 逐项证据，退出码 0/1 |

「过不了不许交付」是硬规矩：`tools/ci.sh` 第 3 组直接调它（spec 005）。

**夹具层为什么自带包**：②⑦ 都要按「四柱 + 性别」精确匹配解读包（HB-18）。
真实包在 `out/briefs/`（被 `.gitignore` 排除），新克隆环境没有；
所以夹具专用的最小包放在 `fixtures/briefs/甲子乙丑丙寅丁卯_男_brief.md`，
夹具标题写 `甲子 乙丑 丙寅 丁卯　男命`，两边对得上。
**夹具不是真实命例**，只用来逐项定位判定失败，不能当解读质量样例。

## 2. 七项检查一览（现状）

| # | 名称 | 判什么 | 阈值 | 现状样例 |
|---|---|---|---|---|
| ① | 禁词 | **全文**（含 `【本报告依据】` 之后）不得出现内部术语；仅豁免依据段里「行首是判据 key 的引文行」，并打印豁免条数 | 0 处 | `PASS 未出现内部术语`（男稿豁免 44 行 / 女稿 29 行） |
| ② | 溯源 | 成品里的「四柱 + 性别」精确匹配包文件名 `四柱_性别_(brief\|compact).md`，并核包首行四柱；匹配不上即 FAIL 并列出目录内包身份 | 缺 1 条即 FAIL | `引用 36 条判据，均可在「癸酉丁巳癸巳癸丑_男_brief.md」包内找到` |
| ③ | 雷同 | 两份不同命盘的成品，整句重复率；**同名文件直接 FAIL** | `< 10%` | `4.8%` |
| ④ | 自证 | 连续四组干支（年月日时）＋ 真实性别标记 ＋「出生/公历」同行的真实年月日 | 三项都要 | `含四柱/性别/出生日期（癸酉 丁巳 癸巳 癸丑·男）` |
| ⑤ | 点名 | 板块数不得少于 12；每个命中 SECTIONS 的板块内部要点到具体对象；12 个板块但一个都不命中 SECTIONS 也 FAIL | 板块 ≥12 且 bad=0 | `12 个板块（其中 9 个点名板块）均点到具体对象` |
| ⑥ | 逐句 | 每个 ≥12 字的实质句挂 key 或标 `[推断]`；**0 句即 FAIL** | 无归属 `≤ 10%` | `76 句：挂key 74 / 标推断 2 / 无归属 0（0%）` |
| ⑦ | 行级 | 引用必须带行号、key 在包内、行号在 `1..len(logic)`、该行与句子汉字 2-gram 重叠 `≥25%`；**零引用直接 FAIL** | 不成立 `≤ 10%` | `引用 74 处：成立 74 / 不成立 0（0%）` |

检查打印顺序固定为 **①④⑤⑥⑦②**，③ 在两份以上时单独一段两两比对。

## 3. User Stories

### User Story 1 - 放行门：真实成品必须全过 (Priority: P1)

两份真实命例的成品，跑一遍七项检查，全过才算能交付。
这份 spec 的其余所有条款，都是这七项现在的实际判定逻辑。

**Why this priority**: 这是「交付」这个动作的唯一闸门；闸门本身错了，前面所有规格都白写。

**Independent Test**:
`node tools/verify-interpretation.js out/reading/*.md --briefs out/briefs`，看结论行与退出码。

**Acceptance Scenarios**:

1. **S4-01** — Given `out/reading/` 下两份真实成品与 `out/briefs/` 下两份解读包，
   When `node tools/verify-interpretation.js out/reading/*.md --briefs out/briefs`，
   Then 每份各打印 6 行检查（①④⑤⑥⑦②，顺序固定），③ 单独一段两两比对，
   末行 `结论：PASS（全部检查通过）`，退出码 **0**。
   现状：男盘 `76 句：挂key 74 / 标推断 2 / 无归属 0（0%）`、`引用 74 处：成立 74 / 不成立 0`、
   `引用 36 条判据`、① 豁免 44 行；女盘 `57 句`、`引用 57 处`、`引用 21 条判据`、① 豁免 29 行；
   `③ 4.8%`；⑤ 两份都是 `12 个板块（其中 9 个点名板块）`。
   —— **ADR-0005 修正后实测（2026-11-11）**：本命恢复全量索引（616 条）后，
   两份既有成品无需改写即回到 PASS（男 ② 36 条 / ⑦ 74 处，女 ② 21 条 / ⑦ 57 处）。
   这段经历也写进了 §4 与本 spec 的 regression：**索引先是「只列入选」导致 11 个正确引用被判假阴性**。

2. **S4-02** — Given 单份成品、且只传文件不传 `--briefs`，
   Then ② **FAIL**：
   `[② 溯源]   FAIL  未提供 --briefs，无法核验这些判据是否真在解读包里（只比 key 字面 = 什么都没核）`，
   并打印用法提示 `用法：node tools/verify-interpretation.js <成品.md...> --briefs out/briefs`；
   ⑦ 同时 FAIL：`引用 1 处：成立 0 / 不成立 1（100%，须 ≤10%）`，原因 `没有解读包，无法核 key`；
   结论 `FAIL（2 项未过）`，退出码 1。
   —— HB-27（R3 已修）：旧实现没给包时 ② 判 PASS（只比 key 字面），等于什么都没核；
   现在「没有包 = 无法核验」一律 FAIL。**`--briefs` 从事实必填变成显式必填。**

3. **S4-03** — Given 无任何文件参数，When `node tools/verify-interpretation.js`，
   Then stderr 打印用法，退出码 **2**（与「验收失败」的 1 区分开）。

### User Story 2 - ① 禁词：成品里不许出现内部术语，也不许点明出处 (Priority: P1)

用户要求成品**完全不显示出处**，所以「书里说」「古籍认为」这类软性引用也一并禁。
禁词表 **85 条**，唯一真源是 `src/out/banned.js`；包内清单与验收端 import 的是同一份（D-01）。

**Why this priority**: 这是「像人话」的底线；一条术语外泄，整份报告就露馅。

**Independent Test**:
用 `docs/product/specs/fixtures/fail-banned.md`（只多一句含术语的话），确认只有 ① 变红。

**Acceptance Scenarios**:

4. **S4-04** — Given `docs/product/specs/fixtures/pass-min.md`（最小合格成品），
   When `node tools/verify-interpretation.js docs/product/specs/fixtures/pass-min.md --briefs docs/product/specs/fixtures/briefs`，
   Then `[① 禁词]   PASS  未出现内部术语`，且**其余六项全 PASS**，退出码 0。

5. **S4-05** — Given `docs/product/specs/fixtures/fail-banned.md`（比 pass-min 多一句「这张盘的格局是正财格」），
   Then `[① 禁词]   FAIL  2 处（全文查过，含【本报告依据】之后）`，
   并逐条打印 `L<行号> 「<命中词>」 → <行首 60 字>`；
   其余六项仍 PASS，结论 `FAIL（1 项未过）`，退出码 1。
   —— **查全文**：`【本报告依据】` 之后也查（HB-23）。
   唯一豁免是依据段里「行首是判据 key 的引文行」（`- KEY#n 标题…`，那是判据标题的逐字转录，
   本身含身旺/印卩/官殺这类术语）；豁免条数会打印出来（男稿 44 / 女稿 29），不静默跳过。
   这是**口径**（登记 N-4），不是漏检。

### User Story 3 - ② 溯源：每条结论都得在包里找得到 (Priority: P1)

成品末尾的 `【本报告依据】` 列出实际用到的判据 key；每个 key 必须在**这个人的**解读包里出现过。
包的身份只认「四柱 + 性别」：文件名 `四柱_性别_brief.md`（或 `_compact.md`），
且包首行 `# 解读包 · <四柱>` 必须与文件名一致。匹配不上就失败，**不按 key 命中数猜**（HB-18）。

**Why this priority**: 没有它，模型可以凭空写一段，再挂一个不存在的编号；猜包的更坏后果是「对着别人的包判通过」。

**Independent Test**:
`docs/product/specs/fixtures/fail-no-basis.md`（删掉依据段），确认只有 ② 变红。

**Acceptance Scenarios**:

6. **S4-06** — Given `docs/product/specs/fixtures/fail-no-basis.md`，
   Then `[② 溯源]   FAIL  缺少【本报告依据】章节`，其余各项 PASS，退出码 1。

7. **S4-07** — Given `docs/product/specs/fixtures/pass-min.md`，
   Then `[② 溯源]   PASS  引用 1 条判据，均可在「甲子乙丑丙寅丁卯_男_brief.md」包内找到`；
   key 的提取正则为 `(?:ZQ|JP)-[A-Z0-9]+-[A-Za-z0-9-]+`（`ZQ-` 与子平精粹的 `JP-` 两族都认）。

### User Story 4 - ③ 雷同：两个不同命盘不许说同样的话 (Priority: P1)

两份成品逐句比对，整句重复率必须 `< 10%`。这是「模板感」的机器替代指标。

**Why this priority**: 命理产品的核心价值是「这张盘的说法只对这个人成立」；雷同即失效。

**Independent Test**:
把两份高度相似的成品一起传进去，看 ③ 的百分比与 FAIL。

**Acceptance Scenarios**:

8. **S4-08** — Given `docs/product/specs/fixtures/pass-min.md` 与
   `docs/product/specs/fixtures/fail-noobject.md`（只差一个板块），
   When 两份同时传入，
   Then ③ 打印 `[③ 雷同]   FAIL  pass-min.md ↔ fail-noobject.md：92.9%（须 <10%）`，
   并列出重复句样本，退出码 1。
   （②⑤ 等其它项：⑤ 会因 fail-noobject 为 FAIL；本场景只断言 ③ 这一行。）

9. **S4-09** — Given 只有一份文件，
   Then ③ **完全不执行**（输出里没有 `▌ ③ 雷同检查` 段），也不影响结论——单份无法比。

10. **S4-10** — Given 两份**同名**文件（`docs/product/specs/fixtures/pass-min.md` 与
    `docs/product/specs/fixtures/dup/pass-min.md`，内容逐字相同），
    Then ③ 直接判 FAIL 并点出同名：
    `[③ 雷同]   FAIL  两份成品同名「pass-min.md」：…`，
    随后照常做两两比对并给出 `100.0%（须 <10%）`，退出码 1。
    —— HB-21：旧实现以 basename 为键，同名会互相覆盖、静默跳过；现在以输入路径为身份，同名即失败。

### User Story 5 - ④ 自证：成品自己得说清这张盘是谁 (Priority: P2)

成品必须出现**连贯的四组干支**（年、月、日、时）、真实性别标记、真实出生日期。
单个「甲子」只说明「文里有天干地支」，不算四柱。

**Why this priority**: 信息量小、成本低，但缺了用户无法自证；不过它不涉及结论正确性，故 P2。

**Independent Test**:
`docs/product/specs/fixtures/loophole-selfproof.md` 用最省事的写法骗 ④，看它是否还 PASS。

**Acceptance Scenarios**:

11. **S4-11** — Given 一份既无四柱、无性别、无日期的成品，
    Then `[④ 自证]   FAIL  缺：四柱（年、月、日、时四个干支，如「乙亥 甲申 壬寅 壬寅」）、性别（须 `性别：男/女` 或 `男命/女命`；只有「子女」不算）、出生日期（须「出生/公历」同行的真实年月日；只有「公历」两字不算）`
    （缺哪项报哪项；本条用临时文件演示，不占夹具名额）。

12. **S4-12** — Given `docs/product/specs/fixtures/loophole-selfproof.md`
    （四柱与 `男命` 都有，但出生只写「公历」两个字、没有年月日），
    Then `[④ 自证]   FAIL  缺：出生日期（须「出生/公历」同行的真实年月日；只有「公历」两字不算）`，
    其余各项 PASS，退出码 1。
    ——【隐性】旧实现用三条宽松正则：性别 `/(男|女)(命|性)?/`（「子女」里的「女」就算）、
    出生 `/\d{4}[-年]\d{1,2}[-月]\d{1,2}|公历/`（只写「公历」两字就算）。
    R2 起改为：连续四组干支、`性别：男/女` 或 `男命/女命`（排除「子女」）、「出生/公历」同行的真实年月日。
    ④ 只核**格式**，不核与命盘是否同一个人（验收端没有命盘；一致性由 `--out final` 负责，见 spec 005 HB-15）。

### User Story 6 - ⑤ 点名：每个板块都要说到具体的人/物 (Priority: P1)

不许写「运势起伏」「感情上慢就是快」这种放之四海皆准的空话。
每个解读板块内部必须出现至少一个具体对象词（爸妈兄弟伴侣孩子钱工作身体器官朋友…；词表由源码 `OBJECTS` 定义，当前 47 个，见 §5）。

**Why this priority**: 空话是「AI 味」的主要来源，也是用户一眼能识破的东西。

**Independent Test**:
`docs/product/specs/fixtures/fail-noobject.md` 的【健康】段不含任何对象词，看是否只有 ⑤ 变红。

**Acceptance Scenarios**:

13. **S4-13** — Given `docs/product/specs/fixtures/fail-noobject.md`，
    Then `[⑤ 点名]   FAIL  未点名：健康`，其余各项 PASS，退出码 1。

14. **S4-14** — Given `docs/product/specs/fixtures/pass-min.md`，
    Then `[⑤ 点名]   PASS  12 个板块（其中 10 个点名板块）均点到具体对象`；
    只检查标题命中 `SECTIONS`（性格/父母/兄弟/感情/子女/事业/财运/健康/大运走势/近年/给你的建议）的板块，
    其它板块（如【命局概述】【相处之道】）**不检查点名**。
    ——【隐性】两条真空通过已封死：`0 个板块` 输出 `FAIL  只有 0 个【】板块，少于 12 个下限`；
    `12 个板块但一个都没命中 SECTIONS` 输出 `FAIL …实际检查 0 个板块，不能算过`。

### User Story 7 - ⑥ 逐句：每个实质句都要有归属 (Priority: P1)

≥12 字的句子算「实质结论」，句末必须挂 `[KEY#n]` 或标 `[推断]`。
无归属句占比超过 10% 判失败；**0 句也判失败**。所谓「归属」，是「这句话的依据可以指出来」，不是「这句话好听」。

**Why this priority**: 这是行级引用（⑦）的覆盖率底座；⑥ 松了，⑦ 再严也只能检查挂着的那几句。

**Independent Test**:
`docs/product/specs/fixtures/fail-bare.md` 多两句 20+ 字无 key 的话，看 ⑥ 的百分比。

**Acceptance Scenarios**:

15. **S4-15** — Given `docs/product/specs/fixtures/fail-bare.md`，
    Then `[⑥ 逐句]   FAIL  14 句：挂key 1 / 标推断 11 / 无归属 2（14%，须 ≤10%）`，
    并打印无归属句样本；其余各项 PASS，退出码 1。

16. **S4-16** — Given `docs/product/specs/fixtures/pass-min.md`，
    Then `[⑥ 逐句]   PASS  12 句：挂key 1 / 标推断 11 / 无归属 0（0%）`。
    ——【隐性】现状口径：按 `。！？` 切句（**不含 `；`**）、长度 `≥12` 才算一句、
    加粗小标题行与以冒号结尾的行直接跳过、`[推断]` 的判定词包括
    `[推断] / 按结构说 / 结构推断 / 古籍只给到 / 没有针对本盘`；
    一份切不出任何 ≥12 字句子的文档，输出
    `FAIL  0 句：正文没切出任何 ≥12 字的实质句，无法判定逐句溯源（0 句不再真空通过）`。

### User Story 8 - ⑦ 行级：引用必须落到行，且这句真是这行的意思 (Priority: P1)

`[KEY]` 只说明「用了这条判据」，说不清「这句是不是它支持的」。所以要求 `[KEY#n]`：
n 是判据 `logic` 数组里的第几行；验收取该行原文，与句子做**汉字 2-gram** 比对（繁简归一后），
该行 2-gram 被句子覆盖 `≥ 25%` 才算成立；不成立占比 `> 10%` 判失败；**一条引用都没有也判失败**。

**Why this priority**: 这是把「引用」从声明变成可验证断言的关键一步（自审 P3 的改造），也是整套验收里唯一能防「随便挂」的检查。

**Independent Test**:
五个夹具分别制造「缺行号 / 行号越界 / 重叠不足 / 零引用」四种失败。

**Acceptance Scenarios**:

17. **S4-17** — Given `docs/product/specs/fixtures/fail-oldstyle.md`（写成 `[KEY]` 无 `#n`），
    Then `[⑦ 行级]   FAIL  引用 1 处：成立 0 / 不成立 1（100%，须 ≤10%）`，
    原因为 `引用缺行号（旧格式，未落到行）`。

18. **S4-18** — Given `docs/product/specs/fixtures/fail-badline.md`（`#99`），
    Then 原因为 `行号 #99 不在 1..6`（6 是该 key 的 `logic` 长度），判不成立。

19. **S4-19** — Given `docs/product/specs/fixtures/fail-overlap.md`（引用句改成「今天天气不错，适合陪老婆出门散步散心」），
    Then 原因为 `行文 2-gram 重叠 0% < 25%`，判不成立。

20. **S4-20** — Given `docs/product/specs/fixtures/fail-nocite.md`（正文一个 `[KEY#n]` 都没有，全标 `[推断]`），
    Then `[⑦ 行级]   FAIL  正文没有任何 [key#行号] 引用（旧式 [key] 也算缺行号）`。
    —— 现状口径：`pass = (引用数 > 0) && (不成立率 ≤ 10%)`；
    阈值边界是「`< 25%` 才判失败」与「`> 10%` 才判失败」，等号都算过。

21. **S4-21** — Given `docs/product/specs/fixtures/pass-min.md`，
    Then `[⑦ 行级]   PASS  引用 1 处：成立 1 / 不成立 0（0%，须 ≤10%）`，
    即最小合格成品只需要**一条**成立的引用就能过 ⑦。

### User Story 9 - 退出码与判据库依赖 (Priority: P2)

退出码要能被 CI 直接消费：0=全过，1=有失败，2=用法错。
判据库（`data/rules/09-…json`）读不到时，⑦ 直接判失败并打印警告，不许静默跳过。

**Why this priority**: 影响的是自动化，不影响单次人工验收。

**Independent Test**:
分别制造「全过 / 一项失败 / 无参数」三种情况，核对退出码；再用 `--rules` 指向不存在的文件。

**Acceptance Scenarios**:

22. **S4-22** — Given 三种调用（`pass-min.md` / `fail-banned.md` / 无参数），
    Then 退出码依次为 **0 / 1 / 2**。

23. **S4-23** — Given `--rules /nonexistent.json`，
    Then 先打印 `⚠ 判据库读不到，第 ⑦ 项将判失败：/nonexistent.json: ENOENT: …`，
    ⑦ 判 FAIL 且不崩溃，退出码 1。
    ——【隐性】此时 ⑦ 的失败文案是 `正文没有任何 [key#行号] 引用`，
    即使正文里确实有引用；原因是判据库读不到时直接短路成 `noCite:true`。
    文案与真实原因不符，排障时以 `⚠` 那行为准。

## 4. 防绕过用例（R3 / R4 独立审计）

> R3 针对「把检查骗过去」的写法做了一轮收紧。下面每条是「坏输入 → 期望判定」，
> 均已实跑核对；判定不变或变得**更严**都算修复。这些不是新夹具，只是口径清单。

24. **S4-24** — 禁词拆词/零宽：把 `格局` 写成 `格 局`（插空格）、`格​局`（零宽）或全角空格 → ① 仍 `FAIL`（归一后命中，打印「拆词/零宽」）。

25. **S4-25** — 假 key 前缀：正文引 `[ZQ-JP2-GEJU-6#6]` 而包内只有 `ZQ-JP2-GEJU-63` → ⑦ `FAIL`「key 不在解读包里；key 不在判据库」；依据段写短 key → ② `FAIL`「有 1 条 key 在包内找不到」。

26. **S4-26** — key 大小写/全角：`[zq-jp2-geju-63#6]` 归一后 ② 能找到包内 key，但 ⑦ 按判据库原写法取不到 → `FAIL`；`[ＺＱ-…]` 不被识别为引用 → ⑦ `FAIL`「正文没有任何 [key#行号] 引用」。两种写法都不再静默漏检。

27. **S4-27** — ③ 插空格绕过：两份内容只差空格/零宽字符 → 仍判 `100.0%` 雷同（句子先做去空白/去零宽/去标点归一）。

28. **S4-28** — ③ 空文档「不雷同」：一份切不出 ≥8 字的句子 → `FAIL  无法比对（一份 N 句 / 一份 0 句，至少一侧没有 ≥8 字的句子）`，不再按 0% 判 PASS。

29. **S4-29** — ④ 自证藏在依据段/HTML 注释：把四柱、性别、日期只写在 `【本报告依据】` 之后或 `<!-- -->` 里 → ④ `FAIL` 缺三项（自证区只算依据段之前的可见正文）。

30. **S4-30** — ⑤ 空板块：`【健康】` 只有标题、没有正文 → ⑤ `FAIL`「空板块（只有标题、没有正文）：健康」，不再靠「板块数够 12」蒙混。

31. **S4-31** — ⑥ 变体标点：把句号写成 `｡` / `．` / `﹒` 或半角 `! ?` → 切句照常生效，句数/归属判定与 `。` 版本一致（不能靠换标点把多句并成一句、白送一处 key）。

32. **S4-32** — ⑦ 全角/非数字行号：`#６` 归一成 6 后照常核（不静默丢弃）；`#abc` 判不成立「行号「#abc」不是数字」。

33. **S4-33** — ④ 误伤修正：`性 别：女`（拆字写法）与「甲子年 乙丑月 丙寅日 丁卯时」（四柱带年月日时标签）都仍判 `PASS`——收紧不能误伤正常写法。
34. **S4-34** — 全角 `＃` 引用：把 `[KEY#6]` 写成 `[KEY＃6]` → ⑦ 先 NFKC 再扫，仍按 1 处真引用核（不再整条消失、74 不会变 73）。

35. **S4-35** — 格式不合规引用：`[KEY#]`、`[ZQ-X]` 等「以 `[ZQ-`/`[JP-` 开头但不是 `[KEY#n]`」→ ⑦ `FAIL`「引用格式不合规」，硬失败不放过。

36. **S4-36** — ① 拆词新变体：`格<LRM U+200E>局`、`格` 换行 `局` → ① `FAIL`（整篇 NFKC + 去 `\p{Cf}` + 去空白后比对）。

37. **S4-37** — ① 引文行尾夹带：依据段 `- KEY#n 标题… 格局和调候` → ① `FAIL`（按被引记录逐词豁免，不再整行放行）。

38. **S4-38** — ⑤ 单字蒙混：「日子过得还行」写满 12 个板块 → ⑤ `FAIL 未点名：…`（单字 `子/女/婚/病` 已从对象词表移除）。

39. **S4-39** — ⑥ 三处真空：结论写在首板块前、写成长 `###` 标题、或以冒号结尾 → 均计入 ⑥ 的句数（元信息只在首个 `【】` 前豁免；冒号句仅后跟列表时豁免）。

40. **S4-40** — 注释引用：把 `[KEY#n]` 只写在 `<!-- -->` 里 → ⑦ `FAIL`「正文没有任何 [key#行号] 引用」；① 仍扫注释，注释里的禁词照样算。

41. **S4-41** — 包首行无四柱：把夹具包首行改成「# 随便一个包名」→ ② `FAIL`，并标注 `［首行没有四柱］`。

42. **S4-42** — CLI 布尔反向：`--compact=false` 不得开 compact、`--explain=false` 不得开 explain；`--compact=maybe` → `参数错误` + 退出码 2。

43. **S4-43** — 路径类型：`--reading <目录>` / `--briefs <文件>` / 成品路径不存在 → 人话错误 + 非零退出（`verify` 不存在 → exit 2）。


## 5. 现状参数与阈值

| 参数 / 口径 | 现状 | 来源 |
|---|---|---|
| `--briefs <dir>` | 按成品「四柱 + 性别」精确匹配文件名 `四柱_性别_(brief\|compact).md`，并核包首行四柱；同一身份优先完整包；**未给或匹配不上即 FAIL**（没有包就是无法核验） | `findBrief()` |
| `--rules <file>` | 默认 `data/rules/09-朱鹊桥-解释判据.json` | `DEFAULT_RULES` |
| ① 禁词 | **85 条**，唯一真源 `src/out/banned.js` | `BANNED` |
| ① 豁免 | 依据段里「行首是判据 key」的引文行；打印豁免条数 | `CITATION_LINE_RE` |
| ④ 四柱 | 连续 4 组「天干+地支」，分隔符至多 3 个 | `PILLARS_SRC` |
| ④ 出生日期 | `(19\|20)YY[-/.年]M[-/.月]D` 且与「出生/公历/生日/生于」同行 | `DATE_RE` |
| ⑤ 板块下限 | `12` 个 `【】` 板块 | `MIN_SECTIONS` |
| ⑤ 对象词 | 由源码 `OBJECTS` 定义（R3 正收紧中：已从 34 扩到 47，去掉「子/女/婚/病」等单字假阳性、加入器官类词）。**本表不逐项镜像**，以 `tools/verify-interpretation.js` 的 `OBJECTS` 为准 | `OBJECTS` |
| ⑥ 句长阈值 | `≥12` 字 | `checkPerSentence` |
| ⑥ 归属率 | `≤ 0.10` | 同上 |
| ⑦ 行文重叠 | 该行 2-gram 被句子覆盖 `≥ 0.25` | `MIN_LINE_OVERLAP` |
| ⑦ 不成立率 | `≤ 0.10` | `MAX_BAD_CITE` |
| ③ 整句相似 | `< 0.10` | `overlapRatio` |
| ③ 句长阈值 | `≥8` 字 | `sentences()` |

## 6. 已知局限（现状就是这样，不当 bug）

1. **① 是封闭黑名单 + 一条口径豁免**【隐性】：换个同义词（如「印星」）即可绕过；
   依据段里「行首判据 key」的引文行按口径豁免（N-4），豁免条数会打印。
2. **② 现在必须给 `--briefs`**（HB-27）：未给直接 FAIL，不再有「只比 key 字面」的弱检查；
   代价是单文件验收必须显式带包目录。
3. **③ 只比整句**：同义改写、调语序即可绕过 10%。
4. **④ 只核格式**：不核「这四柱/日期是不是这张盘的」——验收端没有命盘，一致性由 `--out final` 检查。
5. **⑤ 的 12 是经验值**：取自两份真实成品的正文板块数；夹具为此补到 12 板块才能只违反一项。
6. **⑥ 与 ⑦ 的切句口径不一致**【隐性】：⑥ 按 `。！？` 切（`；` 不断句），⑦ 的 `sentenceAt` 按 `。！？；\n` 切。
   同一句话在两项里的「范围」不同，以分号连接的长句在两处会被切成不同粒度。
7. **夹具依赖 `fixtures/briefs/` 的最小包**：②⑦ 走夹具包，不走 `out/briefs`；
   `fixtures/dup/pass-min.md` 只用于 ③ 同名场景，不是独立夹具。
