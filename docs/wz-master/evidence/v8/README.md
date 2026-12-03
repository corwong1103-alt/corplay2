# V8 完整输出与负例证据

源码 24e66ba451ab39166bcc3d97f814e9ab61672522；质量run43257776458，[Artifact](https://github.com/corwong1103-alt/bazi-offline/actions/runs/43257776458/artifacts/13962830619)。全为公开合成请求；具体字段见quality-summary.json。

真正修改前原corplay2.0.0（RED提交490b280fdfeb50d435114f26a7a6765e2178b85e实际运行）：
- [2020男命原完整before](baseline-original-male-before.md) → [同请求V8 after](case-0-after.md)。
- [1990女命晚子on原完整before](baseline-original-female-before.md) → [同请求V8 after](case-6-after.md)。
- 原字节/969库存实测见original-baseline.json。RED run43252390791/Artifact13961305062。

9个case-N-before.md为同一当前提交中保留未改的旧wenzhen_report renderer实际输出（与corplay2.0.0正文相同，标题保留旧Wenzhen）；case-N-after.md为V8完整章节实际重组输出，未人工补写。不是伪造在旧版本跑过全部9例的历史记录。所有9例完整JSON、before/after、质量和负例在上述49文件Artifact中；此处永久存Markdown与汇总。
- case-0：solar 2020-06-15T12:30:00 male；all；[before](case-0-before.md) / [after](case-0-after.md)
- case-1：solar 1984-02-04T23:17:44 male；all；[before](case-1-before.md) / [after](case-1-after.md)
- case-2：solar 1984-02-04T23:19:44 male；all；[before](case-2-before.md) / [after](case-2-after.md)
- case-3：solar 1984-09-17T12:00:00 male；沈氏子平真诠；[before](case-3-before.md) / [after](case-3-after.md)
- case-4：lunar 2020-04-01T12:30:00 male；all；[before](case-4-before.md) / [after](case-4-after.md)
- case-5：solar 2020-06-15T12:30:00 male；all；[before](case-5-before.md) / [after](case-5-after.md)
- case-6：solar 1990-02-04T23:30:00 female；all；[before](case-6-before.md) / [after](case-6-after.md)
- case-7：solar 1990-02-04T23:30:00 male；梁湘润；[before](case-7-before.md) / [after](case-7-after.md)
- case-8：solar 1984-02-04T10:00:00 male；朱鹊桥；[before](case-8-before.md) / [after](case-8-after.md)

自动门禁PASS_SCOPED仅表示已编码范围；传统专业人审NOT_RUN。negative-quality.json为17类故意坏报告实际FAIL；historical-negative-review.json为旧两份公开人话稿实际FAIL，原稿不覆盖、不作金标。
普通报告无技术SHA主体；每章claim_ids、条件、来源、time关系可在Artifact完整JSON和工具分页中复核。完整取回831次页调用为整个9例、审计和研究测试合计，不是单份普通报告需要831次。
