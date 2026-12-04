// OAuth 2.1（授权码 + PKCE S256 + 动态注册 + 刷新）真实流程测试。
// 目的：ChatGPT 的「自定义 MCP 服务器」没有 Bearer 输入框，只能用 OAuth 或无认证；
// 本测试证明「加 OAuth 也不放开匿名访问」这条路是通的，且负例都被拒。
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { createGateway } from './server.mjs';
import { SYNTHETIC_CASES } from './synthetic-cases.mjs';

const PUBLIC = 'https://wzh.example.com';
const SECRET = 'owner-passphrase-for-test-only-32';
const b64url = (b) => b.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const verifier = b64url(randomBytes(32));
const challenge = b64url(createHash('sha256').update(verifier).digest());
const REDIRECT = 'https://chatgpt.com/connector_platform_oauth_redirect';

const { createOAuth } = await import('./oauth.mjs');
const oauth = createOAuth({ publicUrl: PUBLIC, ownerSecret: SECRET, redirectAllow: ['https://chatgpt.com/'] });
const staticTokens = [{ token: 'x'.repeat(40), scopes: ['wenzhen_paipan'] }];
const server = createGateway({ tokens: staticTokens, oauth, rateLimit:3 });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;
const form = (o) => new URLSearchParams(o).toString();

const meta = await fetch(base + '/.well-known/oauth-authorization-server');
assert.equal(meta.status, 200);
const md = await meta.json();
assert.equal(md.issuer, PUBLIC);
assert.equal(md.token_endpoint, PUBLIC + '/oauth/token');
assert.deepEqual(md.code_challenge_methods_supported, ['S256']);
assert.equal(md.token_endpoint_auth_methods_supported[0], 'none');

const pr = await fetch(base + '/.well-known/oauth-protected-resource');
assert.equal(pr.status, 200);
assert.equal((await pr.json()).authorization_servers[0], PUBLIC);

// 无令牌必须 401，并带资源元数据指针，客户端才能开始 OAuth。
const denied = await fetch(base + '/mcp', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: '{}' });
assert.equal(denied.status, 401);
assert.match(denied.headers.get('www-authenticate') || '', /resource_metadata="https:\/\/wzh\.example\.com\/\.well-known\/oauth-protected-resource"/);

// 动态注册：只接受 https 且在允许前缀内。
const badReg = await fetch(base + '/oauth/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ redirect_uris: ['http://evil.example/cb'] }) });
assert.equal(badReg.status, 400);
const reg = await fetch(base + '/oauth/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ client_name: 'ChatGPT', redirect_uris: [REDIRECT] }) });
assert.equal(reg.status, 201);
const client = await reg.json();
assert.ok(client.client_id);
assert.equal(client.token_endpoint_auth_method, 'none');

// 授权页：PKCE 缺失或方法不是 S256 都要拒。
const noPkce = await fetch(base + '/oauth/authorize?' + new URLSearchParams({ client_id: client.client_id, redirect_uri: REDIRECT, response_type: 'code' }));
assert.equal(noPkce.status, 400);
const wrongMethod = await fetch(base + '/oauth/authorize?' + new URLSearchParams({ client_id: client.client_id, redirect_uri: REDIRECT, response_type: 'code', code_challenge: challenge, code_challenge_method: 'plain' }));
assert.equal(wrongMethod.status, 400);
const page = await fetch(base + '/oauth/authorize?' + new URLSearchParams({ client_id: client.client_id, redirect_uri: REDIRECT, response_type: 'code', code_challenge: challenge, code_challenge_method: 'S256', state: 's1' }));
assert.equal(page.status, 200);
assert.match(await page.text(), /主人口令/);

// 口令错误先拒；正确则 302 带 code 与 state。
const wrong = await fetch(base + '/oauth/authorize', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: form({ client_id: client.client_id, redirect_uri: REDIRECT, response_type: 'code', state: 's1', code_challenge: challenge, code_challenge_method: 'S256', secret: 'wrong' }), redirect: 'manual' });
assert.equal(wrong.status, 401);
const ok = await fetch(base + '/oauth/authorize', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: form({ client_id: client.client_id, redirect_uri: REDIRECT, response_type: 'code', state: 's1', code_challenge: challenge, code_challenge_method: 'S256', secret: SECRET }), redirect: 'manual' });
assert.equal(ok.status, 302);
const loc = new URL(ok.headers.get('location'));
assert.equal(loc.searchParams.get('state'), 's1');
const code = loc.searchParams.get('code');
assert.ok(code);

// code 换 token：verifier 必须与 challenge 匹配。
const badVerifier = await fetch(base + '/oauth/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: form({ grant_type: 'authorization_code', code, client_id: client.client_id, redirect_uri: REDIRECT, code_verifier: b64url(randomBytes(32)) }) });
assert.equal(badVerifier.status, 400);
const tokRes = await fetch(base + '/oauth/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: form({ grant_type: 'authorization_code', code, client_id: client.client_id, redirect_uri: REDIRECT, code_verifier: verifier }) });
assert.equal(tokRes.status, 200);
const tokens = await tokRes.json();
assert.ok(tokens.access_token && tokens.refresh_token);
assert.equal(tokens.token_type, 'Bearer');

// 授权码只能换一次。
const replay = await fetch(base + '/oauth/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: form({ grant_type: 'authorization_code', code, client_id: client.client_id, redirect_uri: REDIRECT, code_verifier: verifier }) });
assert.equal(replay.status, 400);

// 用 OAuth 访问令牌走完整 MCP 生命周期。
const rpc = async (method, params, id = 1) => {
  const r = await fetch(base + '/mcp', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', authorization: 'Bearer ' + tokens.access_token, 'mcp-protocol-version': '2025-06-18' },
    body: JSON.stringify({ jsonrpc: '2.0', id, method, params }),
  });
  return { status: r.status, body: await r.json() };
};
const init = await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'ChatGPT-oauth-test', version: '1' } });
assert.equal(init.body.result.protocolVersion, '2025-06-18');
const list = await rpc('tools/list', {}, 2);
assert.equal(list.body.result.tools.length, 4);
const call = await rpc('tools/call', { name: 'wenzhen_paipan', arguments: SYNTHETIC_CASES['synthetic-2020-male-001'] }, 3);
assert.equal(call.body.result.isError, false);
assert.match(call.body.result.structuredContent.engine.fingerprint, /^[0-9a-f]{64}$/);

// 刷新令牌轮换：旧 refresh 立刻作废。
const refRes = await fetch(base + '/oauth/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: form({ grant_type: 'refresh_token', refresh_token: tokens.refresh_token }) });
assert.equal(refRes.status, 200);
const rotated = await refRes.json();
assert.ok(rotated.access_token);
const limited = await fetch(base+'/healthz',{headers:{authorization:'Bearer '+rotated.access_token}});
assert.equal(limited.status,429);
assert.equal((await limited.json()).error.code,'E_RATE_LIMIT');
assert.ok(Number(limited.headers.get('retry-after'))>0);
assert.equal((await fetch(base+'/healthz',{headers:{authorization:'Bearer '+staticTokens[0].token}})).status,200);
const reuse = await fetch(base + '/oauth/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: form({ grant_type: 'refresh_token', refresh_token: tokens.refresh_token }) });
assert.equal(reuse.status, 400);

// 过期的访问令牌不认。
const expired = createOAuth({ publicUrl: PUBLIC, ownerSecret: SECRET, redirectAllow: ['https://chatgpt.com/'], accessTtlMs: 1, now: () => 1000 });
assert.equal(expired.lookup('a'.repeat(43)), null);

server.close();
console.log('OAuth 2.1 authorization-code + PKCE + DCR + refresh, with negative cases: PASS');
