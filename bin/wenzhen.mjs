#!/usr/bin/env node
// Wenzhen CLI：与 MCP stdio 共用同一 service.callTool，不复制任何算法。
// 用法：
//   wenzhen paipan   [--in req.json] [--pretty]
//   wenzhen analyze  [--in req.json] [--pretty]
//   wenzhen report   [--in req.json] [--pretty]
//   wenzhen evidence [--in req.json] [--pretty]
//   wenzhen --version
// 输入也可以直接走 stdin（管道）。成功输出 JSON 到 stdout；失败输出错误 JSON 并以 1 退出。
import { readFileSync } from 'node:fs';
import { callTool } from '../gateway/service.mjs';
import { errorEnvelope } from '../gateway/errors.mjs';
import { fingerprint } from '../gateway/version.mjs';
import { PRODUCT_VERSION, ENGINE_VERSION, CLI_ADAPTER_VERSION, MCP_ADAPTER_VERSION } from '../gateway/adapters.mjs';

const TOOLS = { paipan: 'wenzhen_paipan', analyze: 'wenzhen_analyze', report: 'wenzhen_report', evidence: 'wenzhen_evidence' };
const argv = process.argv.slice(2);
const opt = (name) => { const i = argv.indexOf('--' + name); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : null; };

if (argv.includes('--version') || argv.length === 0) {
  process.stdout.write(JSON.stringify({ name: 'wenzhen', product_version: PRODUCT_VERSION, engine_version: ENGINE_VERSION, cli_adapter_version: CLI_ADAPTER_VERSION, mcp_adapter_version: MCP_ADAPTER_VERSION, engine_fingerprint: fingerprint(), tools: Object.keys(TOOLS) }) + '\n');
  process.exit(argv.length === 0 ? 2 : 0);
}

const cmd = argv[0];
if (!TOOLS[cmd]) {
  process.stderr.write('用法: wenzhen <paipan|analyze|report|evidence> [--in file] [--pretty]\n');
  process.exit(2);
}

let input = '';
const file = opt('in');
try {
  input = file ? readFileSync(file, 'utf8') : readFileSync(0, 'utf8');
} catch (e) {
  process.stdout.write(JSON.stringify(errorEnvelope({ code: 'E_INPUT_READ' })) + '\n');
  process.exit(1);
}
if (!input.trim()) {
  process.stdout.write(JSON.stringify(errorEnvelope({ code: 'E_EMPTY_INPUT' })) + '\n');
  process.exit(1);
}

let args;
try { args = JSON.parse(input); }
catch {
  process.stdout.write(JSON.stringify(errorEnvelope({ code: 'E_INVALID_JSON' })) + '\n');
  process.exit(1);
}

try {
  const value = callTool(TOOLS[cmd], args);
  process.stdout.write(JSON.stringify(value, null, argv.includes('--pretty') ? 2 : 0) + '\n');
} catch (e) {
  process.stdout.write(JSON.stringify(errorEnvelope(e)) + '\n');
  process.exit(1);
}
