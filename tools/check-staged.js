#!/usr/bin/env node
// tools/check-staged.js —— 暂存区卫生检查（pre-commit 钩子调用）
//
// 拦四类「提交进去就晚了」的东西：
//   a) 隐私 / 密钥：命例目录、reports/、.env、私钥、常见 token 形态
//   b) 冲突标记：<<<<<<< / ======= / >>>>>>> 被提交
//   c) 调试残留：debugger、测试的 .only(
//   d) 大文件：单个 > 4MB 或本次暂存合计 > 8MB（防止 PDF/图片/压缩包误入）
//
// 用法：
//   node tools/check-staged.js [--repo .]
//
// 退出码：0 = 通过；1 = 有问题；2 = 跳过（不是 git 仓库）
//
// 只读暂存区，不改文件、不联网。全量门禁在 pre-push / CI（tools/ci.sh）。

import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_ROOT = path.resolve(HERE, '..');
const MAX_FILE_BYTES = 4 * 1024 * 1024;
const MAX_TOTAL_BYTES = 8 * 1024 * 1024;
const CODE_EXT = /\.(m?js|cjs|ts|sh|py|json|md|yml|yaml|html|css)$/;

function parseArgs(argv) {
  const opt = { repo: DEFAULT_ROOT };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--repo') opt.repo = path.resolve(argv[++i] || '.');
    else if (a === '-h' || a === '--help') {
      console.log('用法：node tools/check-staged.js [--repo .]');
      process.exit(0);
    } else {
      console.error(`check-staged: 未知参数 ${a}`);
      process.exit(2);
    }
  }
  return opt;
}

function git(opt, args, opts = {}) {
  return execFileSync('git', ['-C', opt.repo, ...args], {
    encoding: opts.buffer ? undefined : 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    maxBuffer: 64 * 1024 * 1024,
    ...opts,
  });
}

function isGitRepo(opt) {
  try {
    git(opt, ['rev-parse', '--git-dir']);
    return true;
  } catch {
    return false;
  }
}

const FORBIDDEN = [
  { re: /^out\/(briefs|reading)\//, why: '命例数据（含出生信息）不入库，见 docs/CONSTITUTION.md §4' },
  { re: /^reports\//, why: '真实命例报告不入库' },
  { re: /(^|\/)\.env($|\.)/, why: '环境变量文件可能含密钥' },
  { re: /(^|\/)id_(rsa|ed25519|ecdsa)$/, why: '私钥' },
  { re: /\.(pem|key|p12|pfx)$/i, why: '私钥 / 证书' },
  { re: /(^|\/)\.DS_Store$/, why: 'macOS 目录元数据' },
];

const SECRETS = [
  { re: /-----BEGIN (RSA |OPENSSH |EC |DSA )?PRIVATE KEY-----/, why: '私钥块' },
  { re: /\bAKIA[0-9A-Z]{16}\b/, why: 'AWS Access Key' },
  { re: /\bghp_[A-Za-z0-9]{36}\b/, why: 'GitHub token' },
  { re: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/, why: 'Slack token' },
  { re: /\bsk-[A-Za-z0-9]{24,}\b/, why: 'API key 形态' },
];

function main() {
  const opt = parseArgs(process.argv.slice(2));
  if (!isGitRepo(opt)) {
    console.log('  ⚠ 跳过：当前目录不是 git 仓库');
    process.exit(2);
  }

  const staged = git(opt, ['diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z'])
    .split('\0').filter(Boolean);

  if (staged.length === 0) {
    console.log('  ✓ 暂存区为空，没有可提交的改动');
    process.exit(0);
  }

  const issues = [];

  // 索引元数据：path -> { hash }
  const index = new Map();
  for (const rec of git(opt, ['ls-files', '-s', '-z']).split('\0')) {
    if (!rec) continue;
    const tab = rec.indexOf('\t');
    const meta = rec.slice(0, tab).split(' ');
    index.set(rec.slice(tab + 1), { hash: meta[1] });
  }

  let totalBytes = 0;
  for (const file of staged) {
    for (const rule of FORBIDDEN) {
      if (rule.re.test(file)) issues.push(`${file}：禁止提交 —— ${rule.why}`);
    }
    const entry = index.get(file);
    if (entry && /^[0-9a-f]{40,64}$/.test(entry.hash)) {
      let size = 0;
      try {
        size = Number(git(opt, ['cat-file', '-s', entry.hash]).trim());
      } catch {
        size = 0;
      }
      totalBytes += size;
      if (size > MAX_FILE_BYTES) {
        issues.push(`${file}：${(size / 1024 / 1024).toFixed(1)}MB，超过单文件 4MB 上限（大文件不该进 git）`);
      }
    }
  }
  if (totalBytes > MAX_TOTAL_BYTES) {
    issues.push(`本次暂存合计 ${(totalBytes / 1024 / 1024).toFixed(1)}MB，超过 8MB 上限`);
  }

  // 内容扫描（只看新增行；二进制 diff 会输出 "Binary files differ"，跳过）
  const diff = git(opt, ['diff', '--cached', '--no-color', '-U0', '--diff-filter=ACMR', '--', '.']);
  let currentFile = '(unknown)';
  for (const line of diff.split(/\r?\n/)) {
    if (line.startsWith('+++ b/')) {
      currentFile = line.slice(6);
      continue;
    }
    if (!line.startsWith('+') || line.startsWith('+++')) continue;
    const added = line.slice(1);
    if (/^(<<<<<<<|=======|>>>>>>>)(\s|$)/.test(added)) {
      issues.push(`${currentFile}：新增行含冲突标记：${added.slice(0, 60)}`);
    }
    for (const rule of SECRETS) {
      if (rule.re.test(added)) issues.push(`${currentFile}：新增行疑似 ${rule.why}`);
    }
    if (CODE_EXT.test(currentFile) && /^\s*debugger;?\s*$/.test(added)) {
      issues.push(`${currentFile}：调试残留 debugger`);
    }
    if (/\.(test|spec)\.(m?js|cjs|ts)$/.test(currentFile) && /\.only\s*\(/.test(added)) {
      issues.push(`${currentFile}：测试聚焦 .only( 会让其余用例静默不跑`);
    }
  }

  if (issues.length) {
    console.log('  ✗ 暂存区检查未过：');
    for (const issue of [...new Set(issues)]) console.log(`      - ${issue}`);
    console.log('\n  这是 pre-commit 钩子拦下的，不是 git 自身报错。');
    console.log('  确认是误报再提交：git commit --no-verify（并在提交信息里写 DoD waivers 说明原因）');
    process.exit(1);
  }

  console.log(`  ✓ 暂存区 ${staged.length} 个文件：无隐私路径 / 无密钥 / 无冲突标记 / 无大文件`);
  process.exit(0);
}

main();
