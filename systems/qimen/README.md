# 奇门拆补转盘研究

启用 `CORPLAY_ENABLE_RESEARCH_DIVINATION=1`，经 CLI `divination` 或 MCP `corplay_divination` 传入：

```json
{"system":"qimen","method":"chaibu_rotating","cast_datetime":"2024-05-21T12:00:00","jieqi_source":"lunar-js"}
```

指定东八区民用时间，子初换日。节气按本地表和分钟口径，符头按日干支回溯，拆补取局，中宫寄坤二。输出地盘、天盘、星、门、神与值符值使。固定为当前拆补转盘配置，置闰、飞盘、格局断语和完整专业对照待核。

三元、九宫、星门神及仪表采用固定 MIT 上游常量，排局通过现有本地干支和节气接口计算。小满跨符头样例来自上游已读测试。[常量](https://github.com/qilaidev/metaphysics-engine/blob/0536f4e12ea8dbc3f81263e7f5d9170109789e84/backend/constants/qimen.js) · [测试](https://github.com/qilaidev/metaphysics-engine/blob/0536f4e12ea8dbc3f81263e7f5d9170109789e84/backend/test/qimen_paipan.test.js)

## 模块入口

`cast.mjs` 导出 `castQimen(input)`，输入契约见 [input.schema.json](input.schema.json)。
必填字段为 `system: "qimen"`、`method: "chaibu_rotating"`、固定 UTC+08 的 `cast_datetime` 和 `jieqi_source`。时刻使用 1901–2099 年的公历秒精度墙钟格式。计算结果以研究排盘范围返回，输入错误使用 `E_DIVINATION_INPUT`。`reference-data.mjs` 提供本模块使用的参照表。CLI 与 MCP 共用 `corplay_divination` 分发入口。
