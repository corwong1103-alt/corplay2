# 2026-12-01 Codex 基线检查点

- 工程远端接管提交 `f9c8f3215cbed96db8d48c06bbc4a3e0adf11684`，树 `c400ce56a6371a2350329973a148baaa32a7bd1f`。隔离工作树、安装前缀、Node 及 Codex 注册配置按本次验收单独创建。
- 接管观测为 5 小时窗剩 99%、周窗剩 100%，来自当日本会话 Codex rate-limit 事件。GitHub 权限 API 回读 bazi-offline、bazi-knowledge-base、corplay-bazi-test、wenzhen-classics-corpus、wenzhen 五仓均 `enabled=false`。
- 当前 Mac macOS 26.5.2（25F84）。Node 22.23.5 arm64 下载文件与签入的 SHA-256 锁一致。`node tools/install-local.mjs --prefix <隔离前缀> --ziwei-offline` 退出 0，npm 依赖由既存缓存取得，未以系统断网方式验证。产物 SHA-256 `7eba117c6359d811cafbc86933e6207129a88f788319882be8ab1acd1300f7a3`。安装器报告 154 文件、4,327,413 bytes、产品 3.0.0、引擎 1.3.6，发现 8 工具。`node tools/doctor-local.mjs --prefix <隔离前缀>` 退出 0，校验 153 文件；安装后 CLI --help 返回用法。
- 在隔离 CODEX_HOME 用 `codex mcp add corplay -- <固定 Node> <候选 gateway/mcp-stdio.mjs>` 注册，`codex mcp get corplay` 回读 `enabled: true` 与 stdio 启动参数。注册配置 PASS；本轮当前已启动的 Codex 聊天未加载隔离配置，真实注册端从自然语言触发调用依然 NOT_RUN。旧客户端配置和旧安装无修改。
- 预登记 30 个合成业务案例，开发集 19，留出集 11，精确类别数已核对。独立金标未全部生成或审核，真实业务分母 30，实跑 0；没有召回率或通过率估计。八字/梅花首轮注册端业务、其余术数完整测试、新候选冻结回归、浏览器操作、独立起运等当前状态 NOT_RUN。Win/Linux N/A。
