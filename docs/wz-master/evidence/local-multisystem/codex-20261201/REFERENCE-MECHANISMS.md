# 2026-12-01 参考机制及采用范围

| 参考 | 核查与采用 |
|---|---|
| Harvey Knowledge | 参考专业答案可追至出处的展示方式。在 CORPLAY 已使用版本、段落、原文哈希、事实路径及证据包进行逐项归因。商业产品仅查公开机制。 [官方产品](https://www.harvey.ai/) |
| Camunda 8.10 DMN | 参考命中策略及多候选处理，已有规则条件引擎保留明确的未知、冲突和不适用状态。当前只修正真实错误优先级，没有部署 Camunda，故不以文档或仓库许可推定商业运行授权。 [命中策略](https://docs.camunda.io/docs/components/modeler/dmn/decision-table-hit-policy/) |
| Drools 8.44.0.Final | Apache-2.0 仓库及 DRL 条件、动作、规则属性。采用条件与结论相分离的验证思路，沿用 Node 条件检查和负例，无 DRL。 [DRL 文档](https://docs.drools.org/latest/drools-docs/drools/language-reference/index.html) |
| Anthropic Agent Evals | 采用任务、真实轨迹、独立判据与实际结果分别记录，开发与留出分开。当前真实注册端为 Codex，开发样例有操作员可见性限制。 [2026-01-09 工程文章](https://www.anthropic.com/research/demystifying-evals-for-ai-agents) |
| Promptfoo | 仓库 MIT。采用可复现的输出断言和负例；使用原 Node 断言，无框架安装。 [断言文档](https://www.promptfoo.dev/docs/configuration/expected-outputs/) |
| MCP Inspector | 参考工具发现及请求返回检查方法，实际验收用 Codex 现有客户端和项目 stdio 工程测试；GitHub 许可识别为 NOASSERTION，未引入项目代码。 [仓库与使用说明](https://github.com/modelcontextprotocol/inspector) |
| Ragas | 仓库 Apache-2.0。区分检索召回与最终陈述证据忠实度。基准保留独立标注分母门禁，当前指标待确认。 [指标文档](https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/) |
| lydonz/mingli-skill | 核了公开仓库 HEAD `20b346e51ee5b9e2c6d2104b74eb737d0165ef4a` 的 README 和根目录，以及 GitHub 未声明许可。仅参考计算、知识与解读的分层和样例结构，未复制代码、规则或输出。 [固定版本](https://github.com/lydonz/mingli-skill/tree/20b346e51ee5b9e2c6d2104b74eb737d0165ef4a) |
| Skyfield / sxtwl | Skyfield 1.54 MIT 独立对照脚本实际执行，不进入产品运行依赖。sxtwl_cpp BSD-3-Clause 以原生 C++ 运行，作为业务例历法参照，另登记固定提交与原始结果。 [Skyfield](https://rhodesmill.org/skyfield/almanac.html) · [sxtwl](https://github.com/yuangu/sxtwl_cpp) |
