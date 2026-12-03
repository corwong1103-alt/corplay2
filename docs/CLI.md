# CLI 约定

```bash
node bin/bazi.js --date "1990-01-01 00:00" [选项]
```

| 参数 | 说明 | 默认 |
|---|---|---|
| `--date` | 公历 `YYYY-MM-DD HH:mm` 或农历 `lunar:2023-02-25[:leap] 16:28` | 必填 |
| `--mode` | solar / lunar | solar（`lunar:` 前缀时自动 lunar） |
| `--sex` | male / female | **必填**（决定大运顺逆） |
| `--lng` | 东经经度 | 120.0 |
| `--tz` | 时区偏移分钟或 `+08:00` | 480 |
| `--truesolar` | on/off | **off** |
| `--late-zi` | on/off | off |
| `--jieqi-source` | lunar-js / wz | lunar-js |
| `--rysl` | 人元司令流派 | zipingzhenquan |
| `--caliber` | wenzhen / zhuqiao（**只认这两个值**，拼错退出码 2） | 不启用 |
| `--out` | json / text / html / brief / final / report(LEGACY) | text |
| `--reading` | 配合 `--out final`：模型写好的解读稿（Markdown） | — |
| `--compact` | 配合 `--out brief`：精简模式 | off |
| `--xiaoyun` | child / full：小运范围。child=童限（到交首步大运那年，默认；《三命通会·论小运》「童限未交大运，专用此法」）；full=旧 110 条 | child |
| `--ref-year` | 流年参考年 | 2026（引擎冻结年，不读系统时间） |
| `--explain` | 打印每条结论的依据 | off |
| `--compare` | 并列输出两种口径的盘 | off |
| `--help` | 用法 | — |

## 朱鹊桥口径与解读流水线（2026-11-11）

```bash
# 1) 出解读包（--sex 必填；真太阳时默认关）
node bin/bazi.js --date "1993-05-12 02:00" --sex male \
  --caliber zhuqiao --out brief --compact > out/briefs/xxx_compact.md

# 2) 模型读包写人话 → out/reading/xxx.md（逐句挂 key，写到行：[ZQ-XXX-NN#行号]）

# 3) 七项验收（过不了不许交付）
node tools/verify-interpretation.js out/reading/*.md --briefs out/briefs

# 4) 合成成品
node bin/bazi.js --date "1993-05-12 02:00" --sex male \
  --caliber zhuqiao --out final --reading out/reading/xxx.md > 报告.html

# 5) 全量门禁
bash tools/ci.sh
```

### 与旧参数的关系

| 参数 | 变化 |
|---|---|
| `--sex` | **必填**（原默认 male）。性别决定大运顺逆，不可默认 |
| `--truesolar` | 默认 `off`（原 `on`）。需要真太阳时请显式 `--truesolar on` |
| `--caliber` | 只接受 `wenzhen` / `zhuqiao`。拼错（如 `--caliber foo`）退出码 **2**，不再静默降级为「只有排盘、没有解读」（HB-01） |
| `--out report` | LEGACY，已被 `--out final` 取代；仍能输出，但每次在 **stderr** 打一行弃用警告（HB-14） |
| `--out brief` | 未开 `--caliber zhuqiao` 时退出码 **1**，stdout 为空、错误写 stderr（HB-02） |
| `--out final` | 会校验解读稿的四柱与性别是否与命盘同一人，不一致退出码 **1**（HB-15） |
| `--out brief` / `--out final` / `--compact` / `--reading` | 新增 |


## 未知时辰

必须明确输入时分；只有日期的公历或农历输入返回 E_UNKNOWN_TIME，不能静默当成零点。显式填写 00:00 仍受支持。CLI、core与四工具统一拒绝未知时辰完整排盘。
