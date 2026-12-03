// 计算指纹只覆盖「参与计算的文件」。这样仓库工作区与安装包得到同一个指纹，
// 不会因为仓库里多出测试/网关/研究文件而让跨客户端对比失效。
import { readdirSync, statSync } from 'node:fs';
import path from 'node:path';

const GATEWAY_FILES = [
  'service.mjs', 'paipan.mjs', 'complete.mjs', 'rule-evaluator.mjs',
  'errors.mjs', 'version.mjs', 'runtime-inputs.mjs',
];
const DATA_ROOTS = ['data/jieqi', 'data/rules', 'data/wenzhen'];
const DATA_FILES = ['data/eqtime.json', 'data/classics/qiongtong.json'];

function walk(root, rel, out) {
  const dir = path.join(root, rel);
  for (const name of readdirSync(dir).sort()) {
    const child = path.posix.join(rel, name);
    if (statSync(path.join(root, child)).isDirectory()) walk(root, child, out);
    else if (!child.endsWith('.test.mjs')) out.push(child);
  }
}

/** 返回参与计算指纹的相对路径（已排序）。 */
export function runtimeFiles(root) {
  const out = [];
  for (const rel of ['src', 'vendor', 'contracts']) walk(root, rel, out);
  // vendor/package.json 只是给安装包标 module 类型的元数据，不属于计算输入。
  const i = out.indexOf('vendor/package.json');
  if (i >= 0) out.splice(i, 1);
  for (const rel of DATA_ROOTS) walk(root, rel, out);
  for (const f of DATA_FILES) out.push(f);
  for (const f of GATEWAY_FILES) out.push('gateway/' + f);
  // 规则/冲突/语料锁是运行时读取的数据，必须计入指纹。
  for (const f of ['knowledge-lock.json', 'conflict-lock.json', 'corpus-lock.json']) out.push('gateway/' + f);
  return [...new Set(out)].sort();
}
