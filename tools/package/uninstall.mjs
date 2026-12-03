#!/usr/bin/env node
// 安全卸载器：只删除本安装器写入的文件（以包内 SHA256SUMS 为所有权清单）。
// 默认拒绝卸载含增改文件的目录。显式 --preserve-extras 只移除校验一致的安装文件。
// 用法：node uninstall.mjs [--prefix DIR] [--dry-run]
import { createHash } from 'node:crypto';
import { readFileSync, existsSync, rmSync, rmdirSync, readdirSync, lstatSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const TARGET_RAW = path.dirname(fileURLToPath(import.meta.url));
// macOS 的 /tmp 是 /private/tmp 的符号链接：统一成真实路径，避免前缀比较误判。
const real = (p) => { try { return realpathSync(p); } catch { return path.resolve(p); } };
const TARGET = real(TARGET_RAW);
const argv = process.argv.slice(2);
const opt = (n) => { const i = argv.indexOf('--' + n); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : null; };
const dryRun = argv.includes('--dry-run');
const preserveExtras = argv.includes('--preserve-extras');
const MARKER = '# corplay-launcher v1';

const version = path.basename(TARGET).replace(/^corplay-/, '');
const prefix = real(opt('prefix') || path.dirname(TARGET));
const out = (o, code = 0) => { console.log(JSON.stringify(o, null, 2)); process.exit(code); };

if (!/^corplay-\d+\.\d+\.\d+/.test(path.basename(TARGET)) || path.dirname(TARGET) !== prefix) {
  out({ uninstalled: false, error: '目标目录不在预期前缀内，拒绝删除', target: TARGET, prefix }, 1);
}

// 所有权清单来自包内 SHA256SUMS（安装时逐文件校验过）
const owned = new Map();
const sums = path.join(TARGET,'SHA256SUMS');
try {
  if (!lstatSync(sums).isFile()) throw new Error('invalid integrity manifest');
  for (const line of readFileSync(sums,'utf8').trim().split(/\r?\n/)) {
    const match = /^([a-f0-9]{64}) {2}(.+)$/.exec(line);
    const rel = match?.[2];
    if (!rel || owned.has(rel) || /[\\:]/.test(rel) || rel.split('/').some(part=>!part || part==='.' || part==='..')) {
      throw new Error('invalid integrity manifest path');
    }
    owned.set(rel,match[1]);
  }
} catch {
  out({uninstalled:false,error:'缺少或无法解析 SHA256SUMS，无法确认文件归属',target:TARGET},1);
}

function unchanged(file, digest) {
  return lstatSync(file).isFile() && realpathSync(file)===file &&
    createHash('sha256').update(readFileSync(file)).digest('hex')===digest;
}

const extraFiles = [];
const dirs = [];
const removable = [];
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const file = path.join(dir,name);
    const rel = path.relative(TARGET,file).split(path.sep).join('/');
    const stat = lstatSync(file);
    if (stat.isDirectory()) {
      dirs.push(file);
      walk(file);
    } else if (file!==sums) {
      const digest = owned.get(rel);
      if (digest && unchanged(file,digest)) removable.push([file,digest]);
      else extraFiles.push(rel);
    }
  }
})(TARGET);
if (extraFiles.length && !preserveExtras) {
  out({
    uninstalled:false,
    conflict:'安装目录中含新增或改动文件，已保护这些文件',
    target:TARGET,extra_files:extraFiles,
    hint:'先用 --dry-run --preserve-extras 检查；使用 --preserve-extras 仅移除仍与原包校验一致的文件',
  },2);
}
const launcher = path.join(prefix, 'bin', process.platform === 'win32' ? 'corplay.cmd' : 'corplay');
let launcherRemoved = false, launcherPreserved = null;
if (existsSync(launcher)) {
  const body = readFileSync(launcher, 'utf8');
  if (body.includes(MARKER) && (body.includes(TARGET) || body.includes(TARGET_RAW))) {
    if (!dryRun) rmSync(launcher, { force: true });
    launcherRemoved = true;
  } else {
    launcherPreserved = '启动器不属于本次安装（无标记或不指向该目录），已保留';
  }
}

// Windows cannot remove a process current directory; leave the owned target first.
if (!dryRun) process.chdir(prefix);
let removedFiles = 0;
if (!dryRun) {
  for (const [file,digest] of removable) {
    if (!existsSync(file) || !unchanged(file,digest)) continue;
    rmSync(file);
    removedFiles++;
  }
  rmSync(sums);
  for (const dir of [...dirs.sort((a,b)=>b.length-a.length),TARGET]) {
    try { rmdirSync(dir); } catch (error) {
      if (!['ENOTEMPTY','EEXIST','ENOENT'].includes(error.code)) throw error;
    }
  }
}

const recordPath = path.join(prefix, 'installed.json');
let recordRemoved = false;
if (existsSync(recordPath)) {
  try {
    const rec = JSON.parse(readFileSync(recordPath, 'utf8'));
    if (real(rec.target || '') === TARGET && !dryRun) { rmSync(recordPath, { force: true }); recordRemoved = true; }
  } catch { /* 记录损坏时保留，交人工处理 */ }
}

for (const d of [path.join(prefix, 'bin'), prefix]) {
  try { if (readdirSync(d).length === 0 && !dryRun) rmdirSync(d); } catch { /* 非空或不存在 */ }
}

out({
  uninstalled: true, version, prefix, target: TARGET, dry_run: dryRun,
  removed_files: removedFiles, retained_files:extraFiles.length, launcher_removed: launcherRemoved,
  launcher_preserved: launcherPreserved, installed_record_removed: recordRemoved,
});
