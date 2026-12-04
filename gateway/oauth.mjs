// 最小 OAuth 2.1 授权服务器（授权码 + PKCE S256 + 动态注册 + 刷新令牌）。
// 目的：ChatGPT 的「添加自定义 MCP 服务器」只支持 OAuth / 无认证 / 混合，没有 Bearer 输入框；
// 为了不开放匿名访问，用一个同源 OAuth 服务把访问权收在「知道主人口令的人」手里。
//
// 明确边界：
//   · 单用户、内存态：重启后客户端注册、授权码、令牌全部失效，需重新授权；
//   · 只支持 public client（token_endpoint_auth_method=none）+ PKCE S256，不签发 client_secret；
//   · 授权页用一次性主人口令批准，口令只从环境变量读取，不落盘、不写日志；
//   · 所有随机器来自 node:crypto，不用 Math.random。
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

const b64url = (buf) => buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const rand = (n = 32) => b64url(randomBytes(n));
const sha256 = (s) => createHash('sha256').update(s).digest();

const MAX_CLIENTS = 64;
const MAX_CODES = 256;
const MAX_TOKENS = 1024;

export const OAUTH_SCOPES = ['wenzhen_paipan', 'wenzhen_analyze', 'wenzhen_report', 'wenzhen_evidence'];

function safeEqual(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
}

function httpsUrl(value) {
  try {
    const u = new URL(value);
    if (u.protocol !== 'https:') return null;
    if (u.username || u.password) return null;
    return u;
  } catch {
    return null;
  }
}

/**
 * @param {object} opts
 * @param {string} opts.ownerSecret 主人口令（≥16 字符），用于批准授权
 * @param {string} opts.publicUrl   对外 https 源，例如 https://wzh.example.com
 * @param {string[]} [opts.redirectAllow] 允许的 redirect_uri 前缀（必须 https）
 */
export function createOAuth({ ownerSecret, publicUrl, redirectAllow = [], accessTtlMs = 3600_000, refreshTtlMs = 30 * 24 * 3600_000, now = Date.now } = {}) {
  const origin = httpsUrl(publicUrl);
  if (!origin) throw Error('E_CONFIG');
  if (origin.pathname !== '/' || origin.search || origin.hash) throw Error('E_CONFIG');
  if (typeof ownerSecret !== 'string' || ownerSecret.length < 16 || ownerSecret.length > 512) throw Error('E_CONFIG');
  if (!Array.isArray(redirectAllow) || redirectAllow.length > 16) throw Error('E_CONFIG');
  for (const p of redirectAllow) {
    const u = httpsUrl(p);
    if (!u || u.search || u.hash) throw Error('E_CONFIG');
  }
  const issuer = origin.origin;
  const allowPrefixes = redirectAllow.map((p) => p.replace(/\/+$/, '') + '/');

  const clients = new Map();
  const codes = new Map();
  const access = new Map();
  const refresh = new Map();
  const failures = new Map();

  const redirectAllowed = (uri) => {
    const u = httpsUrl(uri);
    if (!u) return false;
    return allowPrefixes.some((p) => (uri + '/').startsWith(p));
  };

  function prune() {
    const t = now();
    for (const [k, v] of codes) if (v.exp <= t) codes.delete(k);
    for (const [k, v] of access) if (v.exp <= t) access.delete(k);
    for (const [k, v] of refresh) if (v.exp <= t) refresh.delete(k);
    if (clients.size > MAX_CLIENTS) for (const k of clients.keys()) { clients.delete(k); break; }
    if (codes.size > MAX_CODES) for (const k of codes.keys()) { codes.delete(k); break; }
    if (access.size > MAX_TOKENS) for (const k of access.keys()) { access.delete(k); break; }
    if (refresh.size > MAX_TOKENS) for (const k of refresh.keys()) { refresh.delete(k); break; }
  }

  const metadata = () => ({
    issuer,
    authorization_endpoint: issuer + '/oauth/authorize',
    token_endpoint: issuer + '/oauth/token',
    registration_endpoint: issuer + '/oauth/register',
    response_types_supported: ['code'],
    grant_types_supported: ['authorization_code', 'refresh_token'],
    code_challenge_methods_supported: ['S256'],
    token_endpoint_auth_methods_supported: ['none'],
    scopes_supported: [...OAUTH_SCOPES],
  });

  const protectedResource = () => ({
    resource: issuer,
    authorization_servers: [issuer],
    scopes_supported: [...OAUTH_SCOPES],
    bearer_methods_supported: ['header'],
    resource_name: 'Wenzhen',
  });

  function registerClient(body) {
    prune();
    if (!body || typeof body !== 'object' || Array.isArray(body)) return { ok: false, error: 'invalid_client_metadata' };
    const uris = body.redirect_uris;
    if (!Array.isArray(uris) || !uris.length || uris.length > 8) return { ok: false, error: 'invalid_redirect_uri' };
    if (uris.some((u) => typeof u !== 'string' || !redirectAllowed(u))) return { ok: false, error: 'invalid_redirect_uri' };
    const client = {
      client_id: rand(18),
      client_name: typeof body.client_name === 'string' ? body.client_name.slice(0, 120) : 'unnamed',
      redirect_uris: [...new Set(uris)],
      created: now(),
    };
    clients.set(client.client_id, client);
    return {
      ok: true,
      value: {
        client_id: client.client_id,
        client_name: client.client_name,
        redirect_uris: client.redirect_uris,
        grant_types: ['authorization_code', 'refresh_token'],
        response_types: ['code'],
        token_endpoint_auth_method: 'none',
      },
    };
  }

  // 授权前校验：客户端、回调地址、PKCE；任何一项不合规都不进入口令页。
  function authorizeRequest(params) {
    prune();
    const client = clients.get(params.get('client_id'));
    if (!client) return { ok: false, status: 400, error: 'invalid_client' };
    const redirectUri = params.get('redirect_uri');
    if (!client.redirect_uris.includes(redirectUri)) return { ok: false, status: 400, error: 'invalid_redirect_uri' };
    if (params.get('response_type') !== 'code') return { ok: false, status: 400, error: 'unsupported_response_type' };
    const challenge = params.get('code_challenge');
    if (typeof challenge !== 'string' || !/^[A-Za-z0-9_-]{43,128}$/.test(challenge)) return { ok: false, status: 400, error: 'invalid_request' };
    if (params.get('code_challenge_method') !== 'S256') return { ok: false, status: 400, error: 'invalid_request' };
    return {
      ok: true,
      value: { client, redirectUri, challenge, state: params.get('state') || '', scope: params.get('scope') || '' },
    };
  }

  function approve({ client, redirectUri, challenge, state, scope, secret }) {
    const key = 'owner';
    const f = failures.get(key) || { count: 0, reset: 0 };
    const t = now();
    if (t >= f.reset) { f.count = 0; f.reset = t + 60_000; }
    if (++f.count > 10) { failures.set(key, f); return { ok: false, status: 429, error: 'slow_down' }; }
    if (!safeEqual(secret || '', ownerSecret)) { failures.set(key, f); return { ok: false, status: 401, error: 'access_denied' }; }
    failures.delete(key);
    const code = rand(32);
    codes.set(code, { clientId: client.client_id, redirectUri, challenge, scope, exp: t + 300_000, used: false });
    const url = new URL(redirectUri);
    url.searchParams.set('code', code);
    if (state) url.searchParams.set('state', state);
    return { ok: true, redirect: url.href };
  }

  function token(body) {
    prune();
    const grant = body.get('grant_type');
    if (grant === 'authorization_code') {
      const code = body.get('code');
      const stored = codes.get(code);
      if (!stored || stored.used || stored.exp <= now()) return { ok: false, error: 'invalid_grant' };
      if (body.get('client_id') !== stored.clientId) return { ok: false, error: 'invalid_grant' };
      if (body.get('redirect_uri') !== stored.redirectUri) return { ok: false, error: 'invalid_grant' };
      const verifier = body.get('code_verifier');
      if (typeof verifier !== 'string' || verifier.length < 43 || verifier.length > 128) return { ok: false, error: 'invalid_grant' };
      if (b64url(sha256(verifier)) !== stored.challenge) return { ok: false, error: 'invalid_grant' };
      stored.used = true;
      codes.delete(code);
      return { ok: true, value: issue(stored.scope,stored.clientId) };
    }
    if (grant === 'refresh_token') {
      const supplied = body.get('refresh_token');
      const stored = refresh.get(supplied);
      if (!stored || stored.exp <= now()) return { ok: false, error: 'invalid_grant' };
      refresh.delete(supplied);
      return { ok: true, value: issue(stored.scope,stored.clientId) };
    }
    return { ok: false, error: 'unsupported_grant_type' };
  }

  function issue(scope,clientId) {
    const t = now();
    const at = rand(32);
    const rt = rand(32);
    access.set(at, { exp: t + accessTtlMs, scope, clientId, scopes: OAUTH_SCOPES });
    refresh.set(rt, { exp: t + refreshTtlMs, scope, clientId });
    return {
      access_token: at,
      token_type: 'Bearer',
      expires_in: Math.floor(accessTtlMs / 1000),
      refresh_token: rt,
      scope: OAUTH_SCOPES.join(' '),
    };
  }

  // 访问令牌只认内存里未过期的；过期即 401，让客户端走刷新。
  function lookup(token) {
    if (typeof token !== 'string' || token.length < 20) return null;
    const t = access.get(token);
    if (!t || t.exp <= now()) return null;
    return { scopes: t.scopes, kind: 'oauth', id: t.clientId };
  }

  return {
    origin: issuer,
    metadata,
    protectedResource,
    registerClient,
    authorizeRequest,
    approve,
    token,
    lookup,
    toolScopes: OAUTH_SCOPES,
    size: () => ({ clients: clients.size, codes: codes.size, access: access.size, refresh: refresh.size }),
  };
}
