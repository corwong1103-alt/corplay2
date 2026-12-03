import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { runtimeFiles } from './runtime-inputs.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
let cached;
export function fingerprint() {
  if(cached) return cached;
  const hash=createHash('sha256');
  // 只覆盖 runtimeFiles()：仓库工作区与安装包含同一批计算输入，指纹一致。
  for(const rel of runtimeFiles(root)) { hash.update(rel+'\0');hash.update(readFileSync(path.join(root,rel)));hash.update('\0'); }
  cached=hash.digest('hex'); return cached;
}
