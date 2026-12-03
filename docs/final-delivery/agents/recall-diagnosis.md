# 古籍按盘按题检索：召回诊断（只读）与改进方案

- 状态：`DIAGNOSIS / PROPOSAL_ONLY`。**未修改仓库任何既有源码、未做任何 git 操作**；本文只新建本文件。
- 日期：2026-12-02 ｜ 执行：agent-15（lead 委派）
- 被测对象：`gateway/classic-search.mjs` 的 `searchClassics()`（产品入口 `gateway/reading.mjs:166`，`system:'bazi'`，**`limit: 6`**）
- 评测器：`tools/eval-classic-recall.mjs`（口径冻结在 `data/eval/classic-recall-holdout*.v1.json` 的 `meta`）
- 数据：`classic-recall-holdout.v1.json` / `holdout2.v1.json` / `holdout3.v1.json`，各 15 条，合计 45 条
- 本文不做：不改检索实现、不调权重、不增删语料、不改金标、不把本次数字当验收结论。

---

## 0. 五行摘要

1. **三批全 FAIL**：`R_topic@10` = 12/15、14/15、13/15，合计 **39/45 = 86.7%**（阈值 95%），三批退出码均为 1。产品实际 `limit=6`，对应 **37/45 = 82.2%**。
2. **主指标偏乐观**：`R_topic` 只要 top-k 里**任何一段**含主题词即算命中；而金标段真正进 top-10 的只有 **20/45 = 44.4%**（`R_para` 21/45 ≈ 同一水平）。命中的 39 条里只有 21 条是金标段本身，其余 18 条 = 15 条「同书同词不同段」+ 3 条「他书同词」。
3. **两个最关键的失效是死代码，不是调参问题**：`gateway/classic-search.mjs:303` 的 `sectionTerms`、`:304` 的 `boostIds` **算完从不使用**；其中 `boostIds` 来自 `data/topics/topic-index.v1.json`（29 主题 / 118 条内容级锚点），而 6 条 miss 里有 **2 条的金标段正躺在这张索引里**（`yuanhai#49` ∈十神分类，`sanming#382` ∈流年）。
4. **6 条 miss 的归因**：排序/打分 4 条（金标原始词法名次 18/66/114/121）、单书配额 1 条（原始名次 8/10278 被「单书最多 3 条」挡掉）、查询无实词 1 条（`六壬最重什么`）。
5. **金标确有 5 类问题**（§5）：2 条金标指向标题/篇名，引擎结构性不可达；1 条金标是《四库提要》而非原典正文；2 个 gold id 跨批复用（holdout3 与 holdout1 不独立）；45 条共用同一副四柱，导致 3 条调候题按盘置顶到**错误章节**。

---

## 1. 运行环境与可复现性

### 1.1 Node 版本偏差（必须先声明）

| 项 | 要求 | 实际 |
|---|---|---|
| Node | `22.23.5`（`INSTALL_FOR_AGENT.md:3,53`、`docs/wz-master/evidence/v6/package-manifest.json` 固定） | **v24.22.3**（DSH 运行时自带 `/Users/bigcor/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node`）；本机另有 `/Users/bigcor/.local/node/bin/node` = v26.0.0 |

本机**没有** Node 22.23.5（未装 nvm/volta，`/opt/homebrew/Cellar` 无 node@22），且本次审查为只读、不允许安装运行时。
**影响评估**：被测代码是纯 JS 词法检索（`indexOf` + `Math.log`），无正则 lookbehind、无 `Intl`、无 `structuredClone`、无版本相关行为；三批结果对同一输入两次运行 **JSON 逐字节相同**（`sha256 3794be1b…b290acca`）。即便如此，**在 Node 22.23.5 上复跑一次是本节结果成立的前置条件**，未复跑前不得把数字写进发布证据。

### 1.2 复现命令

```bash
NODE=/Users/bigcor/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node   # 有 22.23.5 时替换此变量
for f in data/eval/classic-recall-holdout.v1.json \
         data/eval/classic-recall-holdout2.v1.json \
         data/eval/classic-recall-holdout3.v1.json; do
  $NODE tools/eval-classic-recall.mjs --gold "$f" --k 10,6 --out "/tmp/$(basename "$f").report.json"
done
```
退出码语义：0 = 达阈值；1 = 未达；2 = 金标/参数/语料无效。**本次三次均为 1**（是引擎未达标，不是金标不可解析）。

### 1.3 本次诊断的定位（重要）

- 三批 holdout 已被本次运行**消耗**。`holdout3` 的 `meta.kind` 原文是 `holdout3_frozen_unrun`（"未运行、未据此调参"），本次运行后该属性**永久失效**，holdout3 不再是盲集。
- 因此：**§4 的机制实验数字只能用来定位失效点，不能作为「改完达标」的证据，也不能用来选参数。** 任何改动必须在**新建第四批**上做一次性验证（§6）。

---

## 2. 三批 holdout 结果

### 2.1 汇总（`--k 10,6`，主口径 `R_topic@10`，阈值 0.95）

| 批次 | `R_topic@10` | `R_book@10` | `R_para@10` | miss@10 | `R_topic@6` | `R_book@6` | `R_para@6` | 退出码 |
|---|---|---|---|---|---|---|---|---|
| holdout1 | 12/15 = **80.0%** | 11/15 = 73.3% | 9/15 = 60.0% | Q07, Q12, Q15 | 11/15 = 73.3% | 8/15 | 6/15 | 1 |
| holdout2 | 14/15 = **93.3%** | 12/15 = 80.0% | 4/15 = 26.7% | Q07 | 13/15 = 86.7% | 11/15 | 4/15 | 1 |
| holdout3 | 13/15 = **86.7%** | 13/15 = 86.7% | 8/15 = 53.3% | Q03, Q06 | 13/15 = 86.7% | 13/15 | 7/15 | 1 |
| **合计 45** | **39/45 = 86.7%** | **36/45 = 80.0%** | **21/45 = 46.7%** | **6 条** | **37/45 = 82.2%** | 32/45 | 17/45 | 全 FAIL |

评测器 stderr 原样：

```
[classic-recall] v=classic-recall-holdout-v1  @6: R_topic 11/15=73.3% R_book 8 R_para 6 miss Q01,Q07,Q12,Q15 | @10: R_topic 12/15=80.0% R_book 11 R_para 9 miss Q07,Q12,Q15 → R_topic@10 80.0% 95% FAIL
[classic-recall] v=classic-recall-holdout2-v1 @6: R_topic 13/15=86.7% R_book 11 R_para 4 miss Q06,Q07          | @10: R_topic 14/15=93.3% R_book 12 R_para 4 miss Q07     → R_topic@10 93.3% 95% FAIL
[classic-recall] v=classic-recall-holdout3-v1 @6: R_topic 13/15=86.7% R_book 13 R_para 7 miss Q03,Q06          | @10: R_topic 13/15=86.7% R_book 13 R_para 8 miss Q03,Q06 → R_topic@10 86.7% 95% FAIL
```

### 2.2 主指标的宽松度（必须先看清，否则会误判「只差 8.3 个点」）

| 口径 | 结果 | 含义 |
|---|---|---|
| `R_topic@10`（门禁） | 39/45 = 86.7% | top-10 内**任一段**含 `expected_topic` 词，不限书 |
| `R_book@10` | 36/45 = 80.0% | 再要求来自 `expected_books` |
| `R_para@10` | 21/45 = 46.7% | 要求 `id ∈ gold_ids` |
| **金标段原始词法名次 ≤ 10**（关掉全部过滤/配额后重算） | **20/45 = 44.4%** | 与 `R_para` 互相印证 |

拆解 `R_topic` 命中的 39 条：**21 条**是金标段本身；**15 条**是「同书、同主题词、不同段」；**3 条**是「他书同词」（holdout1 Q03「男命的子嗣怎么取？」、holdout2 Q04「纳音是怎么来的？」、holdout2 Q06「文昌贵怎么查？」—— 例如 Q06 的 `R_topic` 由《五行大义》的「文昌」段满足，与 `expected_books`《三命通会》无关）。
→ 结论：**86.7% 不等于「能取到该条原文」，真实取证率约 47%。** 用户在解读里引用证据时，看的是 `R_para` 那一档。

---

## 3. 逐条 miss 归因

### 3.1 六条 miss 的判定依据

「金标原始词法名次」= 用**只读副本**把 `classic-search.mjs` 的三重过滤（`p.heading`、`len<10`、`strong()`+配额）全部拆掉、`limit` 放大到 20000 后，金标段在全候选里按现有 BM25 分数的名次。它回答的是「这条金标到底是没被召回、还是排序靠后被挡掉」。
（副本位于 `/tmp/recall-diag/engine/`，`data/`、`topics/` 用符号链接指回仓库；仓库文件未改动。）

| # | 查询 | 金标 | 金标长度 | 原始名次/候选 | 金标分 vs 首位分 | 金标命中词 | 归类 |
|---|---|---|---|---|---|---|---|
| h1 Q07 | 官和杀、正财和偏财怎么分？ | `yuanhai#49` | 181 | **18 / 10278** | 34.22 vs 45.56 | 偏财/正财/官/杀/财 | 词表不匹配（排序靠后） |
| h1 Q12 | 旺衰到底怎么判断才不是死法？ | `ditiansui#90` | 224 | **114 / 10278** | 9.29 vs 37.68 | **仅 旺、衰、未** | 词表不匹配（复合词方向） |
| h1 Q15 | 太岁在命理里怎么论？ | `sanming#382` | 291 | **66 / 10278** | 5.35 vs 30.00 | **仅 太岁、未** | 词表不匹配（领域词缺）+ 主题索引未接通 |
| h2 Q07 | 花甲子六十甲子怎么排？ | `sanming#39` | 700 | **8 / 10278** | 18.79 vs 27.36 | 花甲/甲子/六十/干支字 | **配额**（单书上限 3 条） |
| h3 Q03 | 伤官在十神里怎么分？ | `yuanhai#49` | 181 | **121 / 10278** | 20.23 vs 43.51 | 伤官/伤/官/神 | 词表不匹配（原文无「十神」二字） |
| h3 Q06 | 六壬最重什么？ | `liuren-daquan#5` | 329 | **40 / 6448** | 13.29 vs 22.71 | 仅 六壬、干支字 | 查询无实词 + `strong()` 过滤 |

候选池规模差异（10278 vs 6448 vs 464）来自 `system` 过滤：八字 4 部书 10,158 条非标题段 + 穷通 120 条 = **10,278**；六壬 1 部书 **6,448** 段；奇门 1 部书 **464** 段（诊断副本保留了 <10 字的短段，只跳过 heading，所以数字比线上池子大）。

### 3.2 逐条说明

**① h2 Q07「花甲子六十甲子怎么排？」— 配额误杀（唯一一条「纯配额」问题）**
金标 `sanming#39`（《三命通会·论纳音取象》，700 字）**原始名次第 8**，完全在 top-10 内。但排序前三位是 `sanming#2400`(88c)、`sanming#5040`(43c)、`sanming#3464`(32c)，三段都出自《三命通会》，触发 `classic-search.mjs:362` 的 `if (n >= 3) continue;`，金标作为第 4 条同书结果被整段丢弃。
**反证**：仅把该常量改成 9999（其余不动），holdout2 的 `R_topic@10` 从 14/15 变 15/15，本条件命中。这说明「配额」确实是本条的**唯一**拦截原因。
注意 `:357` 的注释写「同一本书最多占 **2** 条」，代码是 3 —— 注释与实现已经不一致。

**② h1 Q12「旺衰到底怎么判断才不是死法？」— 复合词方向**
金标正文写的是「**衰旺**之真机」（`ditiansui#90`），查询写的是「**旺衰**」。`termsOf()` 按 2-gram 切分，只产出 `旺衰`（LEXICON 权重 3）而原文没有这个词，金标实际只命中 `旺`、`衰` 两个单字（权重 1.5，且在 1 万段里 idf 很低）→ 金标分 9.29，首位 37.68，名次 114。
这不是标注错误（主题词 `衰旺` 逐字在金标段中，评测器 `validateGold` 通过），是**检索词生成没有处理异序复合词**。

**③ h1 Q15「太岁在命理里怎么论？」— 领域词缺失 + 内容级索引没接线**
金标 `sanming#382`「夫太嵗者年中天子…」只命中 `太岁`（繁简归一后）与 `未` 两个词。`太岁` **不在 `LEXICON`（:169-181）**，也不是 `SINGLE`（:182），只能拿 2-gram 权重 1。
而 `data/topics/topic-index.v1.json` 的 **「流年」主题第 4 条就是 `sanming#382`**，`keywords` 含 `太岁`，`topicBoostIds(question)`（:50-59）在本题**能正确命中**——但它的返回值 `boostIds`（:304）从未参与打分（见 §4 F1）。

**④ h1 Q07 / h3 Q03（同一金标 `yuanhai#49`）— 原文没有「十神」这个词**
金标「一曰官，**分之阴阳**，曰官、曰杀…二曰财，分之阴阳，曰正财、偏财…」是十神的**例举式**表述，全文无「十神」二字；查询侧「十神」「怎么分」都落不到原文用词上。
两张应答对照很说明问题：
- h3 Q03 的查询含「十神」，`topicBoostIds` 能命中「十神分类」主题且其**第 1 条就是 `yuanhai#49`** → 接通 `boostIds` 即可（§4 实测 P +1、这条从 miss 转 hit 的路径存在）。
- h1 Q07 的查询「官和杀、正财和偏财」不含任何 `topic.keywords`（该主题关键词是 十神/正官/七杀/食神），`topicBoostIds` 返回空 → 需要 `TERM_SYNONYMS` 层的概念归一，而这一层实测几乎不触发（见 §4 F3）。

**⑤ h3 Q06「六壬最重什么？」— 查询没有可检索实词**
`termsOf` 只产出 `六壬`(1)、`最重`(1)、`重什`(1)，全是 2-gram 且无领域词。金标「…六壬所重，莫过于天乙贵神…」只命中 `六壬`。
随后 `:354-355` 的 `strong()` 要求「至少命中 1 个 LEXICON/SINGLE/TOPIC_WORDS 词」，`六壬` 不在任何一个集合里，金标段被过滤；同一查询下能过 `strong()` 的段落只有 3 条 —— 这正是产品给「六壬」返回 3 条证据的原因（与配额叠加）。
同理，`data/topics/topic-index.v1.json` 有「六壬天乙」主题（关键词含 `天乙`），但本题查询不含 `天乙`，仍需概念归一。

**⑥ 「章节错位」不是主因，但确实存在**
24 条 `R_para` 未命中的查询里，只有 3 条的金标章节出现在 top-10（h1 Q02、h2 Q05、h3 Q03），其余 21 条**连章节都没进 top-10**。
需要额外警惕：**`chapter` 字段本身不可信**。例如 `yuanhai#49` 内容是十神分类，`chapter` 却是「《论五行生剋制化》各有所喜所害例」；`yuanhai#510` 内容是女命子息，`chapter` 是「论印綬》」。`classic-search.mjs:322-324` 的「章节命中加 2×weight」建立在这个错位字段上，会奖励错误章节（§4 F6）。

---

## 4. 结构性失效清单（代码级，非调参）

以下每条都给了行号与本次实测证据。F1–F3 是**死代码/失效逻辑**，F4–F7 是**设计口径**问题。

### F1 `boostIds`（内容级主题索引）从未使用 —— 影响最大

`gateway/classic-search.mjs:304` 计算 `const boostIds = topicBoostIds(question);`，此后再无任何引用（全文件仅此一处）。
后果：`data/topics/topic-index.v1.json`（`meta.version=topic-index-v1`，29 主题、118 条内容级锚点、中文人工校验的 `quote`）**对检索完全无用**。而 6 条 miss 中：
- `sanming#382` ∈「流年」主题第 4 条（h1 Q15 金标）
- `yuanhai#49` ∈「十神分类」主题第 1 条（h3 Q03 / h1 Q07 金标）

**实测**（只读副本，机制验证）：
| 变体 | `R_topic@10` | `R_book@10` | `R_para@10` |
|---|---|---|---|
| 基线 | 39/45 | 36/45 | 21/45 |
| 接通 `boostIds`（命中 +5 分） | 39/45 | 36/45 | **22/45** |
| 接通 `boostIds` 且改成「主题层」置顶（score=max(score,90)，仿 `:349` 穷通置顶） | **36/45 ↓** | 34/45 | 18/45 |

→ 结论：**这条索引是关键资产，但「置顶」会挤掉原本正确的词法命中**（穷通的 100 分置顶已经有一层，多层置顶会互相踩）。正确做法是「补分/并入候选」而不是「另开一层」；具体分值属超参数，须在 dev 集上定（§6），**不得用 holdout 定**。

### F2 `sectionTerms`（章节/命题路由词）从未使用，且声明位置就是错的

`gateway/classic-search.mjs:303` `const sectionTerms = topicSectionsOf(question);` —— 同样全文件仅此一处。
更隐蔽：它被声明在 `:279`（`const terms = ...`）**之后**。也就是说，即使有人「顺手用一下」这个变量，也**不可能进入检索词**——`merged`→`terms` 的物化已经完成。
`TOPIC_SECTIONS`（:94-116，12 组章节词：十神/神煞/大运/六亲/纳音/太岁/刑冲/疾病/婚姻/子嗣/贵人/起运）因此**完全无效**。
**实测**（把路由词正确地并入 `merged` 之后）：`R_topic` 39→**40/45**、`R_book` 36→**38/45**、`R_para` 21→**22/45**，holdout3 从 13/15 到 14/15。这是全部单项实验里最好的一组。

### F3 `TERM_SYNONYMS` 的触发条件与分词粒度不匹配，实测几乎不触发

`:274-278` 用 `TERM_SYNONYMS[x]` 对 `merged` 的**键**做精确等值查表，而键来自 2-gram 切分（`女命`、`官和`、`和杀`…）。表的键是整词（`女命`、`夫星`、`子息`、`疾病`、`寒暖`…，:136-148）。
45 条查询里只有 h1 Q01「**女命**伤官多会剋夫吗？」能产出 `女命` 这个 2-gram → **1/45 触发**。这条同义扩展基本是死的。

### F4 单书体系被「单书最多 3 条」硬截成 3 条

`catalog.json` 的体系分布：八字 4 部、其余 **meihua / liuyao / daliuren / ziwei / qimen 各 1 部**（7 个体系里 5 个是单书）。
`:358-366` 的配额逻辑在单书体系下等价于 `top-k = min(k, 3)`。实测 `searchClassics({system:'daliuren', limit:10})` 只返回 **3 条**；`system:'qimen'` 同样只返回 3 条。
产品 `reading.mjs:166` 固定 `system:'bazi'` 所以暂时没暴露；但 `corplay_knowledge`/按体系问卦的入口会直接吃到这个上限。
**实测**：直接删掉配额（9999）→ `R_topic` 39→40/45（修好 h2 Q07），但 `R_book` 36→**32/45**、`R_para` 21→20（多样性保护被一并删掉了）。所以不能简单删，要改成「按书数自适应上限 + 名额没满时回填」（§6 I3）。

### F5 20.5% 的段落因为 `len < 10` 不进索引

`:290` `if (p.text.trim().length < 10) continue;`。
全库统计：24,495 段里 **5,025 段（20.5%）长度 < 10**，其中 **509 条是 `heading:true`**，**4,516 条是正文**（不是标题）。
分书看更严重：《六壬大全》6,504 段里 **2,469 段（38%）** < 10 字未入索引；《梅花易数》983 段里 356 段（36%）；《渊海子平》2,467 段里 395 段。
→ 这不是「过滤噪声」，是**整本书的短断语/短口诀被排除在取证范围之外**。金标里已有 2 条落在这条线下（§5 G1/G2）。

### F6 长段/命例残片的过度表示 + `chapter` 错位加权

- **长段偏差**：候选池里 ≥600 字的段落只占 **1.3%**（263/19,525），却占了 top-10 槽位的 **11.5%**（38/331）——约 **9 倍**过表示。`b = 0.3`（:306）比标准 BM25 的 0.75 弱得多，长段靠「覆盖词多」取胜。
- **命例残片**：《三命通会》有 **343 段**干支密度 > 0.35（如 `sanming#2400`：`"甲子日甲子时子遥巳格年月无庚辛申酉丑绊午冲离祖自立贵…"`）。单段 `sanming#2400` 出现在 **15/45** 条查询的 top-10 里；`sanming#5040` 14 次、`sanming#3464` 10 次——三段占掉 331 个槽位里的 39 个（11.8%）。原因之一是 `chartTerms` 给每个干支字 0.3 权重（:236-242），而 45 条查询共用同一副四柱（§5 G5），这些干支字恰好被命例残片拉满。
- **注意**：`catalog.json` 的 `meta.note` 声称「**命例表格残片已剔除**」，与实测（343 段）不符。
- **章节加权建在坏字段上**：`:322-324` 的「命中 chapter 加 2×weight」使用 `p.normChapter`，而 `chapter` 存在错位（§3.2 ⑥）。

### F7 门禁指标本身偏松（不是 bug，是口径）

`R_topic` 允许「任一段含主题词」，实测被「同书他段」满足 15 条、被「他书」满足 3 条。用 86.7% 去对 95% 门禁，谈的是「主题词是否出现」，不是「原文是否取到」。`R_para` 46.7% 才接近产品价值。改口径必须**在第四批之前冻结**，且新旧口径同时报（§6）。

---

## 5. 金标问题（单独列出，未擅自改动）

以下 5 条建议**由 lead 决定是否修订**；本次一律只记录证据，不动文件。

### G1 holdout2 Q05 的金标是一个**标题节点**，结构性不可达

- 金标：`sanming#363`，`heading: true`，正文 `"论大运"`（3 字），`chapter: "论大运"`。
- 引擎在 `:289` 直接 `if (p.heading === true) continue;`，`:290` 再挡一次 `<10`。
- **证据**：拆除全部过滤后重算，该金标名次为 **-1（完全不在候选里）**，是 45 条中唯一一条「连候选都进不去」的。
- 同时暴露评测器缺口：`validateGold()` 校验了 `id` 可解析、主题词逐字在段中、体系一致，**但没有校验 `heading !== true` 与 `len >= 10`**，所以这条「不可能命中」的金标一路通过了校验。

### G2 holdout2 Q08 的金标是一个**篇名**

- 金标：`meihua#55`，正文 `"体用生克篇之一"`（7 字），`heading: false`（所以躲过了 G1 那类检查），但仍是篇目名而非段落正文。
- 因 `<10` 被 `:290` 排除，同样不可达（R_para 恒为 miss；R_topic 靠 `meihua#702` 的「体用」勉强过）。

### G3 holdout3 Q06 的金标是《四库提要》，不是六壬原典正文

- 金标：`liuren-daquan#5`，`chapter: "提要"`，正文「要其博综简括，固六壬家之总汇也。惟是六壬所重，莫过于天乙贵神…」——这是《四库全书总目》馆臣的评述。
- 用它考「六壬最重什么？」等于把「查原典」换成「查提要」。四库提要是合法公版文献，但它**不是术数原典**，混进 `liuren-daquan.json` 的段落流后，会让「原典召回」这一指标名不副实。建议：要么改金标到六壬正文条目，要么在 catalog 里把提要段标 `role: 'preface'` 并可选择排除。

### G4 跨批复用 gold id → holdout3 与前两批不独立

| gold id | 出现位置 | 说明 |
|---|---|---|
| `yuanhai#49` | holdout1 Q07、holdout3 Q03 | 同一段，两种问法（官杀/财 vs 伤官），主题词都是「分之阴阳」 |
| `ditiansui#90` | holdout1 Q12、holdout3 Q11 | holdout1 问「旺衰怎么判断」（miss），holdout3 问「理气进退是什么意思」（hit，rank 0）——**同一段，换个问法就从 miss 变 hit** |

后者尤其值得注意：它证明「同一金标下的成败取决于问法是否贴近原文用词」，而不是独立样本。holdout3 的 15 条里有 2 条（13%）在复测前两批的同一段，作为「独立验证批」的效力要打折扣。

### G5 45 条共用同一副四柱，与 3 条调候题自相矛盾

- 45 条查询的 `pillars` **全部**是 `["甲辰","癸酉","甲午","辛未"]`（distinct = 1）。
- 但 holdout3 Q13 问「**辛金生正月**调候用什么？」、holdout Q14 问「**丙火生十月**调候用什么？」、holdout2 Q15 问「**壬水生于五月**调候用什么？」——问题自带另一副盘。
- 后果：`:346-349` 的「按日干+月支把穷通条目置顶（score=100）」用固定盘算出 `甲+酉`，于是 **`qiongtong#论甲生酉月` 被强行顶到 rank 0**，实测三题全部如此：

| 查询 | 问题自述 | 置顶结果 | 正确条目 |
|---|---|---|---|
| holdout Q14 | 丙火生十月 | `qiongtong#论甲生酉月` @rank0 | `qiongtong#论丙生亥月`（靠词法 rank3 才进） |
| holdout2 Q15 | 壬水生于五月 | `qiongtong#论甲生酉月` @rank0 | `qiongtong#论壬生午月`（rank4） |
| holdout3 Q13 | 辛金生正月 | `qiongtong#论甲生酉月` @rank0 | `qiongtong#论辛生寅月`（rank4） |

即：**这三条 query 的 top-1 是错的，但因为 R_topic 只看 top-10，门禁没抓到。** 建议：要么让 `pillars` 与问题描述一致，要么当问题正文已明确给出「X 干生 Y 月」时以正文为准、不要用盘面覆盖。

### G6 其他记录性事实（不一定是错误，但影响解释）

- 每条 `gold_ids` 只有一个 id，而 `expected_topic` 主题词在全库多处出现 → `R_topic` 可被他书/他段满足（§2.2，共 18 条）。
- `catalog.json` 的 `meta.checked = false`，且 `books[*].checked = false` → 语料**未经校勘**。本轮所有结论只能说明「可检索性」，不能说明「文本正确」。
- 评测器 `validateGold` 的 `meta.labeling` 强校验 `single_labeler_no_blind_review`，这一点值得保留：**没有盲审，95% 就不该被当作终值**。

---

## 6. 改进方案（6 项，含代码位置 / 示例 diff / 预期影响 / 风险）

> 全部改动都落在 `gateway/classic-search.mjs` 一个文件（I5 另加一个离线脚本）。
> **每项的 diff 只是「示例补丁」，用于评审；本次未应用、未提交。**
> **预期影响一栏的百分数是「机制是否有效」的诊断值，来自已被污染的 holdout，不得当作验收增益。** 超参数（加分值、阈值）一律留给 dev 集决定（§7）。

### I1 接通内容级主题索引 `boostIds`（最高优先）

- **位置**：`gateway/classic-search.mjs:304`（声明）、`:326` 前（打分循环收尾）
- **现状**：算了不用（F1）。
- **示例 diff**

```diff
@@ -323,6 +323,11 @@
     for (const { term, weight } of terms) {
       if (chapter.includes(term)) { score += 2.0 * weight; if (!matched.includes(term)) matched.push(term); }
     }
+    // F1：boostIds 由 topicBoostIds() 产出（data/topics/topic-index.v1.json），
+    // 但原实现只声明不使用。这里做「补分」而非「置顶」——置顶会挤掉正确的词法命中（实测 -3 条）。
+    // BOOST_TOPIC 属超参数，必须在 dev 集上选定，禁止在 holdout 上选。
+    if (boostIds.has(p.id)) { score += BOOST_TOPIC; matched.push('主题索引'); }
     if (score <= 0) continue;
```
```diff
@@ -305,6 +305,7 @@
   const k1 = 1.2;
   const b = 0.3;
+  const BOOST_TOPIC = 5;   // ← dev 集调，见 §7；holdout 只做一次性验证
```

- **预期影响**：`R_para` 21→22/45。逐条看：**修好 h3 Q03（T/B/P 全转 hit），但让 h2 Q09「六爻应爻代表什么？」从 T/B 双 hit 变全 miss**（`boostIds` 命中的六爻主题段落把 `zengshan#15` 挤出 top-10），两者相抵，`R_topic` 净变化为 0。
  **这条最需要警醒**：它同时说明「接通主题索引有效」与「分值没选对会误伤」。`BOOST_TOPIC` 必须在 dev 集上选，不能靠 holdout。
  另：h1 Q15 单靠 +5 分不够（金标分 5.35 + 5 = 10.35，首位 30.0），需与 I4 的领域词权重一起才可能生效。
- **风险**：中。列表里 118 个锚点是人工挑的，若锚点选偏会把「主题相关的次段」顶上来并把正确片段挤掉（h2 Q09 就是实例）；`boostIds` 为空时行为不变（退化安全）。
- **回滚**：单行删除，零迁移。

### I2 把 `sectionTerms` 挪到正确位置并真正并入检索词

- **位置**：`gateway/classic-search.mjs:279`（terms 物化前）、`:303`（删除原声明）
- **现状**：声明在 terms 之后，永远无效（F2）。
- **示例 diff**

```diff
@@ -273,6 +273,11 @@
   for (const x of [...merged.keys()]) {
     for (const syn of TERM_SYNONYMS[x] || []) {
       if (!merged.has(syn)) merged.set(syn, 1.5);
     }
   }
+  // F2：TOPIC_SECTIONS 的章节/命题词必须在 terms 物化之前并入 merged。
+  // 原实现把它算在 L303（terms 之后），即使引用也进不了检索词。
+  for (const t of topicSectionsOf(question)) {
+    if (!merged.has(t)) merged.set(t, 2.0);
+  }
   const terms = [...merged.entries()].map(([term, weight]) => ({ term: norm(term), weight }));
```
```diff
@@ -300,7 +305,6 @@
   const df = new Map();
-  const sectionTerms = topicSectionsOf(question);   // ← 删掉：已在上面并入 merged
   const boostIds = topicBoostIds(question);
```

- **预期影响**：本次诊断里**最好的一项**——`R_topic` 39→40/45、`R_book` 36→38/45、`R_para` 21→22/45，holdout3 13→14/15。因为它是「让既定设计生效」，不是改参数，属于 bug fix 而非调参。
- **风险**：低-中。`TOPIC_SECTIONS` 里「刑冲」这一组词极短（刑/冲/合/害/破），单字进检索词会带来明显噪声；建议这一组只保留双字（刑冲/合冲/六合/三合），或者给单字 2.0 的权重前先过 `LEXICON` 白名单。
- **回滚**：删 3 行。

### I3 配额改为「按书数自适应上限 + 名额回填」

- **位置**：`gateway/classic-search.mjs:357-366`
- **现状**：单书体系 `top-k = min(k,3)`（F4）；注释还写着「最多占 2 条」。
- **示例 diff**

```diff
@@ -355,15 +355,24 @@
   const filtered = hits.filter((h) => h.text.trim().length >= 10 && (strong(h) || (h.text.trim().length >= 30 && h.matched.length >= 2)));
   filtered.sort((a, b) => (b.score - a.score) || cmp(a.book_id, b.book_id) || cmp(a.id, b.id));
-  // 单书配额：同一本书最多占 2 条，避免一本书垄断 top-k（召回审查的已知问题）
+  // 单书配额：避免一本书垄断 top-k。
+  // 原实现写死 3 条，在「单书体系」（meihua/liuyao/daliuren/ziwei/qimen 各 1 部）里
+  // 等价于把 top-k 截成 3 条 —— 配额应表达「不得垄断」，不是「只能取 3 条」。
   const picked = [];
   const perBook = new Map();
+  const used = new Set();
+  const bookCount = new Set(filtered.map((h) => h.book_id)).size;
+  const cap = Math.max(3, Math.ceil(limit / Math.max(1, bookCount)));
   for (const h of filtered) {
     const n = perBook.get(h.book_id) || 0;
-    if (n >= 3) continue;
-    picked.push(h);
+    if (n >= cap) continue;
+    picked.push(h);
+    used.add(h);
     perBook.set(h.book_id, n + 1);
     if (picked.length >= limit) break;
   }
+  // 名额没占满（单书/双书体系）时回填，避免 top-k 短于 limit
+  for (const h of filtered) {
+    if (picked.length >= limit) break;
+    if (used.has(h)) continue;
+    picked.push(h);
+  }
```

- **预期影响**：单书体系 top-k 从 3 恢复到 10（产品体验层面的直接改善）；bazi 四部书时 `cap = max(3, ceil(10/4)) = 3`，**不改变现有八字行为**。实测 `R_para` 21→22/45，增量来自 **holdout2 Q13「奇门九星是什么？」**（该金标在无配额时位于第 7 位，被 3 条上限整段截断后完全不可见；放开后回到 top-10）。`R_topic`/`R_book` 不变。
- **风险**：低。回填可能带回长段/命例残片（与 F6 耦合）；建议 I3 与 I6 的 `format:'table_fragment'` 标记一起上。
- **回滚**：恢复 3 行。

### I4 领域词表与同义层修好（太岁/六壬/花甲等 + 异序等价对）

- **位置**：`gateway/classic-search.mjs:169-181`（LEXICON）、`:136-148`（TERM_SYNONYMS）、`:274-278`（触发条件）
- **现状**：`太岁`、`六壬`、`花甲`、`天乙` 等常用命题词不在 LEXICON；同义表按整词精确查表，1/45 触发（F3）。
- **示例 diff（触发条件）**

```diff
@@ -271,9 +271,15 @@
   }
-  // 同义扩展：问题里出现现代词时，把古籍常用词一并作为检索词（权重 1.5）
-  for (const x of [...merged.keys()]) {
-    for (const syn of TERM_SYNONYMS[x] || []) {
-      if (!merged.has(syn)) merged.set(syn, 1.5);
-    }
-  }
+  // 同义扩展：原实现用「terms 的键」精确匹配 TERM_SYNONYMS 的键（女命/夫星/子息…），
+  // 但 terms 是 2-gram 切分结果，精确等值几乎永不成立（实测 45 条仅 1 条触发）。
+  // 改为「问题原文包含键」触发；并补人工确认的异序等价对（不做盲目字序反转，
+  // 盲反转会把「正财→财正」这类非词也塞进检索词，实测反而污染 h1 Q07）。
+  for (const [key, syns] of Object.entries(TERM_SYNONYMS)) {
+    if (!question.includes(key)) continue;
+    for (const syn of syns) if (!merged.has(syn)) merged.set(syn, 1.5);
+  }
+  for (const [a, b] of REVERSE_EQUIV) {
+    if (question.includes(a) && !merged.has(b)) merged.set(b, 2.0);
+  }
```
```diff
@@ -147,6 +147,14 @@
  事业: ['官', '职', '贵'],
 };
+// 异序等价：古籍常写 A，现代常写 BA。只收人工逐条确认过的对，不做算法反转。
+const REVERSE_EQUIV = [
+  ['旺衰', '衰旺'],     // 滴天髓「衰旺之真机」，现代问「旺衰」
+  ['出干', '干出'],
+  ['藏支', '支藏'],
+];
```
```diff
@@ -178,6 +186,10 @@
   '贵人','禄马','阳刃','羊刃','从格','化格','专旺','身强','身弱','中和','战局',
+  // 以下补自本次诊断中「只在 2-gram 档、拿不到领域词权重」的命题词（逐条人工确认属命理术语）
+  '太岁','太歲','花甲','天乙','六壬','月将','三传','四课','命宫','星曜','互卦','变卦',
 ]);
```

- **预期影响**：h1 Q12（旺衰→衰旺）与 h1 Q15（太岁入领域词）的分数档位从「单字 1.5」升到「领域词 3」，方向正确但**单独看不一定过线**（h1 Q15 金标分 5.35，首位 30.0，量级差太远——它真正的解法是 I1 的主题索引）。同义层修正的代理实验（盲目字序反转）只 +1 `R_topic`，且同时污染 h1 Q07，所以「异序等价」只能做人工白名单、不能做算法反转；真实增益要在第四批上测。
- **风险**：中。扩 LEXICON 会改变所有查询的权重分布，可能连带影响目前命中的 39 条（这是「不得在 holdout 上调参」的典型雷区）。**建议把 LEXICON 扩充拆成独立提交，在第四批上单独验证。**
- **回滚**：三处均为新增常量/分支，删除即回到原行为。

### I5 让短段可检索（离线合并「证据窗口」，而不是放宽 `len<10`）

- **位置**：`gateway/classic-search.mjs:290`；新增离线脚本 `tools/merge-classic-units.mjs` + `data/classics/units/`
- **现状**：4,516 条正文段（18.4%）永远不可检索（F5）；金标 G1/G2 就落在这条线下。
- **为什么不在检索时放宽阈值**：实测把 `len<10` 改成 `len<1`（短段直接进候选），`R_topic` 39→**38/45**、`R_para` 21→20，**变差**——短段本身是噪声，问题不是「没进池」，而是「进了池也只是一地碎片」。
- **正确做法（示例补丁，离线一次性）**：

```js
// tools/merge-classic-units.mjs（新增，只生成新文件，不改任何既有 json）
// 规则：同一 chapter 内相邻段落，累计汉字 < 40 的，合并为一个「证据窗口」。
//   - 窗口 id 取窗口内最长子段的 id（保持金标可回指）
//   - 附 member_ids / locator 起止，prov 里如实标注 'unit=merged'
//   - 单段 >= 40 的正文不合并，标题（heading:true）不进窗口正文，只做 chapter 上下文
// 输出：data/classics/units/<book>.json ；catalog.json 的 file 字段改指向 units（新字段 units_file，保留原 file）
```

```diff
@@ -288,6 +288,10 @@
     for (const p of data.paragraphs) {
       if (p.heading === true) continue;
-      if (p.text.trim().length < 10) continue;
+      // F5：4,516 条正文段（18.4%）因 <10 字永不入索引。
+      // 放宽到 >=10 字并不够（实测直接放宽反而 -1 条），必须先离线合并成「证据窗口」（I5 主补丁），
+      // 这里只是配合：窗口化的语料本身已 >=10 字，此判定保留作为兜底。
+      if (p.text.trim().length < 10 && !p.unit_id) continue;
       pool.push({ entry, p, text: p.norm || p.text });
     }
```

- **预期影响**：把可检索段从 19,525 提到约 23,800（+22%），六壬/梅花/三命通会的短断语首次进入取证范围；`prov` 里必须标 `unit=merged` 并给出 `member_ids`，否则「逐字来自底本」的承诺会被破坏。
- **风险**：**高**。证据单位变了 → 现有 45 条金标 id 的语义随之改变（指向窗口 vs 指向原段），**必须重标金标**。因此 I5 不应与 I1/I2 同批发；且必须在第四批**之前**定稿，否则第四批的金标口径会漂移。
- **回滚**：`catalog.json` 保留原 `file` 字段，`file` 指回原 json 即还原。

### I6 命例残片与章节加权（数据标记 + 条件加权）

- **位置**：`gateway/classic-search.mjs:322-324`（chapter 加权）、`tools/import-classics.mjs`（新增 `format` 标记）
- **现状**：≥600 字段 9 倍过表示；`sanming#2400` 单段出现在 15/45 条查询 top10；`chapter` 错位却在加权（F6）。
- **示例 diff**

```diff
@@ -319,7 +319,12 @@
       score += weight * idf * (tf * (k1 + 1)) / (tf + k1 * (1 - b + (b * lens[i]) / avgLen));
       matched.push(term);
     }
-    const chapter = p.normChapter || p.chapter || '';
+    // F6：yuanhai 的 chapter 存在错位（十神正文被标成「各有所喜所害例」），
+    // 无条件按 chapter 加 2×weight 会奖励错误章节。
+    // 改为：仅当 chapter 与正文确有 2-gram 重叠时才计价（重叠说明章节标签可信）。
+    const chapter = p.normChapter || p.chapter || '';
+    const chapterTrusted = chapter && overlaps(text, chapter);
     for (const { term, weight } of terms) {
-      if (chapter.includes(term)) { score += 2.0 * weight; if (!matched.includes(term)) matched.push(term); }
+      if (chapterTrusted && chapter.includes(term)) { score += 2.0 * weight; if (!matched.includes(term)) matched.push(term); }
     }
```
```diff
@@  // import-classics.mjs 生成段落时增加格式标记（只加字段，不改正文）
+    // 命例/排盘表格残片：干支字符占比 > 0.35 且长度 > 40
+    const GZ = /[甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉戌亥]/;
+    const gzRatio = [...txt].filter((c) => GZ.test(c)).length / Math.max(1, [...txt].length);
+    format: gzRatio > 0.35 && txt.length > 40 ? 'table_fragment' : 'prose',
```

- **预期影响**：把 `sanming#2400/#5040/#3464` 这类 3 段（占 331 个槽位的 11.8%）从默认可选里降权，给真正的论述段让位。**但 `b` 不能单独动**：本次实测把 `b` 0.3→0.75（标准 BM25）单项是 **-8.9pp**（39→35/45）。这说明「长段压制」必须和「短段窗口化（I5）」成对上线，否则会两头挨打。
- **风险**：中。`overlaps()` 是新增判定，阈值需 dev 集选；`table_fragment` 只加字段不改内容，原始 json 不动，可安全灰度。
- **回滚**：`chapterTrusted` 恒 true 即还原。

### I7（口径）主指标建议改成 `R_para`/`R_unit`，但必须在第四批之前冻结

- **位置**：`tools/eval-classic-recall.mjs` 的 `summarize()`/`gate`、以及三份 holdout 的 `meta.threshold`
- **现状**：`R_topic@10` 86.7% vs 金标真进 top10 44.4%（F7）。拿 86.7% 对 95%，等于用松口径宣称能力。
- **建议**：第四批的 `meta` 里同时冻结两套门禁——`R_topic@10 ≥ 0.95`（沿用，保持可比）**且** `R_para@10 ≥ 0.60`（新增，反映真实取证）。两套同时报，任一套不达即 FAIL。
- **风险**：**这是最容易变成「改指标而不是改系统」的地方**。必须在第四批标注**之前**写进 `meta` 并提交，事后调阈值一律无效。

---

## 7. 验证协议：新建第四批（不可绕过）

### 7.1 硬约束

1. **不得在 holdout1/2/3 上调参、选权重、挑阈值、决定哪个改动上线。** 这三批已被本次诊断消耗（尤其 holdout3 的 `frozen_unrun` 属性已失效），任何在其上做的「改完变好了」都不构成证据。
2. 上述 I1–I7 的**超参数**（`BOOST_TOPIC`、`REVERSE_EQUIV` 是否保留、`overlaps` 阈值、`cap` 公式、`b` 取值）只能在**新建 dev 集**上选定。
3. **holdout4 是一次性的验收集**：标注冻结 → 跑一次 → 数字原样入报告，不得回改检索再跑同一批。

### 7.2 数据集划分（建议）

| 集合 | 规模 | 用途 | 规则 |
|---|---|---|---|
| `classic-recall-dev.v1` | 20 条 | 选超参数、判断改动是否值得上 | 可反复跑；**与 holdout1/2/3 不得共享 gold id** |
| `classic-recall-holdout4.v1` | 15–20 条 | **唯一验收集** | 标注冻结后跑一次；`meta.kind = "holdout4_frozen_unrun"`；跑前不得运行 |
| `classic-recall-holdout5.v1`（可选） | 15 条 | 独立复现 | 若 holdout4 达标，需第二批独立集确认不是偶然 |

### 7.3 holdout4 的标注要求（直接抄 §5 的教训）

1. **金标必须指向正文段**：`heading !== true`，且去空白后长度 `>= 10`。这两条要写进 `validateGold()`，否则会重演 G1/G2。
2. **`pillars` 必须与问题自述一致**：凡问题正文写了「X 干生 Y 月」的，`pillars` 不得用无关的固定盘（修 G5）。
3. **不得跨批复用 gold id**：自动检查 holdout4 与 dev/holdout1–3 的 `gold_ids` 交集为空。
4. **`gold_ids` 每条 1–3 个**（允许「同章节两个合格段」），并在 `reason` 里写清为什么这两段都算。
5. **至少 5 条覆盖单书体系**（梅花/六爻/六壬/奇门/紫微），否则 F4 那类问题仍测不出来。
6. **至少 5 条「问法与原典用词不一致」的题**（如现代白话问「旺衰」），并在 `meta.note` 里标注这是刻意设计，不许事后算作「金标有问题」。
7. 保留 `labeling: single_labeler_no_blind_review`；**若要做双标，需先定双标不一致的裁决规则**，不能边标边改。

### 7.4 上线判据

- `R_topic@10 ≥ 0.95` **且** `R_para@10 ≥ 0.60`（I7 若采纳）；
- 产品口径 `limit=6` 的 `R_topic@6` 不得回退（基线 37/45 = 82.2%）；
- 单书体系 `searchClassics({limit:10})` 必须返回 10 条（除非候选不足）；
- 上述任一项不满足 → 一律 `FAIL`，不得写「基本达标」。

---

## 8. 机制实验记录（供评审复核，不作验收）

只读副本 `/tmp/recall-diag/engine/` 中把 `classic-search.mjs` 复制后逐项打补丁（`data/`、`topics/` 符号链接回仓库），用与 `tools/eval-classic-recall.mjs` 完全一致的判定逻辑（已先验证基线复现官方数字：`T39/45 B36 P21`，逐批 `T12/14/13 B11/12/13 P9/4/8`）重算三批 45 条：

| 变体 | `R_topic` | `R_book` | `R_para` | 说明 |
|---|---|---|---|---|
| 基线 | 39 | 36 | 21 | 与官方输出逐一致 |
| I2 `sectionroute` | **40** | **38** | **22** | 修复死代码位置；最优单项。逐条：h3 Q03 全修好、h2 Q04 书级修好，无回退 |
| I1 `booston`（+5 分） | 39 | 36 | 22 | 一进一出：h3 Q03 修好、h2 Q09 被挤掉 |
| I1 变体 `boosttier`（置顶 90） | **36** | 34 | 18 | **反例**：多层置顶互相挤占 |
| I3 `noquota`（直接删配额） | 40 | **32** | 20 | 修好 h2 Q07，但多样性保护丢失 |
| I3 `quotafill`（自适应+回填） | 39 | 36 | 22 | 不回退；h2 Q13 的 `R_para` 修好，单书体系深度恢复 |
| I4 `revbigram`（盲目字序反转） | 40 | 37 | 20 | **不完全可用**：`正财→财正` 污染 h1 Q07 |
| I6 `b075`（标准 BM25 长度归一） | **35** | 33 | 17 | **反例**：不能单独改 `b` |
| I6 `chargate`（盘面字权重 0.3→0.1） | 38 | 35 | 20 | 反例：只压盘面字没用 |
| I5 `shortpool`（放宽 `len<10`） | 38 | 35 | 20 | **反例**：短段入池反而更差 → 必须离线合并 |

**读法**：这张表的用途是**证明/否证机制假设**（例如「h2 Q07 是不是配额造成的」→ `noquota` 单点修好，是），**不是**「挑组合拿高分」。任何组合（包括看起来最好的 `I2+I3+I4+I1` 取得 `T41 B39 P23`）都只是在已污染数据上拟合，**不得写进验收**。

---

## 9. 结论与建议顺序

1. **先修死代码，不碰参数**：I2（`sectionTerms` 位置）与 I1（`boostIds` 接通）是「让既定设计生效」，属于 bug fix，评审门槛最低、回滚最容易。两项目前实测分别为 +1 `R_topic` 与 +1 `R_para`。
2. **再修产品可用性**：I3（单书体系 top-k 从 3 恢复），与门禁无关但直接影响「六爻/六壬/奇门问一句只给 3 条证据」的体验。
3. **I5（证据窗口合并）单独立项**：它改变证据单位、迫使金标重标，必须在 holdout4 标注**之前**定稿，不能与 I1–I4 同批夹带。
4. **I7（双门禁）先冻结再标注**：现在这套 `R_topic` 86.7% 对 95% 的叙事，掩盖了 `R_para` 46.7% 的事实；不先冻结口径，第四批会重演同一场争论。
5. **金标 5 条问题交 lead 裁决**，本轮不动：G1/G2 是不可达金标（应改指向正文段），G3 是提要冒充原典（应挪到正文或标 `role:'preface'`），G4 是跨批复用（应去重），G5 是共用四柱（应让 `pillars` 与问题一致）。
6. **在 Node 22.23.5 上复跑三批**，把本次数字替换为可入证据的版本；在完成前，本文所有数字标注为「v24.22.3 环境下的诊断值」。

---

## 附：本次只读诊断的产物与边界

| 项 | 内容 |
|---|---|
| 仓库改动 | **无既有源码改动**：`git status --porcelain` 中 `docs/final-delivery/agents/` 下只有未跟踪的新文件（含本文件与同批其他 agent 的草稿）；未改任何已跟踪文件、未做任何 git 操作 |
| 临时产物 | `/tmp/recall-diag/`：三批 eval 输出 json、逐条 dump、归因脚本、`engine/`（引擎只读副本 + 变体） |
| 未做 | 未改金标、未改评测器、未改语料、未安装 Node 22.23.5、未评价「检索命中 ⇔ 命理判断正确」 |
| 可复核 | 本文每个数字都可用 §1.2 的命令 + §8 的变体说明复现；逐条 miss 的 top10 明细见 `/tmp/recall-diag/holdout*.json` 的 `summary.by_k["10"].rows[*].top` |
