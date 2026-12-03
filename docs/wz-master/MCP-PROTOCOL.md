# MCP transport与范围

本候选实现固定2025-06-18无会话Streamable HTTP，仅JSON响应，GET /mcp返回405；不支持旧SSE专用传输与服务端推送。已实现同源OAuth 2.1（发现/DCR/授权码+PKCE/刷新）供ChatGPT类客户端使用，见CHATGPT-CONNECTOR.md；公网真实调用未发生。

依据官方[transport规范](https://modelcontextprotocol.io/specification/2025-06-18/basic/transports)与[lifecycle规范](https://modelcontextprotocol.io/specification/2025-06-18/basic/lifecycle)：初始化必须携带protocolVersion、对象capabilities与clientInfo.name/version。支持的协议保持同版本；不支持的版本回应本服务支持的2025-06-18供客户端决定断开。后续请求必须携带MCP-Protocol-Version=2025-06-18；本无会话实现不能从会话推断版本，缺少头部拒绝。工具调用params类型错误、未知分页cursor返回JSON-RPC -32602，不返回伪成功。

已鉴权且无Origin的服务客户端受支持；浏览器Origin只允许精确配置的HTTPS origin或本机测试HTTP origin。JSON-RPC Accept须含application/json与text/event-stream。只读重放不产生持久任务，不按请求缓存私人结果。配置非法数值、空/重复token、非法origin启动即E_CONFIG。实际SDK测试是SIMULATED，不是另一位Agent。

用户控制所有Agent启动/切换；工程测试只运行普通合成客户端，不调用任何Agent CLI/API/UI。
