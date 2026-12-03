# WZ-MASTER-001 批准规则应用审计

冻结知识库：7f380123ae9ab92e002347bfdaca406c07c9d0b9。保持26卡原始批准元数据与哈希，不更改上游审核结果。API逐卡输出rule_evaluations，保留适用条件、排除条件、来源及流派；未编码条件为unknown，不能当作满足。

当前只允许定义/查表/计算方法和六合、六害六冲、天干五合的结构识别。匹配范围scope不表示整张卡的所有判断已成立；不将数量当力量，不输出未经批准的旺衰、格局、喜忌和人生预测。部分规则仍insufficient_evidence，因此F尚未完整验收。

BZ-RULE-000050卡片frontmatter为page_verified，正文第5节却明确“未经二次视觉逐字核验；正式进入报告前须复核原文”。本地适用审计把它隔离为excluded；evidence保留原元数据但返回partial与限制。未修改上游卡片，更没有自动批准。

all表示按来源并列展示，绝不把不同体系合成共同断语。指定流派不匹配为excluded。正文限制可能超出注册表exclusions，窄范围策略主动限制合化/吉凶/现实事件推断。

复现：node gateway/rule-decisions.test.mjs；python gateway/schema-test.py。先观察110ea7c的新增测试失败，再提交实现。原旧CLI报告验收保持不变，未用本工具报告替代它。
