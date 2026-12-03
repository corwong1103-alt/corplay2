---
name: wenzhen
description: 离线八字排盘与已批准规则分析。输入公历出生年月日时与性别，返回确定性四柱、十二步大运、交运、结构化命盘、规则分析与中文报告。计算全部由本地引擎完成，不联网、不调用第三方 API、不由模型推算。
---

# Wenzhen

## 1. 用途与限制

- 用途：确定性排盘（四柱、命宫、身宫、大运、交运、神煞、纳音等）、已批准规则的条件化分析、文献依据查询、中文报告。
- 限制：规则只覆盖已编码并审核的部分；未覆盖的判断必须标注 `insufficient_evidence` 或 `unsupported`，不得补猜。
- 不提供：现实事件预测、医疗/法律/投资建议、真实个人资料存储。

## 2. 什么时候调用

当用户要求「排盘 / 看八字 / 算大运 / 交运时间 / 查某条规则依据 / 生成命理报告」，且需要可复核的结果时调用。不要凭模型记忆自己推算四柱或大运。

## 3. MCP 还是 CLI

- 支持 MCP 的 Agent：用 MCP stdio，四个工具 `wenzhen_paipan`、`wenzhen_analyze`、`wenzhen_evidence`、`wenzhen_report`。
- 只能执行命令的 Agent：用 CLI `wenzhen <tool>`，输入 JSON（`--in file` 或 stdin），输出 JSON。

## 4. 出生资料怎么给

必需：

| 字段 | 说明 |
|---|---|
| `birth_datetime` | `YYYY-MM-DDTHH:MM:SS`，公历本地时间，不是 UTC |
| `time_precision` | `second` 或 `minute`（不支持未知时辰） |
| `sex` | `male` / `female` |
| `calendar` | `solar` / `lunar`（农历需 `lunar_is_leap`） |
| `timezone_offset_minutes` | 固定 `480`（UTC+8） |
| `longitude` | 东经度数，默认 `120` |
| `true_solar_time` / `late_zi` | `on` / `off` |
| `jieqi_source` | `lunar-js`（默认）或 `wz` |
| `ref_year` | 参考年，`1900..2100` |

可选：`rysl`（人元司令流派）、`analysis_school`（解释流派过滤）。

## 5. 缺少出生时辰

引擎不接受「时辰未知」。必须让用户补充到分钟；不要用 00:00 或 12:00 代替。若用户坚持不知道，只能说明无法排盘，不得给近似结果。

## 6. 参数口径

- 真太阳时默认关闭；开启会改变时柱，必须在结果里注明。
- 早晚子时默认关闭；`late_zi=on` 时 23:00–24:00 作当日夜子时。
- 农历输入要显式 `calendar=lunar` 与 `lunar_is_leap`。
- 固定 UTC+8，不做历史时区/DST 推断。

## 7. 工具出错怎么办

返回体里 `isError=true` 时，读取 `content[0].text` 的 JSON：`code` 是稳定错误码（如 `E_MISSING_FIELD`、`E_INVALID_FIELD`、`E_UNSUPPORTED_VERSION`）。不要重试相同参数，先按错误码修正输入；无法修正就如实告诉用户。

## 8. 怎么读命盘

优先读 `facts`：`pillars`（四柱）、`yun`（大运与交运）、`extras`（命宫/身宫等）。`engine.fingerprint` 是计算版本指纹，`facts` 的 SHA-256 是事实摘要；两者可用于跨客户端一致性核对。

## 9. 怎么读文献依据

`wenzhen_evidence` 返回规则的 `rule_id`、来源页与用途；它只给定位与已批准范围，不给古籍全文。引用时必须保留 `rule_id`，不得改写成「书上说」。

## 10. 哪些是计算事实

四柱、藏干、十神、纳音、长生、空亡、命宫、身宫、大运干支与起止年龄、交运时间、神煞——这些由引擎计算，属于事实字段。

## 11. 哪些是传统推断

规则分析里的性格、六亲、事业、财运、健康等结论属于传统命理推断，受规则条件限制，不是科学预测。必须与事实字段分开表述。

## 12. 不要编造

- 不要自己算四柱或大运。
- 不要补写引擎未返回的断语。
- 不要把 `insufficient_evidence` 说成确定结论。
- 不要编造书名、页码或规则编号。

## 13. 隐私

出生资料属于个人敏感信息。不要写入日志、Issue、提交信息或公开文件；不要把用户命例发给第三方服务。工具本身不联网、不落盘。

## 14. 版本

结果里的 `engine.version` 与 `engine.fingerprint` 必须与安装包版本一致；不一致时先升级或回滚，不要混用。
