# 大六壬与小六壬研究

启用 `CORPLAY_ENABLE_RESEARCH_DIVINATION=1`，经 CLI `divination` 或 MCP `corplay_divination` 调用。

- 大六壬 `{"system":"daliuren","method":"supplied_calendar","month_general":"亥","day_ganzhi":"甲子","hour_branch":"卯"}`。明确提供月将、日干支与时支，输出天地盘、干支阴阳四课与三传。三传按《六壬指南》卷一（wikisource oldid 10229185）九宗门阶梯：伏吟/返吟/八专按盘面特征预检，余下走贼克（重审/元首）→ 比用 → 涉害（指南见机/察微口径）→ 遥克（蒿矢/弹射）→ 别责（三课不备）→ 昴星；候选不唯一时保留 unknown 并登记涉害深浅计数法（六壬大全口径）为不同流派。覆盖扫描断言每宗门可达、三传皆为有效支。月将历法、天将及课经断语仍待核。[六壬指南](https://zh.wikisource.org/wiki/六壬指南/1) · [六壬大全起例](https://zh.wikisource.org/wiki/六壬大全/1)
- 小六壬 `{"system":"xiaoliuren","method":"yuxia_month_day_hour","lunar_month":3,"lunar_day":5,"hour_branch":"辰"}`。按月、日、时保留三个实际取位，不在此入口换算农历或处理闰月变例。卷中测试例得速喜、大安、小吉。[玉匣记](https://zh.wikisource.org/wiki/玉匣記)

输出为传统算式的结果。当前只采用所列口径，未作独立专业审查或现实应验推断。

## 模块入口

`cast.mjs` 导出 `castLiuren(input)`，两种输入分别由 [input.schema.json](input.schema.json) 定义。
大六壬使用 `system: "daliuren"` 与 `method: "supplied_calendar"`，实算字段为月将、日干支和时支。小六壬使用 `system: "xiaoliuren"` 与 `method: "yuxia_month_day_hour"`，实算字段为农历月、日与时支。可选的 `cast_datetime` 和 `question` 随请求传递。输入错误使用 `E_DIVINATION_INPUT`。CLI 与 MCP 共用 `corplay_divination` 分发入口。
