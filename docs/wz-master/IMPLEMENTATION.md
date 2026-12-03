# WZ-MASTER-001 连续实施计划
目标：同一确定性引擎经版本化 HTTP/MCP 调用，GitHub-only 交付；不将阶段当新任务。
负责人 Codex；基线 aa2dd758e009a204aa4150130e72a51c83e9a13b。原型保留于历史提交。
架构：gateway/paipan.mjs 计算适配器；gateway/service.mjs 统一四工具；gateway/server.mjs 无状态 HTTP/MCP；知识库只读已批准规则的哈希锁定包。真实数据不进入 Actions。

- [ ] A：先用真实 Draft2020-12 validator 验证契约正反例；修复响应回显及嵌套必填字段；版本指纹、错误 envelope、流派和固定 UTC+08 限制。
- [ ] B：运行旧门禁及144冻结集；扩展 golden 女命/闰月/日界/节气及性质测试；修正文档 D5；L4/L5 与变异门禁，release 不允许 SKIP。
- [ ] C：核心与完整性门禁、稳定 JSON、错误脱敏；源数据 SHA 和算法指纹进入输出。
- [ ] D：白名单 case_id workflow、run_id/attempt/SHA 结果 manifest、负例及 artifact 校验。缺 dispatch 权限单独登记。
- [ ] E：同一核心的四工具 HTTP/MCP，鉴权/Origin/限流/大小/超时/隔离；Docker 非 root 与私网 TLS 反代；CI 临时启动合成 E2E。
- [ ] F：读取四仓冻结 SHA、正式/候选隔离、规则来源条件/流派、古籍按 SHA 定位、不拷贝全文。中文报告明确 unsupported/insufficient_evidence，不使用模型推算。
- [ ] G：真实客户端可用性清单；SDK 合成测试仅记 SIMULATED，不能冒充 DSH/ZCode 真机；并发/重复/恶意/权限/网络与回滚。
- [ ] H：部署运维/密钥/隐私/版权、最终机器总门禁、FINAL-AUDIT 与 Handoff、PR/CI/远端 SHA。外部权限阻塞逐项列出，未满足不标 ACCEPTED。

验证顺序：先提交回归测试及远端 workflow，记录 RED；最小修复后同 workflow GREEN；每个里程碑再查真实额度。>15% 持续执行，≤15% 只保全交接 DSH。公开部署/费用/真实私人资料均未授权。
