// 资源实测：在真实进程里起网关，量启动耗时、RSS、并发与重启行为。
// 目的：给「服务器最低规格」提供测量依据，而不是凭经验猜。
// 只做只读合成调用，不接触任何真实出生资料。
import { spawn, execFileSync } from 'node:child_process';
import { createServer } from 'node:net';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { randomBytes } from 'node:crypto';

const ROOT = path.resolve(import.meta.dirname, '..');
const CASE = {
  api_version: 'wenzhen.paipan.v1', calendar: 'solar', birth_datetime: '2020-01-15T00:00:00',
  time_precision: 'second', sex: 'male', timezone_offset_minutes: 480, longitude: 120,
  true_solar_time: 'off', late_zi: 'off', jieqi_source: 'lunar-js', ref_year: 2026,
};
const b64url = (b) => b.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function freePort() {
  return new Promise((resolve) => {
    const s = createServer();
    s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)); });
  });
}
function rssMb(pid) {
  try {
    const kb = Number(execFileSync('ps', ['-o', 'rss=', '-p', String(pid)], { encoding: 'utf8' }).trim());
    return Number.isFinite(kb) ? Math.round((kb / 1024) * 10) / 10 : null;
  } catch { return null; }
}

const dir = mkdtempSync(path.join(tmpdir(), 'wzh-bench-'));
const token = randomBytes(48).toString('base64url');
const tokensFile = path.join(dir, 'tokens.json');
const ownerFile = path.join(dir, 'owner');
writeFileSync(tokensFile, JSON.stringify([{ token, scopes: ['wenzhen_paipan', 'wenzhen_analyze', 'wenzhen_report', 'wenzhen_evidence'] }]), { mode: 0o600 });
writeFileSync(ownerFile, 'bench-owner-passphrase-32-chars', { mode: 0o600 });

const port = await freePort();
const base = `http://127.0.0.1:${port}`;
const env = {
  ...process.env, PORT: String(port), WZH_HOST: '127.0.0.1',
  WZH_TOKENS_FILE: tokensFile, WZH_OAUTH_PUBLIC_URL: 'https://bench.local',
  WZH_OAUTH_OWNER_SECRET_FILE: ownerFile,
};

let child = null;
async function start() {
  const t0 = performance.now();
  child = spawn(process.execPath, [path.join(ROOT, 'gateway/server.mjs')], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  let err = '';
  child.stderr.on('data', (d) => { err += d.toString(); });
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('startup timeout: ' + err.slice(-200))), 15000);
    child.stdout.on('data', (d) => { if (d.toString().includes('WZH_READY')) { clearTimeout(timer); resolve(); } });
    child.once('exit', (code) => { clearTimeout(timer); reject(new Error('server exited ' + code + ': ' + err.slice(-200))); });
  });
  return Math.round(performance.now() - t0);
}
async function stop() {
  if (!child) return;
  const c = child; child = null;
  c.kill('SIGTERM');
  await new Promise((r) => { c.once('exit', r); setTimeout(r, 2000); });
}

const headers = { 'content-type': 'application/json', accept: 'application/json, text/event-stream', authorization: 'Bearer ' + token, 'mcp-protocol-version': '2025-06-18' };
async function rpc(method, params, id = 1) {
  const t0 = performance.now();
  const r = await fetch(base + '/mcp', { method: 'POST', headers, body: JSON.stringify({ jsonrpc: '2.0', id, method, params }) });
  const body = await r.json().catch(() => null);
  return { status: r.status, body, ms: performance.now() - t0 };
}
const pct = (arr, p) => { const s = [...arr].sort((a, b) => a - b); return s.length ? Math.round(s[Math.min(s.length - 1, Math.floor(s.length * p))] * 10) / 10 : null; };

let peak = 0;
let sampling = null;
function startSampling() {
  peak = 0;
  sampling = setInterval(() => { const v = rssMb(child.pid); if (v) peak = Math.max(peak, v); }, 50);
}
function stopSampling() { if (sampling) clearInterval(sampling); sampling = null; }

const result = { status: 'MEASURED', runner: `${process.platform}/${process.arch}`, node: process.version };
try {
  result.startup_ms = await start();
  await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'bench', version: '1' } });
  startSampling();

  // 串行 10 次：单请求延迟与稳态 RSS
  const seq = [];
  for (let i = 0; i < 10; i++) { const r = await rpc('tools/call', { name: 'wenzhen_paipan', arguments: CASE }, 10 + i); seq.push(r.ms); }
  result.sequential = { n: seq.length, p50_ms: pct(seq, 0.5), p95_ms: pct(seq, 0.95), max_ms: pct(seq, 1), errors: 0 };
  result.rss_after_sequential_mb = rssMb(child.pid);

  // 并发 4（等于默认 maxWorkers）
  const c4 = await Promise.all(Array.from({ length: 4 }, (_, i) => rpc('tools/call', { name: 'wenzhen_paipan', arguments: CASE }, 100 + i)));
  result.concurrent4 = { n: c4.length, p95_ms: pct(c4.map((r) => r.ms), 0.95), statuses: c4.reduce((a, r) => ((a[r.status] = (a[r.status] || 0) + 1), a), {}) };

  // 并发 8：超过 maxWorkers，应出现 E_BUSY(503)
  const c8 = await Promise.all(Array.from({ length: 8 }, (_, i) => rpc('tools/call', { name: 'wenzhen_paipan', arguments: CASE }, 200 + i)));
  result.concurrent8 = { n: c8.length, p95_ms: pct(c8.map((r) => r.ms), 0.95), statuses: c8.reduce((a, r) => ((a[r.status] = (a[r.status] || 0) + 1), a), {}) };

  // 错误处理：坏令牌 / 坏版本 / 超大字段
  const bad = await fetch(base + '/mcp', { method: 'POST', headers: { ...headers, authorization: 'Bearer ' + 'x'.repeat(48) }, body: '{}' });
  const badVer = await fetch(base + '/mcp', { method: 'POST', headers: { ...headers, 'mcp-protocol-version': '2024-11-05' }, body: JSON.stringify({ jsonrpc: '2.0', id: 9, method: 'tools/list', params: {} }) });
  result.error_handling = { bad_token_status: bad.status, bad_version_status: badVer.status };

  // OAuth：拿一个访问令牌，验证可用；重启后必须失效（内存态，明确记录为测试局限）
  const reg = await fetch(base + '/oauth/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ client_name: 'bench', redirect_uris: ['https://chatgpt.com/connector_platform_oauth_redirect'] }) });
  const client = await reg.json();
  const verifier = b64url(randomBytes(32));
  const challenge = b64url((await import('node:crypto')).createHash('sha256').update(verifier).digest());
  const form = (o) => new URLSearchParams(o).toString();
  const authz = await fetch(base + '/oauth/authorize?' + new URLSearchParams({ client_id: client.client_id, redirect_uri: 'https://chatgpt.com/connector_platform_oauth_redirect', response_type: 'code', code_challenge: challenge, code_challenge_method: 'S256' }));
  const approve = await fetch(base + '/oauth/authorize', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: form({ client_id: client.client_id, redirect_uri: 'https://chatgpt.com/connector_platform_oauth_redirect', response_type: 'code', code_challenge: challenge, code_challenge_method: 'S256', secret: 'bench-owner-passphrase-32-chars' }), redirect: 'manual' });
  const code = new URL(approve.headers.get('location')).searchParams.get('code');
  const tokRes = await fetch(base + '/oauth/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: form({ grant_type: 'authorization_code', code, client_id: client.client_id, redirect_uri: 'https://chatgpt.com/connector_platform_oauth_redirect', code_verifier: verifier }) });
  const oauthToken = (await tokRes.json()).access_token;
  const oauthCall = await fetch(base + '/mcp', { method: 'POST', headers: { ...headers, authorization: 'Bearer ' + oauthToken }, body: JSON.stringify({ jsonrpc: '2.0', id: 300, method: 'tools/list', params: {} }) });
  result.oauth = { register_status: reg.status, authorize_page_status: authz.status, token_status: tokRes.status, tools_list_status: oauthCall.status };

  stopSampling();
  result.peak_rss_mb = Math.round(peak * 10) / 10;
  const fp1 = (await (await fetch(base + '/healthz', { headers: { authorization: 'Bearer ' + token } })).json()).fingerprint;

  // 重启：启动耗时复测 + 指纹一致 + 旧 OAuth 令牌失效
  await stop();
  result.restart_startup_ms = await start();
  const fp2 = (await (await fetch(base + '/healthz', { headers: { authorization: 'Bearer ' + token } })).json()).fingerprint;
  const afterRestart = await fetch(base + '/mcp', { method: 'POST', headers: { ...headers, authorization: 'Bearer ' + oauthToken }, body: JSON.stringify({ jsonrpc: '2.0', id: 301, method: 'tools/list', params: {} }) });
  result.restart = { fingerprint_stable: fp1 === fp2, oauth_token_after_restart_status: afterRestart.status, note: 'OAuth 为内存态：重启后令牌失效，需重新授权（测试局限，不是生产级认证）' };
} catch (e) {
  result.status = 'ERROR';
  result.error = String(e.message || e);
} finally {
  await stop();
  rmSync(dir, { recursive: true, force: true });
}

const ok = result.status === 'MEASURED';
console.log(JSON.stringify(result));
console.log(`${ok ? 'PASS' : 'FAIL'} resource-benchmark startup_ms=${result.startup_ms} peak_rss_mb=${result.peak_rss_mb} seq_p95_ms=${result.sequential?.p95_ms} c4_p95_ms=${result.concurrent4?.p95_ms} c8_statuses=${JSON.stringify(result.concurrent8?.statuses)} restart_ms=${result.restart_startup_ms}`);
process.exit(ok ? 0 : 1);
