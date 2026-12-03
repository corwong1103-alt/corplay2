#!/usr/bin/env node
// 生成网关用的静态 Bearer 令牌文件（供能设 header 的 Agent / REST 客户端）。
// 令牌只写到你指定的文件，不打印到 stdout；文件权限设为 0600。
// 用法：
//   node gateway/deployment/issue-token.mjs --out /secure/wzh-tokens.json \
//     [--scopes paipan,analyze,report,evidence] [--count 1] [--label agent-a]
import { randomBytes } from 'node:crypto';
import { writeFileSync, chmodSync, existsSync } from 'node:fs';

const argv = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = argv.indexOf('--' + name);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback;
};
const out = opt('out', null);
if (!out) {
  console.error('用法: node gateway/deployment/issue-token.mjs --out <tokens.json> [--scopes paipan,analyze,report,evidence] [--count 1]');
  process.exit(2);
}
if (existsSync(out)) {
  console.error('拒绝覆盖已存在的令牌文件：' + out);
  process.exit(2);
}
const map = { paipan: 'wenzhen_paipan', analyze: 'wenzhen_analyze', report: 'wenzhen_report', evidence: 'wenzhen_evidence' };
const scopes = String(opt('scopes', 'paipan,analyze,report,evidence')).split(',').map((s) => s.trim()).filter(Boolean).map((s) => {
  if (!map[s]) {
    console.error('未知 scope：' + s);
    process.exit(2);
  }
  return map[s];
});
const count = Number(opt('count', '1'));
if (!Number.isInteger(count) || count < 1 || count > 16) {
  console.error('--count 必须是 1..16');
  process.exit(2);
}
const tokens = [];
for (let i = 0; i < count; i++) tokens.push({ token: randomBytes(48).toString('base64url'), scopes });
writeFileSync(out, JSON.stringify(tokens, null, 2) + '\n', { mode: 0o600 });
chmodSync(out, 0o600);
console.log(`已写入 ${count} 个令牌到 ${out}（权限 0600）。令牌不打印，请从文件读取。`);
