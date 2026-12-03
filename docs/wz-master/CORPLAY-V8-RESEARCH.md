# corplay V8 工程调研与取舍
读取日期：2026-11-12。仅为工程方案依据，不为传统命理真实性背书。没有新收费 API、服务器、向量数据库或第三方运行依赖。

| 原始来源 | 核验与适用场景 | 采用与取舍 |
|---|---|---|
| [MCP tools 官方规范](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/main/docs/specification/2026-07-28/server/tools.mdx) | 已读 structuredContent/outputSchema 与兼容文本 SHOULD；不混淆 tools/list 游标和业务结果分页 | 保持2025-06-18协商；新增业务页而不改变四工具；明确输出schema。短text提示+完整structuredContent避免整份JSON双写。此为对文本兼容 SHOULD 的有意取舍；text-only客户端须用CLI，不声称全面客户端兼容。 |
| [MCP 客户端实践](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/main/docs/docs/2026-07-28/develop/clients/client-best-practices.mdx) | 已读渐进发现和程序化调用说明 | 保持四工具，小摘要→指定章节→证据；不新增多个近似工具。 |
| [Anthropic工具工程](https://www.anthropic.com/research/writing-tools-for-agents)（2025-09-11） | 已读分页、范围过滤、token效率及调用指标 | 无状态稳定游标；小页面，完整重组测试；以调用次数披露小页代价。没有默认丢弃长内容。 |
| [MCP Issue2210](https://github.com/modelcontextprotocol/modelcontextprotocol/issues/2210)（2026-02-05） | 原作者报告大响应上下文溢出；是问题报告，不是协议字节标准 | 本产品选16KiB应用预算，实测整条响应；不把作者256–512KB建议当标准。 |
| [ALCE论文](https://arxiv.org/abs/2305.14627)（v2 2023-10-31） | 分开流畅性、正确性和引用质量；有引用不等于支持完整结论 | 机器事实、授权范围/引用、条件链、人审分别记录；不直接引入其模型评测依赖。 |
| [Promptfoo Issue9978](https://github.com/promptfoo/promptfoo/issues/9978)（2026-07-04，闭合2026-07-10） | 原作者复现裁判漏 verdict 反而高分；引用其报告，不断言当前版本仍有bug | unknown、不完整章节、缺页、缺条件均不判supported；至少14类故意错误做负例。拒绝以LLM自动分数当专业验收。 |
| [Reddit RAG faithfulness](https://www.reddit.com/r/Rag/comments/1un4q5y/rag_faithfulness/) | 已访问匿名经验，称裁判截断上下文误判 | 仅作为排查线索；无独立复现，不引用其百分比作质量证据。 |
| [Reddit提示变更问题](https://www.reddit.com/r/Rag/comments/1unz46r/my_rag_bot_started_hallucinating_after_a_prompt/) | 已访问匿名生成质量退化案例 | 采用内容回归思路；不采用其收费模型方案。 |

X：已搜索 MCP tool response pagination/context overflow；未找到并核验与本工程直接相关的原始案例，NOT_VERIFIED。不补造链接。

## 架构与代价

冻结历法与paipan→严格批准规则窄范围检查→带条件/来源的claims→中文章节；旧引擎reading在显式research轨完整保留，状态research_only。旧969候选有行锚点、页码和自动标签，不等于已核实全文条件；不批量提升。不同体系不平均或强行合并。
游标绑定事实hash、分析源hash、知识锁、请求、视图、过滤、页大小。无磁盘缓存；重算有CPU与多次调用成本。JSON字符片段可精确还原任意长审计/候选记录；小记录也使用统一分片，客户端需重组，Skill中明确。游标校验和用于错误/过期识别，不是访问控制或秘密签名。
确定性报告只交付经核准的有限判断，人生主题缺口明确标注。完整专业深度仍受规则审核和人工复核限制，不用通用套话或模型幻想补齐。
