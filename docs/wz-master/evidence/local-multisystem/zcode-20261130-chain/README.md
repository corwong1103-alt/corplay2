# 业务调用链真实证据：自然语言 → 工具 → 语义正文 → Agent 解读 → 核验（2026-11-30 ZCode）

执行源码 `$(cat HEAD.txt 2>/dev/null || cat HEAD.txt)` 见 HEAD.txt；Node 22.23.5，macOS arm64。自然语言样例由公开合成 fixtures 改写（不含真实个人资料）。每条链均经**实际进程**（MCP stdio / CLI）执行，响应全文存本目录；解读由执行本轮的 Agent（ZCode）本人撰写并逐条核验引用。

## 链 1｜梅花（自然语言：真实进程 + 本人解读）

- **用户话句（NL）**：「我在院子里数到 8 盆花，早上辰时起一卦」。
- **意图路由**：触发词「梅花」→ `corplay_divination` system=meihua method=object_count；参数齐备（count=8，辰时→hour_number=5），无需问询。
- **调用**：`gateway/mcp-stdio.mjs` 真实 stdio 进程（响应全文 `meihua-stdio-raw.json`，结构化结果 `meihua-result.json`）。
- **计算事实**：本卦 **地风升**（巽下坤上），初爻动，变卦 **地天泰**；互卦 **兑、震**；体=坤（静卦）、用=巽（动爻所在卦）；内置校验 moving_flip / mutual_derivation / body_use_side 全 pass；interpretation_brief=ready。
- **检索到的语义正文**（classical，integrity=verified，document_sha256=e88c437e…）：MH-WUSHU-01（物數占例·起例）、MH-HUGUA-01（互卦起例）、MH-DONGYAO-01（動爻訣）、MH-GUANMEI-01（觀梅占斷曰·體用用例）、MH-MUDAN-01（牡丹占斷曰）。

### 本人解读（ZCode，中文人话）

这一卦的地道结构是：上卦坤、下卦巽，合成地风升，动爻在初爻，所以变卦是地天泰。按《梅花易數》卷一「互卦只用八卦…去了初爻及第六爻，以中間四爻分作兩卦」（MH-HUGUA-01，互卦起例节），本卦二三四爻得兑、三四五爻得震，故互见兑、震。体用按占例用法：动爻所在的下卦巽为用，静卦坤为体（对照觀梅占斷曰「右兌金為體，離火克之」的用法——动爻所在之卦为用、静卦为体，MH-GUANMEI-01）。起例依据是 MH-WUSHU-01「以此數起作上卦，以時數配作下卦」——8 为上卦坤、辰时数 5 为下卦巽，与计算一致。动爻取法依 MH-DONGYAO-01「以重卦總數除六，以餘數作動爻」（13 除六余 1，初爻动）。**边界**：按解读合同，不推吉凶、不应期；觀梅/牡丹两个占例只是方法示意，与本卦无关。

### 引用核验表

| 引用 | quote_id | 核验方式 | 结果 |
|---|---|---|---|
| 物數占例原文 | MH-WUSHU-01 | grep `data/quotes/meihua-juan1.json` | 命中（body present） |
| 互卦起例原文 | MH-HUGUA-01 | 同上 | 命中 |
| 觀梅占斷曰（體用用法） | MH-GUANMEI-01 | grep「右兌金為體，離火克之」 | 命中 |
| 互卦推导 | mutual 字段 vs 本卦二三四/三四五爻 | 引擎内置校验 + 本表人工复算 | 一致（坤→兑/震 对应升卦爻位） |
| 体用方向 | body_use vs 占例用法 | 觀梅（动在下卦→用下卦）+ 牡丹（动在上卦五爻→用上乾、体巽）双例交叉 | 一致 |

## 链 2｜八字（自然语言：真实进程 + 检索驱动正文证据）

- **用户话句（NL）**：「2024-09-27 下午两点生的男孩，帮我看看这个盘」。
- **调用**：`corplay_analyze`（MCP stdio，`bazi-stdio-raw.json` / `bazi-result.json`）。
- **检索事实**：knowledge_retrieval topics = 正官→BZ-RULE-000022（酉月辛官命中）；比肩、正印主题零命中（该盘无此十神透干）。observations：wang-seasonal / changsheng-month / roots-peers 三条来源约束观察（v2 reasoning 视图另有正官格条文名目链）。
- **本人解读要点（结构层）**：甲日酉月、已过秋分中气，按渊海子平条文名目可记正官格之名（BZ-RULE-000022 页锚 pdf:212-213）；季节休王标签与月令长生为查读值（SRC-00004 pdf:36/pdf:34）。**边界**：身旺身弱、救应、岁运吉凶在当前已批证据下保持 insufficient_evidence，不作断语。完整章节级检索标注证据见 `../h-wangshuai-zhengguan/` 与 reading-retrieval 差分测试。

## 链 3｜大六壬（自然语言：CLI 真实进程 + 门类引文）

- **用户话句（NL）**：「乙卯日子月将、寅时，帮我看看三传」。
- **调用**：CLI `bin/corplay.mjs divination`（`daliuren-result.json`）。
- **计算事实**：四课布齐，克用不唯一→比用同气不偏→涉害（察微：孟上无克取仲），三传 **丑、亥、酉**，门类=涉害。
- **检索到的语义正文**：LR-ZEKE-01（贼克总纲）、LR-SHEHAI-01（「涉害课，先以寅申巳亥上乘之神为用…若孟神上无克贼则以子午卯酉上乘之神为用，此涉之浅而又名曰察微」，卷一取传总纲，oldid 10229185）。
- **本人解读（结构层）**：本课三传按六壬指南涉害口径取丑亥酉，与引擎取传门类标注一致；验证 transmission_count pass。**边界**：断语与应期不作；涉害深浅计数法（六壬大全口径）为不同流派，已在输出 limitations 登记。

## 负例证据

1. **篡改/缺失引文层**：临时移走 `data/quotes/meihua-juan1.json` 后重跑同一梅花请求 → 工具返回 `E_INTERNAL` 错误（`meihua-tampered.txt`），**无任何模型记忆补写的卦辞或断语**；文件已还原并核对 SHA。
2. **缺参不造数**：`routeIntent('梅花起卦')` 识别成功但 count/hour 缺失时，`corplay_divination` 直接 `E_DIVINATION_INPUT` 拒绝（divination-chain.test.mjs 断言），Skill 合同要求向用户问询。
3. **互斥路由**：「梅花+六爻」并列话句返回 clarify（不得静默择一），「梅花」关键词永不携带六爻/八字命中（divination-chain.test.mjs）。

## 覆盖与未覆盖

- 已贯通并实测：梅花（引文层完整）、八字（批准卡检索+原文层锚点）、大六壬（门类引文）。共用机制（classical-links + capabilities 路由 + 解读合同 + 核验表）可直接复用到紫微/易经/六爻/奇门/小六壬；其中奇门/易经/六爻/小六壬的引文层尚未入库，工具如实返回 `quote_layer_pending` 并携带钉定底本坐标（divination-chain.test.mjs 已断言）。
- 真实注册 Agent 的自然语言路由（非脚本 stdio）、第二真实客户端、人工专业审核：保持 NOT_RUN，不冒充。

## 链 4–8｜其余术数真实运行（CLI 实跑，2026-11-30 追加）

| 链 | NL/样例 | 计算事实 | classical 引文 | verification |
|---|---|---|---|---|
| 易经 | 卦序 24 | 復卦（坤上震下） | 卦辞逐字：「復：亨。出入无疾，朋來无咎。反復其道，七日來復，利有攸往。」（YY-G24，page_revid 钉定） | pass |
| 六爻 | 震卦 爻值 7/8/8/9/8/8 | 四爻动，震之豫 | 本卦辞 + 动爻辞「九四：震遂泥。」（YY-G51:line4，按位取引）；增刪卜易用神层 pending_layers 如实标注 | pass |
| 奇门 | 2024-06-04 10:00 | 拆补转盘局 | QM-JIUGONG/DUNYUAN/ZHIFU/LIUYI 四条（oldid 1336835 钉定） | n/a（该校验项待逐口径金标准） |
| 小六壬 | 三月初五辰时 | 速喜→大安→小吉 | YX-FA-01（法）+ YX-LI-01（古籍算例，与本次样例同例同果——天然金标准） | pass（三步独立复算） |
| 紫微 | corplay_ziwei 响应 | 十二宫安星 | classical 9 条：安身命例/紫微系/天府系/四化诀/禄存羊陀/火铃空劫（卷二 oldid 1963110）+ 石中隐玉/紫府辅弼/羊陀夹忌（卷三 oldid 2268626），双文档 sha 与 pin 互证 | （紫微校验见 oracle/patterns 组） |

**引文层覆盖**：九术数全部接入（data/quotes/ 六个文件，均带 stored_sha256 完整性校验）；唯一子级缺口=六爻用神层「增刪卜易」，以 pending_layers 如实标注，不冒认。
**本人解读样例（六爻）**：震卦九四动，爻辞原文「震遂泥」（YY-G51:line4，上经第 51 页钉定快照）。按爻辞只述其象（陷入泥泞之象），不推吉凶应期；纳甲六亲世应等结构见响应 lines/palace 字段，用神取舍属增删卜易口径且该层未入库，故不作用神论断。

## A 八字闭环综合解读样例（2026-11-30，执行 Agent 本人解读）

合成盘 甲辰 癸酉 甲午 辛未（2024-09-27 未时男，公开合成例）。corplay_report reasoning/sections 实跑后，本人按已核链状态输出：

「本盘四柱为甲辰、癸酉、甲午、辛未，日主甲木生于酉月、已过秋分中气。**取格**：按渊海子平条文名目（BZ-RULE-000022，pdf:212-213），甲日酉月过中气径认正官格之名；时干辛金为正官一位，官星纯杂检查通过（officer_pure_one）。天干未见七杀与伤官，月支酉无冲害刑（破格要素检查无命中）。**旺衰观察**：休王表（SRC-00004 pdf:36）秋月无已批行，如实标记缺口；甲在酉为胎（查读值，pdf:34）；通根两处——年支辰藏乙、时支未藏乙（日支午、月支酉无根）；比劫另列：年干甲透（比肩）；印星另列：月干癸正印——均只作出现位置记录，不折算身旺身弱。〔修前修后：初稿误写「通根三处（辰中乙、时支无）」，与 roots-peers 链工具输出不符，已按本轮工具输出更正，并以 counterexample 测试锁定（两处、时支有根、比劫印星不计入通根）。〕**调候**：穷通宝鉴调候表（引擎数据层 120 条）记甲酉月候选「庚、丁、丙」，为 lookup_only 表定候选；梁湘润次序调候先于强弱（BZ-RULE-000048），候选是否成立须透藏通根证据，保持 unknown。**岁运**：逐年立春干支与日干生克方向、大运重叠区间已列为引擎事实（years_summary），不作流年吉凶断语。**边界**：身旺身弱、救应制化、喜忌定论与人生事件均为证据缺口（8 项 unknown 逐条见 component_summary），本解读不越过任何一条已核链状态。」

核验表：调候候选 grep 数据表命中；正官条文锚 pdf:212-213 在冻结 blob 内；unknown 计数与 component_summary 一致；引用 rule_id 均在批准锁内。
