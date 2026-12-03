// 本地数据读取（运行期唯一 IO），带缓存；只读 data/ 下 JSON
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const cache = new Map();

export function dataPath(rel) { return path.join(ROOT, 'data', rel); }
export function readJson(rel) {
  if (cache.has(rel)) return cache.get(rel);
  const p = dataPath(rel);
  if (!fs.existsSync(p)) throw new Error('E_DATA_MISSING: ' + rel);
  const v = JSON.parse(fs.readFileSync(p, 'utf8'));
  cache.set(rel, v);
  return v;
}
export function rootDir() { return ROOT; }
