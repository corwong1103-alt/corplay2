# J 阶段第一批：双体系领域对照（2026-11-30，ZCode）

`gateway/compare-domains.mjs` 实现 `corplay_compare` 的 `comparison.domains`：按六个分析领域（性格/父母/事业/财运/婚恋/子女）并列两体系结构事实。

## 口径

- 八字侧：渊海子平条件链的十神落位（与 reasoning 视图同一来源），逐领域列出干支位置与十神（含藏干标记）。
- 紫微侧：仅排盘结构事实（宫位、宫支、主星及亮度），不引用《全书》断语；逐宫主星取自内部完整盘，`ziwei` 响应段保持既有有界概览形状。
- 每领域 status=`insufficient_evidence`、agreement=null：两侧均无已批领域断语规则，不产生任何一致性主张（主任务 §13 的「观点相同/不同/依据不足」三种输出在规则接入后才有真实语义）。
- 术语不互混自检 `assertNoTermMixing`：星名不入八字侧、十神名不入紫微侧；同名异义「七杀」（紫微星曜 vs 八字十神）两侧放行并在 limitations 声明。
- 禁止投票/平均：未实现任何评分或合成逻辑。

## 测试

`gateway/compare-domains.test.mjs`（纳入 `tools/test-local.sh`）：六领域齐全、状态与空 agreement 断言、宫位对上、术语不互混（含同名异义放行）。

## 明确未编码

- 紫微侧领域断语规则（需先完成《全书》候选规则工程与影印本核验）。
- 领域内两体系的真实观点对照（依赖两侧已批规则）。
- 人工专业复核与真实注册 Agent 端到端仍 NOT_RUN。
