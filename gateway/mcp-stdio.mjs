#!/usr/bin/env node
// MCP stdio 服务器：面向本地 Agent 安装包，不监听端口、不联网、不常驻。
//
// 协议要点：
//   · stdin/stdout 均为「一行一条 JSON-RPC 2.0 消息」；stdout 只允许协议消息。
//   · 日志一律走 stderr，且不打印出生资料、参数或结果。
//   · 支持 initialize / notifications/initialized / tools/list / tools/call / ping。
//   · 未知方法 -32601，参数错误 -32602，解析失败 -32700，内部错误 -32603。
//
// 与 HTTP 网关共用 service.callTool，因此 MCP 与 CLI 不可能出现两套算法。
import { createInterface } from 'node:readline';
import { callTool, toolDefinitions } from './product.mjs';
import { errorEnvelope } from './product-errors.mjs';
import { fingerprint } from './version.mjs';
import { PRODUCT_VERSION, ENGINE_VERSION, MCP_ADAPTER_VERSION } from './product.mjs';

const PROTOCOL = '2025-06-18';
const SERVER = { name: 'corplay', version: PRODUCT_VERSION, fingerprint: fingerprint(), engine_version: ENGINE_VERSION, adapter_version: MCP_ADAPTER_VERSION };
let initialized = false;
const MAX_LINE = 1_048_576;
const log = (msg) => { try { process.stderr.write(`[corplay] ${msg}\n`); } catch { /* stderr 不可写时静默 */ } };

if (process.argv.includes('--version')) {
  process.stdout.write(JSON.stringify({ name: SERVER.name, product_version: SERVER.version, engine_version: SERVER.engine_version, mcp_adapter_version: SERVER.adapter_version, engine_fingerprint: SERVER.fingerprint, protocol: PROTOCOL }) + '\n');
  process.exit(0);
}

function send(msg) {
  try { process.stdout.write(JSON.stringify(msg) + '\n'); }
  catch { process.exit(0); }
}
const result = (id, value) => send({ jsonrpc: '2.0', id, result: value });
const failure = (id, code, message) => send({ jsonrpc: '2.0', id, error: { code, message } });

function handle(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return failure(null, -32600, 'Invalid Request');
  const { id } = body;
  if (body.jsonrpc !== '2.0' || typeof body.method !== 'string') return failure(id ?? null, -32600, 'Invalid Request');
  // 通知（无 id）不回复；MCP 的 initialized/cancelled 都属于这一类。
  if (!Object.hasOwn(body, 'id')) return undefined;

  if (body.method === 'initialize') {
    const p = body.params;
    if (!p || typeof p !== 'object' || Array.isArray(p) || typeof p.protocolVersion !== 'string' || !p.protocolVersion
      || typeof p.capabilities !== 'object' || p.capabilities === null
      || typeof p.clientInfo !== 'object' || p.clientInfo === null
      || typeof p.clientInfo.name !== 'string' || !p.clientInfo.name
      || typeof p.clientInfo.version !== 'string' || !p.clientInfo.version) return failure(id, -32602, 'Invalid params');
    initialized = true;
    return result(id, { protocolVersion: PROTOCOL, capabilities: { tools: { listChanged: false } }, serverInfo: { name: SERVER.name, version: SERVER.version }, _meta: { engine_version: SERVER.engine_version, engine_fingerprint: SERVER.fingerprint, mcp_adapter_version: SERVER.adapter_version } });
  }
  if (body.method === 'ping') return result(id, {});
  // MCP 要求先 initialize；未初始化就调用工具/列表按规范报 -32002。
  if (!initialized) return failure(id, -32002, 'Server not initialized');
  if (body.method === 'tools/list') {
    const p = body.params;
    if (p !== undefined && (typeof p !== 'object' || p === null || Array.isArray(p) || Object.hasOwn(p, 'cursor'))) return failure(id, -32602, 'Invalid params');
    return result(id, { tools: toolDefinitions() });
  }
  if (body.method === 'tools/call') {
    const p = body.params;
    if (!p || typeof p !== 'object' || Array.isArray(p) || typeof p.name !== 'string' || !p.name
      || (p.arguments !== undefined && (typeof p.arguments !== 'object' || p.arguments === null || Array.isArray(p.arguments)))) return failure(id, -32602, 'Invalid params');
    try {
      const value = callTool(p.name, p.arguments);
      return result(id, { isError: false, content: [{ type: 'text', text: value.api_version?.endsWith('.research.v1') ? '研究排盘结果见 structuredContent。' : value.api_version?.startsWith('corplay.') ? (value.view==='summary'?value.summary:'corplay '+value.view+'：本页 '+value.pagination.returned+' 项；'+(value.pagination.complete?'已到尾页。':'请用 next_cursor 继续。')+' 完整数据见 structuredContent。') : JSON.stringify(value) }], structuredContent: value });
    } catch (e) {
      const env = errorEnvelope(e);
      return result(id, { isError: true, content: [{ type: 'text', text: JSON.stringify(env) }] });
    }
  }
  return failure(id, -32601, 'Method not found');
}

const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on('line', (line) => {
  if (line.length > MAX_LINE) return failure(null, -32600, 'Request too large');
  const text = line.trim();
  if (!text) return;
  let body;
  try { body = JSON.parse(text); }
  catch { return failure(null, -32700, 'Parse error'); }
  try { handle(body); }
  catch (e) { log('internal error: ' + (e && e.code ? e.code : 'E_INTERNAL')); failure(body && Object.hasOwn(body, 'id') ? body.id : null, -32603, 'Internal error'); }
});
// Do not force exit on EOF: large analyze/report responses may still be buffered.
rl.on('close', () => { process.exitCode = 0; });
process.on('SIGTERM', () => process.exit(0));
process.on('SIGINT', () => process.exit(0));
log(`stdio ready protocol=${PROTOCOL} fingerprint=${SERVER.fingerprint.slice(0, 12)}`);
