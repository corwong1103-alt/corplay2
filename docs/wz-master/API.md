# Wenzhen v1 接口与接入
唯一总任务：[WZ-MASTER-001](https://github.com/corwong1103-alt/bazi-offline/issues/6)。开发候选不等于公开可用服务；当前没有获准生产URL。

## 四工具
| MCP名称 | HTTPS路径 | 请求 | 结果 |
|---|---|---|---|
| wenzhen_paipan | POST /v1/paipan | paipan.request.schema.json | 确定性四柱、十神/藏干/纳音/空亡/神煞、十二步大运、附加与解析时间、计算来源 |
| wenzhen_analyze | POST /v1/analyze | 同上 | 基础命盘 + 已批准且条件可机器确认的传统说明；其余 explicit insufficient_evidence |
| wenzhen_report | POST /v1/report | 同上 | 同一计算JSON + 中文Markdown，说明来源/流派/条件/限制；不调用模型 |
| wenzhen_evidence | POST /v1/evidence | rule_ids或corpus_ids，互斥 | 正式规则的页码/印本SHA/用途，或隔离的未校勘古籍元数据导航 |

请求/响应/错误权威文件在 contracts/v1；实际 Draft2020-12 validator 在CI对全部响应跑正反例，非仅JSON.parse。核心缺失拒绝成功，optional模块失败标partial。计算结果由bazi-offline唯一生成，不允许Agent凭记忆补四柱。

paipan必填：api_version=wenzhen.paipan.v1；calendar=solar/lunar；birth_datetime=YYYY-MM-DDTHH:mm:ss（本地固定UTC+08墙钟、无后缀）；time_precision=second/minute；sex=male/female；timezone_offset_minutes=480；longitude=-180..180；true_solar_time=on/off；late_zi=on/off；jieqi_source=lunar-js/wz；ref_year=1900..2100。农历必须显式lunar_is_leap，公历禁止此字段。分钟精度的秒必须00，未知/估计时辰拒绝。人元司令rysl和分析analysis_school可选，见Schema枚举；不匹配或未可靠编码的流派不借用其他流派断语。

范围1900..2100，表头/表尾缺运程时报错，不能输出假完整盘。没有IANA/DST推断；历史夏令时须由授权调用方先明确换算固定+08口径，不得静默当作支持任意城市。只收经度，不需要姓名/电话/出生医院。真太阳时采用已声明D2墙钟节气比较与D9经度120特判，非普适天文精度保证。交节比较分钟粒度，即使输入保留秒也不能宣称节气判定秒级准确。

## 客户端认证
云操作员在独立授权后提供endpoint和每客户端独立Bearer token。所有路径含healthz均需Authorization。不得把凭据放URL、GitHub或客户端提示词。仅持有相应wenzhen_* scope才能发现/调用工具；不要给不可信Agent全scope。
HTTPS响应Cache-Control=no-store；不落盘命例。错误形如 api_version=wenzhen.error.v1,status=error,error={code,message,retryable}，不回显输入。
| HTTP | 典型错误码 |
|---|---|
| 401 / 403 | E_UNAUTHORIZED / E_FORBIDDEN |
| 409 | E_VERSION_MISMATCH |
| 413 / 415 | E_BODY_TOO_LARGE / E_SCHEMA |
| 422 | 明确输入/引擎错误，核心未成功 |
| 429 | E_RATE_LIMIT，按Retry-After退避 |
| 408 / 503 | E_TIMEOUT / E_BUSY |
使用X-Wenzhen-Fingerprint可锁定预期版本，版本不匹配拒绝。core同输入同全指纹输出稳定；外层run ID是执行元数据，不属于计算事实。

## MCP
/mcp使用无状态Streamable HTTP协议2025-06-18。POST须Accept同时包含application/json和text/event-stream；返回JSON；GET不提供SSE并返回405。支持initialize、notifications/initialized、ping、tools/list、tools/call。无服务器推送/订阅/任务存储。工具错误为isError=true及版本化错误体；协议错误为JSON-RPC error。
参考：[传输规范](https://modelcontextprotocol.io/specification/2025-06-18/basic/transports)、[工具规范](https://modelcontextprotocol.io/specification/2025-06-18/server/tools)。此实现只承诺已测子集；OAuth 2.1发现/DCR/授权码+PKCE/刷新已实现并有测试，但未在公网端点做真实ChatGPT调用，不宣称全部MCP特性。

官方TypeScript SDK 1.32.2已用锁定依赖在Actions真实执行发现/调用/错误测试。SDK配置：
```js
const transport = new StreamableHTTPClientTransport(new URL(endpoint + '/mcp'), {
  requestInit: { headers: { Authorization: 'Bearer ' + tokenFromSecretStore } }
});
await client.connect(transport);
const result = await client.callTool({name:'wenzhen_paipan',arguments:validatedRequest});
```
此例须在获准客户端/云环境使用；不要求用户在Mac安装Node或启动服务。

Codex/DSH/ZCode如支持自定义远程MCP和header，可由操作员按其实际客户端配置接入；当前均没有真实客户端已连接的证明，不虚构配置字段或插件。ChatGPT的自定义MCP只支持OAuth/无认证；网关已补OAuth 2.1实现（docs/wz-master/CHATGPT-CONNECTOR.md），但真实公网调用未发生，仍不得标PASS。client-attestations.json如实列出ACTUAL与SIMULATED。

## GitHub Actions备用合成通道
仅允许workflow_dispatch选择synthetic-2020-male-001/002。禁止添加自由生辰/姓名等inputs。
用准确run_id、run_attempt获取 wenzhen-synthetic-<run>-<attempt> artifact，先验证ZIP digest，再验证result.json.manifest.json的SHA256和执行SHA/case，最后依冻结代码重算全部字段。失败或无artifact不能返回旧成功结果。
已实测run43085432787，artifact13886790914；ZIP、结果哈希和metadata在内存读取验证，未在用户电脑保存文件。结果短期保留1天，永久证据为源码、Commit、CI URL与脱敏验证摘要。

## 当前1.3.6候选补充

analyze/report/evidence均返回knowledge_conflicts：冻结C-001..006的in-progress冲突导航，applied=false、supports_formal_claim=false；未批准引用只定位，不变成正式规则。analyze/report含26条rule_evaluations，每条给条件结果、检查、来源和限定scope；analysis只取匹配窄范围，不等于整卡综合判断成立。Schema锁定来源身份/页码/卡片版本，拒绝未知规则、篡改或额外顶层断语。

报告包含规范化墙钟/农历、四柱明细、附加盘验证状态、完整12步大运、逐卡判定、流派冲突与限制。scope.start_second_validation为computed_not_independently_verified；H5显示诊断不能升级成服务器秒级oracle。

analysis_school增加精确名称李顺祥、沈氏子平真诠，只作批准来源过滤；不以其他体系算法填未知判断。BZ-RULE-000050的evidence返回partial和复核限制，不掩盖原卡元数据。

MCP初始化必须提供protocolVersion/capabilities/clientInfo，后续携带MCP-Protocol-Version=2025-06-18；非法params返回-32602，无可用旧协议会话版本推断时缺头拒绝。自定义Bearer header客户端受支持，自动OAuth/CORS浏览器完整接入不在已验证范围；仅用户本人启动与连接实际Agent。

OpenAPI evidence内联请求描述尚有与实际严格MCP inputSchema同步的小项（额外字段/去重/ID格式）；权威实际工具定义和服务拒绝行为更严格，不得据较宽文档放宽实现。该项保留在未完成清单，不伪称所有文档完全一致。
