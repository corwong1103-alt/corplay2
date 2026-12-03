#!/usr/bin/env node
// 部署前置检查：在启动网关/容器之前，用同一套规则核对配置，避免「起得来但接不上」。
// 只读环境变量与指定文件，不打印任何令牌或口令。
// 用法：WZH_TOKENS_FILE=... WZH_OAUTH_PUBLIC_URL=... node gateway/deployment/preflight.mjs
import { readFileSync, statSync } from 'node:fs';
import { fingerprint } from '../version.mjs';
import { toolDefinitions } from '../service.mjs';

const rows = [];
const record = (name, ok, detail = '') => {
  rows.push({ name, ok });
  console.log(`${ok ? '✓' : '✗'} ${name}${detail ? '  ' + detail : ''}`);
};
const names = new Set(toolDefinitions().map((t) => t.name));
const env = process.env;

// 1) 令牌文件
const tokenFile = env.WZH_TOKENS_FILE;
if (!tokenFile) {
  record('令牌文件路径', false, '未设置 WZH_TOKENS_FILE');
} else {
  try {
    const st = statSync(tokenFile);
    record('令牌文件存在', true);
    record('令牌文件权限 0600', (st.mode & 0o777) === 0o600, '实际 ' + (st.mode & 0o777).toString(8));
    const tokens = JSON.parse(readFileSync(tokenFile, 'utf8'));
    const okShape = Array.isArray(tokens) && tokens.length > 0 && tokens.length <= 64;
    record('令牌文件是数组且数量 1..64', okShape);
    const bad = okShape ? tokens.filter((t) => !t || typeof t.token !== 'string' || t.token.length < 32 || t.token.length > 512 || !Array.isArray(t.scopes) || t.scopes.some((s) => !names.has(s))) : [];
    record('每个令牌 ≥32 字符且 scope 合法', okShape && bad.length === 0, bad.length ? bad.length + ' 条不合规' : '');
  } catch (e) {
    record('令牌文件可读且是合法 JSON', false, String(e.code || e.message));
  }
}

// 2) OAuth 配置
const publicUrl = env.WZH_OAUTH_PUBLIC_URL || '';
const ownerFile = env.WZH_OAUTH_OWNER_SECRET_FILE || '';
let ownerLen = 0;
try {
  ownerLen = ownerFile ? readFileSync(ownerFile, 'utf8').trim().length : (env.WZH_OAUTH_OWNER_SECRET || '').length;
} catch {
  ownerLen = -1;
}
if (publicUrl || ownerLen) {
  let urlOk = false;
  try {
    const u = new URL(publicUrl);
    urlOk = u.protocol === 'https:' && u.pathname === '/' && !u.search && !u.hash;
  } catch {
    urlOk = false;
  }
  record('OAuth public URL 是 https 源', urlOk, urlOk ? publicUrl : '需形如 https://host');
  record('主人口令长度 16..512', ownerLen >= 16 && ownerLen <= 512, ownerLen < 0 ? '口令文件不可读' : '长度 ' + ownerLen);
} else {
  record('OAuth 配置', true, '未启用（仅静态 Bearer 模式）');
}

// 3) 版本指纹
const actual = fingerprint();
if (env.WZH_EXPECTED_FINGERPRINT) {
  record('期望指纹与当前代码一致', env.WZH_EXPECTED_FINGERPRINT === actual, env.WZH_EXPECTED_FINGERPRINT === actual ? actual.slice(0, 12) : '不一致，网关会拒绝启动');
} else {
  record('期望指纹', true, '未设置（跳过比对）当前 ' + actual.slice(0, 12));
}

// 4) Origin 白名单
const origins = (env.WZH_ORIGINS || '').split(',').filter(Boolean);
const badOrigin = origins.filter((o) => {
  try {
    const u = new URL(o);
    return u.origin !== o || (u.protocol !== 'https:' && !(u.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname)));
  } catch {
    return true;
  }
});
record('Origin 白名单格式', badOrigin.length === 0, origins.length ? origins.length + ' 条' : '未设置（拒绝带 Origin 的浏览器请求）');

const failed = rows.filter((r) => !r.ok);
console.log(`\n结论：${failed.length ? 'FAIL（' + failed.length + ' 项）' : 'PASS（' + rows.length + ' 项）'}`);
process.exit(failed.length ? 1 : 0);
