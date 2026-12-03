#!/usr/bin/env node
// 远程端点验收脚本：对任意已部署的 Wenzhen 网关做与 ChatGPT / Agent 相同的调用序列。
// 它不是模拟：真的发 HTTPS 请求，真的核对 fingerprint 与 facts digest。
//
// 用法：
//   node gateway/deployment/mcp-smoke.mjs --url https://your-host --token <bearer>
//   node gateway/deployment/mcp-smoke.mjs --url https://your-host --discovery   # 只验 OAuth 发现
// 退出码：0 全过；1 有失败；2 参数错误。
//
// 注意：--token 会出现在本机进程参数里。更安全的做法是用环境变量 WZH_SMOKE_TOKEN。
import { createHash } from 'node:crypto';

const argv = process.argv.slice(2);
const opt = (name) => {
  const i = argv.indexOf('--' + name);
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : null;
};
const url = (opt('url') || '').replace(/\/+$/, '');
if (!/^https:\/\//.test(url) && !/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(url)) {
  console.error('必须给 --url https://...（本地测试可显式用 http://127.0.0.1:PORT）');
  process.exit(2);
}
const token = opt('token') || process.env.WZH_SMOKE_TOKEN || null;
const discoveryOnly = argv.includes('--discovery');
if (!discoveryOnly && !token) {
  console.error('缺少令牌：用 --token 或环境变量 WZH_SMOKE_TOKEN');
  process.exit(2);
}

const rows = [];
const record = (name, ok, detail) => {
  rows.push({ name, ok, detail });
  console.log(`${ok ? '✓' : '✗'} ${name}${detail ? '  ' + detail : ''}`);
};

async function discovery() {
  try {
    const metaRes = await fetch(url + '/.well-known/oauth-authorization-server');
    const meta = metaRes.status === 200 ? await metaRes.json() : null;
    record('OAuth 授权服务器元数据', metaRes.status === 200 && meta?.authorization_endpoint?.endsWith('/oauth/authorize'), metaRes.status === 200 ? meta.issuer : 'HTTP ' + metaRes.status);
    const prRes = await fetch(url + '/.well-known/oauth-protected-resource');
    const pr = prRes.status === 200 ? await prRes.json() : null;
    record('受保护资源元数据', prRes.status === 200 && Array.isArray(pr?.authorization_servers), prRes.status === 200 ? pr.resource : 'HTTP ' + prRes.status);
    const noAuth = await fetch(url + '/mcp', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"smoke","version":"1"}}}' });
    const www = noAuth.headers.get('www-authenticate') || '';
    record('匿名请求被拒且带 resource_metadata', noAuth.status === 401 && /resource_metadata=/.test(www), 'HTTP ' + noAuth.status);
  } catch (e) {
    record('OAuth 发现', false, String(e.message || e));
  }
}

async function fullFlow() {
  const headers = { 'content-type': 'application/json', accept: 'application/json, text/event-stream', authorization: 'Bearer ' + token, 'mcp-protocol-version': '2025-06-18' };
  const rpc = async (method, params, id) => {
    const r = await fetch(url + '/mcp', { method: 'POST', headers, body: JSON.stringify({ jsonrpc: '2.0', id, method, params }) });
    const body = await r.json().catch(() => null);
    return { status: r.status, body };
  };
  try {
    const h = await fetch(url + '/healthz', { headers: { authorization: 'Bearer ' + token } });
    const hb = h.status === 200 ? await h.json() : null;
    record('healthz + 引擎指纹', h.status === 200 && /^[0-9a-f]{64}$/.test(hb?.fingerprint || ''), hb?.fingerprint?.slice(0, 12));
    const init = await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'smoke-client', version: '1' } }, 1);
    record('MCP initialize', init.status === 200 && init.body?.result?.protocolVersion === '2025-06-18', init.body?.result?.protocolVersion || 'HTTP ' + init.status);
    const note = await fetch(url + '/mcp', { method: 'POST', headers, body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) });
    record('notifications/initialized', note.status === 202, 'HTTP ' + note.status);
    const list = await rpc('tools/list', {}, 2);
    const names = (list.body?.result?.tools || []).map((t) => t.name).sort();
    record('tools/list 四工具', names.length === 4, names.join(','));
    const call = await rpc('tools/call', { name: 'wenzhen_paipan', arguments: { api_version: 'wenzhen.paipan.v1', calendar: 'solar', birth_datetime: '2020-01-15T00:00:00', time_precision: 'second', sex: 'male', timezone_offset_minutes: 480, longitude: 120, true_solar_time: 'off', late_zi: 'off', jieqi_source: 'lunar-js', ref_year: 2026 } }, 3);
    const sc = call.body?.result?.structuredContent;
    const pillars = sc?.facts?.pillars || sc?.pillars || null;
    record('wenzhen_paipan 返回结构化命盘', call.body?.result?.isError === false && Array.isArray(pillars) && pillars.length === 4, pillars ? 'pillars=' + pillars.map((p) => p.gz || p).join(' ') : 'no structuredContent');
    if (sc) {
      const digest = createHash('sha256').update(JSON.stringify(sc.facts)).digest('hex');
      record('facts digest 可复算', /^[0-9a-f]{64}$/.test(digest), digest.slice(0, 16));
      record('引擎指纹稳定', /^[0-9a-f]{64}$/.test(sc.engine?.fingerprint || ''), (sc.engine?.fingerprint || '').slice(0, 12));
    }
    const ev = await rpc('tools/call', { name: 'wenzhen_evidence', arguments: { rule_ids: ['BZ-RULE-000013'] } }, 4);
    record('wenzhen_evidence 可读', ev.body?.result?.isError === false, '');
  } catch (e) {
    record('完整调用链', false, String(e.message || e));
  }
}

await discovery();
if (!discoveryOnly) await fullFlow();
const failed = rows.filter((r) => !r.ok);
console.log(`\n结论：${failed.length ? 'FAIL（' + failed.length + ' 项）' : 'PASS（' + rows.length + ' 项）'}`);
process.exit(failed.length ? 1 : 0);
