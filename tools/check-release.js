#!/usr/bin/env node
// tools/check-release.js —— 第 7 组：版本一致性
//
// 核对三件事：
//   1. 项目版本声明（src/index.js 的 ENGINE.version）必须有对应的 docs/CHANGELOG.md 条目
//      —— 拦「发了版但没记录」
//   2. 已存在的发布 tag 必须形如 vX.Y.Z；且不得高于版本声明（防止 tag 跑在版本号前面）
//   3. 若 HEAD 正好是某个 v 标签，标签版本必须等于版本声明
//
// 用法：
//   node tools/check-release.js                      # 门禁第 7 组
//   node tools/check-release.js --print-version      # 只打印版本声明（release.sh 用）
//   node tools/check-release.js --expect-version 1.0.1
//       发布前用：期望版本必须等于版本声明、CHANGELOG 里有条目、且 v1.0.1 标签尚未存在
//   node tools/check-release.js --root .
//
// 退出码：0 = 通过；1 = 不一致；2 = 跳过（缺版本声明或 CHANGELOG，会打印原因）
//
// 为什么不像 HANDOFF 字面那样「最新版本号 == 版本声明」：
//   docs/CHANGELOG.md 顶部是「未发布」的日期段，与版本号段并存，且历史里存在重复的
//   1.0.1 段（两个 agent 合并留下的）。按字面取「最新版本段」会把未发布记录误判成版本漂移。
//   本组的可判定规则是：**版本声明必须有条目；tag 不得高于版本声明；HEAD 标签必须等于版本声明**。
//   若 CHANGELOG 里另有比声明更高的版本段，会打印 ⚠ 警告（不静默），但不当成失败。

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_ROOT = path.resolve(HERE, '..');
const SEMVER_RE = /^\d+\.\d+\.\d+$/;

function parseArgs(argv) {
  const opt = { root: DEFAULT_ROOT, expect: null, printVersion: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--root') opt.root = path.resolve(argv[++i] || '.');
    else if (a === '--expect-version') opt.expect = argv[++i];
    else if (a === '--print-version') opt.printVersion = true;
    else if (a === '-h' || a === '--help') {
      console.log('用法：node tools/check-release.js [--root .] [--expect-version X.Y.Z] [--print-version]');
      process.exit(0);
    } else {
      console.error(`check-release: 未知参数 ${a}`);
      process.exit(1);
    }
  }
  return opt;
}

function readEngineVersion(root) {
  const file = path.join(root, 'src', 'index.js');
  if (!fs.existsSync(file)) return null;
  const src = fs.readFileSync(file, 'utf8');
  const at = src.indexOf('export const ENGINE');
  if (at < 0) return null;
  const end = src.indexOf('});', at);
  const chunk = end > at ? src.slice(at, end + 3) : src.slice(at);
  const m = /version:\s*['"]([^'"]+)['"]/.exec(chunk);
  return m ? m[1] : null;
}

function readChangelogVersions(root) {
  const file = path.join(root, 'docs', 'CHANGELOG.md');
  if (!fs.existsSync(file)) return null;
  const text = fs.readFileSync(file, 'utf8');
  const re = /^##\s+(?:\[)?v?(\d+\.\d+\.\d+)(?:\]|\s|—|–|-|（|\()/gm;
  const versions = [];
  let m;
  while ((m = re.exec(text)) !== null) versions.push(m[1]);
  return versions;
}

function cmp(a, b) {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) return pa[i] - pb[i];
  }
  return 0;
}

function git(root, args) {
  return execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

function isGitRepo(root) {
  try {
    git(root, ['rev-parse', '--git-dir']);
    return true;
  } catch {
    return false;
  }
}

function main() {
  const opt = parseArgs(process.argv.slice(2));

  const version = readEngineVersion(opt.root);
  if (!version) {
    console.log('  ⚠ 跳过：src/index.js 里找不到 ENGINE.version（项目版本声明缺失）');
    console.log('    这不是 PASS：版本一致性检查未生效。');
    process.exit(2);
  }
  if (opt.printVersion) {
    console.log(version);
    process.exit(0);
  }
  if (!SEMVER_RE.test(version)) {
    console.log(`  ✗ 版本声明不是 X.Y.Z 形式：${version}`);
    process.exit(1);
  }

  const changelog = readChangelogVersions(opt.root);
  if (changelog === null) {
    console.log('  ⚠ 跳过：docs/CHANGELOG.md 不存在，版本一致性检查未生效');
    process.exit(2);
  }

  const errors = [];
  const notes = [];
  notes.push(`版本声明（src/index.js ENGINE.version）：${version}`);

  if (!changelog.includes(version)) {
    errors.push(`docs/CHANGELOG.md 里没有 ${version} 条目（发了版但没记录？）`);
  } else {
    notes.push(`CHANGELOG：有 ${version} 条目`);
  }

  const newer = [...new Set(changelog)].filter((v) => cmp(v, version) > 0).sort(cmp);
  if (newer.length) {
    notes.push(`⚠ CHANGELOG 里存在比版本声明更新的条目：v${newer[newer.length - 1]}（可能是未发布记录；发布前请对齐）`);
  }

  // —— 发布 tag ——
  let tags = [];
  if (!isGitRepo(opt.root)) {
    notes.push('发布 tag：非 git 仓库，跳过 tag 核对');
  } else {
    tags = git(opt.root, ['tag', '-l']).split('\n').map((s) => s.trim()).filter(Boolean);
    const tagVersions = [];
    for (const tag of tags) {
      if (!tag.startsWith('v')) continue;
      if (!SEMVER_RE.test(tag.slice(1))) {
        errors.push(`发布 tag 命名不合规：${tag}（应为 vX.Y.Z）`);
      } else {
        tagVersions.push(tag.slice(1));
      }
    }
    if (tagVersions.length === 0) {
      notes.push('发布 tag：尚无（首次发布由 tools/release.sh 创建）');
    } else {
      const latest = tagVersions.sort(cmp)[tagVersions.length - 1];
      notes.push(`发布 tag：最新为 v${latest}`);
      if (cmp(latest, version) > 0) {
        errors.push(`已发布 tag v${latest} 高于版本声明 ${version}（先回填版本声明）`);
      }
      try {
        const headTags = git(opt.root, ['tag', '--points-at', 'HEAD']).split('\n').map((s) => s.trim()).filter(Boolean);
        for (const t of headTags) {
          if (t.startsWith('v') && SEMVER_RE.test(t.slice(1)) && t.slice(1) !== version) {
            errors.push(`HEAD 上的发布 tag ${t} 与版本声明 ${version} 不一致`);
          }
        }
      } catch {
        /* 无 HEAD（空仓库）时忽略 */
      }
    }

  }

  if (opt.expect != null) {
    if (!SEMVER_RE.test(opt.expect)) {
      errors.push(`--expect-version 不是 X.Y.Z 形式：${opt.expect}`);
    } else {
      if (opt.expect !== version) {
        errors.push(`期望发布 ${opt.expect}，但版本声明是 ${version}（先改 src/index.js 的 ENGINE.version）`);
      }
      if (tags.includes(`v${opt.expect}`)) {
        errors.push(`tag v${opt.expect} 已存在（同一版本不能重复发布）`);
      }
    }
  }

  for (const n of notes) console.log(`  ${n}`);
  if (errors.length) {
    console.log('  ✗ 版本一致性未过：');
    for (const e of errors) console.log(`      - ${e}`);
    process.exit(1);
  }
  console.log('  ✓ 版本声明 / CHANGELOG / 发布 tag 一致');
  process.exit(0);
}

main();
