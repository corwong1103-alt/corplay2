# index 证据（src/index.js）

- 验了什么：`cast()` 全链路（normalize → 真太阳时 → 四柱 → 派生 → 神煞 → 关系 → 运程 → 附加 → 解读 → 组装 chart）、可选模块降级、确定性、meta 台账。
- 用哪条数据：`tests/golden.json` T0007（1990-01-01 00:00，男，120°E）四柱 己巳/丙子/丙寅/戊子；T0016（农历 2023 闰二月廿五 16:28，女，103.85°E）四柱 癸卯/丙辰/癸卯/庚申；T0020/T0021 夹逼 `lateZi`；T0019 关真太阳时；T0005 在 `lunar-js` 与 `wz` 下分别得 癸卯/乙丑/戊戌/庚申 与 甲辰/丙寅/戊戌/庚申。
- 结果：`node src/index.test.mjs` → 91/91；`node tests/run.js` → 18/20（仅 T0005/T0010，D3 已知）；`node tests/run.js --source wz` → 20/20；同输入两次进程输出 `cmp` 逐字节一致。
- 起运口径：`prevNextJie()` 把中气归一到「节」后交 `buildYun`，T0007 得 `daysToJie=24.53`、起运 8 年 2 月 3 天（不再走 yun 的平均间距近似）；秒级不对齐站点，属 D5 已知。
- 偏差：`mode='pillars'` 未实现（`src/read/anticipate.js` 未交付，抛 `E_MODE_PILLARS`）；`extras.minggua/chengGu` 无本地表，输出 `null`。
