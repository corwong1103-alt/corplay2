# 紫微斗数排盘试验入口

此模块是可单独运行的研究排盘。发行包固定为 iztro 2.6.5，npm 锁文件固定所有版本和 SRI。代码、依赖及许可材料在本分支维护。

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm test
printf '%s\n' '{"calendar":"solar","date":"1979-08-21","time_index":8,"sex":"male","leap_month_policy":"split","reference_date":"2026-06-15"}' | node cli.mjs
```

输入使用当地历日及传统时辰序号。0 为早子，12 为晚子，其余为丑至亥。日期范围为 1901 至 2099。农历输入必须显式带 `is_leap_month`，且通过实际历日回转验证；闰月策略为 `split` 或 `same_month`。晚子进入次日口径，参考日期用午时索引 6 取大限及流年。当前固定默认算法、农历年界及天盘。历史时区、夏令时、真太阳时和其他流派配置待验证。

输出含十二宫、命身宫、五行局、星曜及四化信息、命宫三方四正、大限与流年。资料核验使用 iztro 发行标签的固定样例与闰月等价测试，公开对照的独立专业复核、知识规则和完整报告还待接入。当前入口保持研究模式，已接入主 MCP、安装体系及限定的合参入口。注册 Agent 测试仍未运行。

## 独立安星对照

`oracle.mjs` 按《紫微斗數全書》卷二（维基文库 oldid 1963110）口诀独立重算命身宫、五行局、南北斗主星与生年四化；五局表由 `tools/parse-ziwei-tables.mjs` 从原文图解析（3 处电子版缺陷逐条记录并按 iztro 2.6.5 实测仲裁）。`oracle.test.mjs` 在 900+ 盘非闰月网格上与 iztro 对照：命身宫、五行局、十四主星与 39/40 四化完全一致；唯一分歧为壬年化科（全书作天府、iztro 用左辅），属流派口径，逐格记录。闰月专项断言 iztro 落在全书两种月计口径之一；晚子时对照一致。oracle 只输出安星事实与口径，不输出吉凶；独立专业复核仍 NOT_RUN。证据见 `docs/wz-master/evidence/local-multisystem/i-ziwei-oracle/`。

[上游发行](https://github.com/SylarLong/iztro/releases/tag/v2.6.5) · [固定样例](https://github.com/SylarLong/iztro/blob/992fa9d6cc81419b2953aa1bf06840401efd5077/src/__tests__/astro/body-palace.test.ts)

## 统一入口试验

在源码检出完成上述依赖安装后，按固定版本自动发现，再运行根目录 `node bin/corplay.mjs ziwei` 或启动 `node gateway/mcp-stdio.mjs`。MCP 新工具为 `corplay_ziwei`。省略 `palace_index` 时返回概览和十二宫索引，填入 0 至 11 时另外返回该宫的星曜及结构。单次调用沿用同一排盘输入。四个既有工具保持兼容。安装时可用 `--ziwei` 或 `--ziwei-offline` 预装锁定的研究依赖。

`compare` / `corplay_compare` 接受 `{ birth, reference_date, leap_month_policy }`，其中 `birth` 为现有八字公历出生请求。当前仅支持固定东八区的民用时间，真太阳时关闭，参考日期公历年份与八字 ref_year 相同。两份结果独立计算并分别声明年界。`comparison.domains` 按六个分析领域（性格/父母/事业/财运/婚恋/子女）并列两体系结构事实：八字侧为已审十神落位（渊海子平条件链，状态见 reasoning 视图），紫微侧仅排盘宫位与主星事实，状态一律 insufficient_evidence，无一致性主张；两体系术语不合参、不投票、不平均（星曜「七杀」与十神「七杀」同名异义已在字段内声明）。合参解释字段保留证据不足。

紫微输出的 `rule_checks` 列出研究条件。首条规则基于《紫微斗数全书》卷三的固定电子版，核对命宫双主星、寅申宫和甲年。煞曜排除范围尚未编码，状态保持 candidate；结构符合时整体状态仍为 unknown。索引路径以独立排盘 `chart` 为基准，适配入口可通过该宫的 `palace_index` 取对应记录。[固定电子版](https://zh.wikisource.org/w/index.php?oldid=2268626)
