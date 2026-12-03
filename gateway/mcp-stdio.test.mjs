// MCP stdio 真实子进程测试：初始化、工具发现、四工具调用、错误、连续调用、干净退出。
// stdout 必须只有 JSON-RPC；日志走 stderr。
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import path from 'node:path';
import { PRODUCT_VERSION } from './product.mjs';
import { createRequire } from 'node:module';
const requireZiwei = createRequire(new URL('../systems/ziwei/ziwei.mjs', import.meta.url));
let ziweiInstalled;
try { ziweiInstalled = requireZiwei('iztro/package.json').version === '2.6.5'; }
catch (error) { if (error.code !== 'MODULE_NOT_FOUND') throw error; }

const SERVER = path.resolve(import.meta.dirname, 'mcp-stdio.mjs');
const CASE = {
  api_version: 'wenzhen.paipan.v1', calendar: 'solar', birth_datetime: '2020-01-15T00:00:00',
  time_precision: 'second', sex: 'male', timezone_offset_minutes: 480, longitude: 120,
  true_solar_time: 'off', late_zi: 'off', jieqi_source: 'lunar-js', ref_year: 2026,
};

const child = spawn(process.execPath, [SERVER], { stdio: ['pipe', 'pipe', 'pipe'] });
const got = [];
createInterface({ input: child.stdout }).on('line', (line) => {
  // 每一行都必须是合法 JSON，且带 jsonrpc 字段；否则就是 stdout 被污染。
  const msg = JSON.parse(line);
  assert.equal(msg.jsonrpc, '2.0', 'stdout 只能输出 JSON-RPC');
  got.push(msg);
});
child.stderr.on('data', () => {});
const send = (o) => child.stdin.write(JSON.stringify(o) + '\n');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

send({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1' } } });
send({ jsonrpc: '2.0', method: 'notifications/initialized' });
send({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} });
send({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'corplay_paipan', arguments: CASE } });
send({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'corplay_analyze', arguments: CASE } });
send({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'corplay_evidence', arguments: { rule_ids: ['BZ-RULE-000013'] } } });
send({ jsonrpc: '2.0', id: 6, method: 'tools/call', params: { name: 'corplay_report', arguments: CASE } });
send({ jsonrpc: '2.0', id: 7, method: 'tools/call', params: { name: 'corplay_paipan', arguments: { sex: 'male' } } });
send({ jsonrpc: '2.0', id: 8, method: 'not.a.method', params: {} });
send({ jsonrpc: '2.0', id: 9, method: 'tools/call', params: { name: 'corplay_paipan', arguments: [] } });
child.stdin.write('not json\n');
await wait(2500);
child.stdin.end();
const exitCode = await new Promise((r) => child.on('exit', r));

assert.equal(got.length, 10, '通知不产生响应；每个带 id 的请求一条响应，解析失败另有一条 -32700');
assert.equal(got[0].result.protocolVersion, '2025-06-18');
assert.equal(got[0].result.serverInfo.name, 'corplay');
assert.equal(got[0].result.serverInfo.version, PRODUCT_VERSION);
assert.equal(got[0].result._meta.engine_version, '1.3.6');
assert.equal(got[0].result._meta.mcp_adapter_version, PRODUCT_VERSION);
assert.match(got[0].result._meta.engine_fingerprint, /^[0-9a-f]{64}$/);
const core = ['corplay_analyze', 'corplay_evidence', 'corplay_paipan', 'corplay_report'];
const research = ['corplay_divination', 'corplay_knowledge', ...(ziweiInstalled ? ['corplay_compare','corplay_ziwei'] : [])];
assert.deepEqual(got[1].result.tools.map((t) => t.name).sort(), [...core, ...research].sort());
for (const tool of got[1].result.tools.filter(tool => core.includes(tool.name) && tool.name !== 'corplay_evidence')) {
  const offset = tool.inputSchema.properties.timezone_offset_minutes;
  assert.equal(offset.type, 'integer', tool.name);
  assert.equal(offset.const, 480, tool.name);
}
const chart = got[2].result.structuredContent;
assert.equal(chart.facts.pillars.map((p) => p.gz).join(' '), '己亥 丁丑 丁巳 庚子');
assert.match(chart.engine.fingerprint, /^[0-9a-f]{64}$/);
assert.equal(got[3].result.isError, false);
assert.equal(got[3].result.structuredContent.sections !== undefined, true);
assert.equal(got[4].result.isError, false);
assert.equal(got[4].result.structuredContent.evidence[0].rule_id, 'BZ-RULE-000013');
assert.equal(got[5].result.isError, false);
assert.equal(got[5].result.structuredContent.view, 'summary');
assert.equal(got[6].result.isError, true, '缺字段必须 isError');
assert.equal(got[7].error.code, -32601);
assert.equal(got[8].error.code, -32602);
assert.equal(got.filter((m) => m.error && m.error.code === -32700).length, 1, '非法 JSON 必须回 -32700');
assert.equal(exitCode, 0, 'stdin 关闭后应正常退出');

// 边界：未初始化调用、超大输入、SIGTERM、旧协议版本。
const c2 = spawn(process.execPath, [SERVER], { stdio: ['pipe', 'pipe', 'pipe'] });
const got2 = [];
createInterface({ input: c2.stdout }).on('line', (l) => got2.push(JSON.parse(l)));
c2.stderr.on('data', () => {});
c2.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }) + '\n');
c2.stdin.write('x'.repeat(1_100_000) + '\n');
c2.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'initialize', params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'old', version: '1' } } }) + '\n');
await wait(1200);
c2.kill('SIGTERM');
const exit2 = await new Promise((r) => c2.on('exit', (code, sig) => r({ code, sig })));
assert.equal(got2[0].error.code, -32002, '未初始化必须先报 -32002');
assert.equal(got2.some((m) => m.error && m.error.code === -32600), true, '超大输入必须被拒');
assert.equal(got2.find((m) => m.id === 2).result.protocolVersion, '2025-06-18', '服务端返回自己支持的协议版本');
assert.equal(exit2.code, 0, 'SIGTERM 应干净退出');

console.log('MCP stdio: initialize/list/4 tools/errors/sequential/order/oversize/SIGTERM/clean-exit PASS');
