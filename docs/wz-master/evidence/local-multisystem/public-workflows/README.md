# 本地多术数公开工作流

- 源码 `f351f96f818475365900e37e23ccef4f45e577ea` 在 macOS arm64、Node 22.23.5 执行 `bash tools/test-local.sh`，工程 7/7、固定验收 12/12。规则、检索、摄取及各问事专项合计 15 项全过。紫微与双盘专项 8/8。[测试摘要](local-test-summary.txt)
- 源码 `1cbf1d1030ae54518a9fe7a198415b098db8335d` 运行 `node tools/run-public-multisystem.mjs`，10 个 CLI/MCP stdio 结构化结果完全一致。包含知识检索、八字、紫微、双盘与六个问事计算。八字条件和全文报告身份一致。[结果](results.json) · [本次 Codex 解读](agent-reading.md)
- 隔离安装诊断核验 `5befe5857579242a8a0af8040cd939369bfe3e2a` 的 132 个记录文件。篡改单个 README 后诊断报错，恢复原始字节后通过。隔离包实际调用知识检索与奇门后卸载。[验证身份](doctor.json) · [失败证据](doctor-negative.txt)
- Node 内置 SQLite 在该版本带实验特性提示，提示在 stderr。系统计算范围与独立专业审核状态见产品清单。Windows、Linux 以及真实注册 Agent 保持 NOT_RUN。

## 停工线前最后一次验证

完整实测提交 `2d6a9ecda9f5fdb433f9efa3a8c0974706505c2f`。本地门禁 7/7、固定验收 12/12、规则和问事等专项 16/16、紫微与双盘 8/8。十项公开样例的 CLI/MCP 结构化结果一致。已注册客户端端到端仍为 NOT_RUN。[摘要](last-local-test-summary.txt) · [样例](last-verified-results.json)

隔离运行目录 133 个文件、3,105,026 字节。实际试跑八个发现工具、事业领域查正官、小六壬卷中例、紫微候选，随后卸载。四个单例的最大常驻内存为 82,984,960 字节；独立 Node 进程单例耗时 0.06 至 0.16 秒。[安装](latest-install.json) · [卸载](latest-uninstall.json) · [资源实测](resources.json) · [Actions 回读](actions-readback.json)
