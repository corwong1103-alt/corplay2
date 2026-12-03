# 古籍底库接入与检索（2026-12-01）

## 1. 已接入（8 部，公版，逐字原文）

| id | 书 | 作者 | 系统 | 段数 |
|---|---|---|---:|---:|
| yuanhai | 渊海子平 | 宋·徐大升（传） | 八字 | 2467 |
| ditiansui | 滴天髓阐微 | 宋·京图；明·刘基注；清·任铁樵增注 | 八字 | 1,111 |
| sanming | 三命通会 | 明·万民英 | 八字 | 6,657 |
| wuxing-dayi | 五行大义 | 隋·萧吉 | 八字 | 229 |
| meihua | 梅花易数 | 宋·邵雍（传） | 梅花 | 983 |
| zengshan | 增删卜易 | 清·野鹤老人 | 六爻 | 3664 |
| liuren-daquan | 六壬大全 | 明·郭载騋 校（四库全书本） | 大六壬 | 6,504 |
| qimen-baojian | 奇门宝鉴御定 | 清·御定 | 奇门 | 475 |
| ziwei-quanshu | 紫微斗数全书 | 宋·陈抟（传）；明·罗洪先序 | 紫微 | 2,405 |

- 合计 **24,495 段**，每段带 `id`（`<book>#<序号>`）、`line_from/line_to`（源行）、`chapter`（最近标题）。
- 底本来源：`garychowcmu/daizhigev20` · `易藏/术数/*.txt`，固定 commit `c61030e1fd08c296cb56560e730b1ca1da1d0919`；
  每本书记录原文 SHA-256，见 `data/classics/catalog.json`。
- 许可：公版原著（作者均已过保护期），仅收录原文，不含现代评注。
- 生成器：`tools/import-classics.mjs`（幂等；一行一段，超长行按句读切 ≤700 字）。

## 2. 明确排除（权利待核）

- `子平真诠评注`（含徐乐吾评注）：评注作者保护期状态未核实，**不入库、不上传**，仅在 `docs/` 记为待核线索。
- 《穷通宝鉴》1937 年乾乾書社《窮通寶鑑評註》影印本：仅保留本机页锚与哈希，不提交扫描件。
- 朱鹊桥系列（`data/classics/zhuqiao-*.json`）：沿用原有「判据 + 页锚」形态，不在本轮全文接入范围。

## 3. 检索（按盘 + 按问题）

`gateway/classic-search.mjs`：

```js
searchClassics({ question, chart, system, bookIds, limit })
// → [{ book, id, locator, chapter, text, score, matched, prov }]
```

- 检索词 = 问题的中文 2-gram（去停用词）+ 盘面特异词（日干/月支/格局/用神）。
- 评分 = 词频 × 词长权重 + 标题命中加成，再按段长归一；同分按书 id、段 id 排序，保证确定性。
- 每条返回 `prov`（rule/source/basis）与 `locator`，可逐条回查源文件。
- 纯本地：无网络、无随机、无系统时钟。

## 4. 门禁

- `node tools/classics-coverage.test.mjs`：穷通宝鉴 120/120 覆盖 + 粒度登记。
- `node tools/classic-search.test.mjs`：8 部书目、27k+ 段、问题/盘面检索、确定性、逐字回查、体系过滤。
- `node src/read/guji.test.mjs`：120/120 全量检索 + 条文逐字子串且保持原文顺序。

## 5. 尚未完成

- 古籍段落与「命盘事实 + 条件规则」的自动对齐（目前是按词检索，未做主题级映射）。
- 紫微斗数全书、六爻用神子层等仍走原有引文层，未纳入本目录。
- 专业校勘与人工审核 NOT_RUN。
