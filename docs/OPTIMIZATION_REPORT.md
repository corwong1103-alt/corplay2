# Corplay2 优化汇报

## 1. 总体概览

- 更新日期：2026-12-04（UTC+08）
- 分支：`feat/corplay-final-delivery`
- 最新实测提交 SHA：`4ae05300b934825f8c7ac6de9acc1cd3fb302adc`。汇报回填进入同一阶段提交，发布提交 SHA 以 Git 历史为准。
- Phase 1 **DONE** · Phase 2 **DONE** · Phase 3 **SKIPPED**（待开始） · Phase 4 **SKIPPED**（待开始）

## 2. 分阶段改动明细

### Phase 1 · 排盘、检索与正文

- 新增 `docs/OPTIMIZATION_REPORT.md`。修改 `gateway/reading.mjs`、`gateway/reading-knowledge.mjs`、`gateway/classic-search.mjs`、`gateway/knowledge-research.mjs`、`gateway/product.mjs`、`gateway/reading-knowledge.test.mjs`、`knowledge/search.mjs`、`bin/corplay.mjs`。
- 显式研究模式将按盘按题找到的古籍片段和本命判据候选连入正文、claims 及证据包。引用保留段落或规则 ID、来源、定位及相关性，研究适用性保留待审。检索无结果或不可用时在正文标记缺口。
- `corplay_evidence` 接受 `term`、`topic` 或 `question`，复用 SQLite FTS5 和短词回退。通过 `body_id` 精确取回本地带正文的规则或已获许可的段落。旧 `rule_ids`、`corpus_ids` 请求继续走原合同；CLI 也支持对应显式选项。
- 审查入口：`reading.mjs:model`、`reading-knowledge.mjs:researchSectionEvidence`、`knowledge-research.mjs:knowledgeEvidence`、`knowledge/search.mjs:searchKnowledge`。

### Phase 2 · Worker 与限流

- 新增 `gateway/worker-pool.mjs`、`gateway/rate-limiter.mjs`、`gateway/worker-pool.test.mjs`、`gateway/fixtures/pool-worker.mjs`。修改 `gateway/server.mjs`、`gateway/worker.mjs`、`gateway/oauth.mjs`、`gateway/oauth.test.mjs`、`web/server.mjs`、`web/server.test.mjs`、`tools/build-package.mjs`、`tools/test-local.sh`。
- HTTP 和 Web 使用同一执行器。池按需填充至固定上限，空闲线程复用，满载即时拒绝。超时或崩溃会回收对应线程，其余线程继续服务。关闭服务时清理池。Web 的工具、证据包导出和校验在 Worker 执行，原有回环与请求校验仍生效。
- 令牌桶对静态凭据和 OAuth 主体统一计数。OAuth 额度按客户端身份在 Bearer 刷新前后延续，状态容量为 2,048，满载时回收已恢复到满额度的条目。429 返回距下次可用额度的 `Retry-After`。
- 审查入口：`worker-pool.mjs:createWorkerPool`、`rate-limiter.mjs:createRateLimiter`、`server.mjs:createGateway`、`web/server.mjs:startWeb`。

### Phase 3 · 工程配置与术数契约

待执行。

### Phase 4 · JSDoc 与目录评估

待执行。

## 3. 实测验证记录

| 阶段 | 命令 | 退出码 | 摘要 |
| --- | --- | ---: | --- |
| 1 | `node --test gateway/reading-knowledge.test.mjs gateway/reading-retrieval.test.mjs gateway/mcp-stdio.test.mjs knowledge/search.test.mjs` | 0 | 14 通过，0 失败，0 跳过 |
| 1 | `bash tools/test-local.sh`（干净候选，Node 22.23.5） | 0 | 工程 7/7，固定验收 12/12，显式 TAP 批次 55 通过、0 失败、0 跳过，其余脚本均退出 0 |

| 2 | `node --test gateway/worker-pool.test.mjs gateway/oauth.test.mjs gateway/server.test.mjs gateway/metrics.test.mjs gateway/tls.test.mjs gateway/protocol-negative.test.mjs web/server.test.mjs gateway/evidence-pack.test.mjs`（临时自签 TLS 测试证书） | 0 | 16 通过，0 失败，0 跳过 |
| 2 | `bash tools/test-local.sh`（干净候选，Node 22.23.5） | 0 | 工程 7/7，固定验收 12/12，显式 TAP 批次 62 通过、0 失败、0 跳过，其余脚本均退出 0 |

Phase 2 首轮专项测试未提供 TLS 试验凭据，15 通过、1 失败、0 跳过。生成回环测试专用自签证书后重跑收到上述结果。

首次工作树诊断的打包测试拒绝为存在未提交修改的源码生成带提交标识的包。保留此保护，并在干净候选上完成重跑。

## 4. 未解决项与待重点审查清单

- 索引中只有元数据的条目返回 `body_unavailable`。正文覆盖随本地已提供并允许使用的来源而定。
- 传统解读适用性与引文专业复核、实际注册客户端验收均未执行。额度状态为 `QUOTA_UNKNOWN`。
