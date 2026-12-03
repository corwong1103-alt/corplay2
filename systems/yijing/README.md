# 易经、六爻和梅花研究入口

无需安装新依赖。入口包括 `node systems/yijing/cli.mjs`，或显式设置 `CORPLAY_ENABLE_RESEARCH_DIVINATION=1` 后用 `node bin/corplay.mjs divination` 和 MCP `corplay_divination`。

- 易经 `{"system":"yijing","method":"hexagram_number","sequence":1}`，按文王序查卦名和上、下卦。
- 六爻 `{"system":"liuyao","method":"supplied_lines","lines":[9,7,7,7,7,7],"day_stem":"甲"}`，从初爻至上爻输入六个实际值，显式提供日干。输出本卦、动爻、之卦、八宫世应、纳甲、六亲及六神。变爻六亲以本卦宫五行为参照。
- 梅花 `{"system":"meihua","method":"object_count","count":8,"hour_number":4}`，采用卷一物数占例，物数起上卦，时数起下卦，合数定动爻。子至亥对应 1 至 12。

可选问题及起卦时间仅作用户提供的上下文。当前入口不会代选起卦数字，也不自动用时间推算日干或时序。输出明确标记研究计算，伏神、旬空、体用制化、其他起卦方式及专业解读仍待验证。

本模块采用 MIT 上游的卦名、卦序、三爻和纳甲常量，并按原理重新实现查卦、世应和装卦计算。保留原始许可。上游固定提交为 `0536f4e12ea8dbc3f81263e7f5d9170109789e84`。[易经表](https://github.com/qilaidev/metaphysics-engine/blob/0536f4e12ea8dbc3f81263e7f5d9170109789e84/backend/data/ichingHexagrams.js) · [纳甲常量](https://github.com/qilaidev/metaphysics-engine/blob/0536f4e12ea8dbc3f81263e7f5d9170109789e84/backend/constants/liuyao.js) · [梅花易数卷一](https://zh.wikisource.org/wiki/梅花易數/卷一)
