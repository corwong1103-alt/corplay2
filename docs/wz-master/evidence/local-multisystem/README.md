# 本机工程回执

- 源码提交 `5fe1868572661e4ae9253b9f668cc7660592ebec`，macOS arm64，Node v22.23.5。运行 `bash tools/test-local.sh`，退出 0。旧工程门禁 7/7，固定验收 12/12，新增 MCP schema、研究判据分页和流派隔离测试通过。详细分项见 [本地测试摘要](local-test-summary.txt)。
- 单独遍历合成例原局、首步大运和 2026 流年全部 481 页，对照未分页记录得到 1,439 个完整片段。[分页计数](knowledge-pagination.jsonl)
- Node 22.23.5 下原有共存测试复建历史 Wenzhen 安装包，SHA256 保持 `26b7ff71aa747ce7afee532c808fdc609dfbe815df8cafb0e31649eb25cb9282`，新版卸载后旧版仍可运行。新安装流程另作独立前缀实测。
- 历史 V8 冻结安装包和解包器已将下载文件校验到历史记录。保留的 V8 质量证据归档 SHA256 为 `74e1ccbeacd38a1ffcb92d9ccb059ecd5e2acd64f07eccd12d154b11c0780902`。
- macOS LibreSSL 用 `-nodes -addext` 生成临时证书，单独运行 `node gateway/tls.test.mjs` 与 `node gateway/contract-regression.test.mjs` 均通过。HTTPS 是旧入口兼容测试，当前安装不要求 HTTPS 服务。
- Agent 工具协议测试启动本地工具子进程。真实客户端会话、人工命理审查、Windows 和 Linux 为 NOT_RUN。
