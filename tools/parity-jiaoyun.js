// tools/parity-jiaoyun.js —— 交运文本批量对拍（问真 144 盘）
// 用法：node tools/parity-jiaoyun.js
// 说明：走 CLI 全链路（含真太阳时口径），比 unit 级更贴近站点。
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(readFileSync(path.join(ROOT, 'data/wenzhen/交运-144盘.json'), 'utf8'));
let hit = 0; const miss = [];
for (const c of data.cases) {
  const b = c.birth;
  const d = `${b.y}-${String(b.m).padStart(2,'0')}-${String(b.d).padStart(2,'0')} ${String(b.h).padStart(2,'0')}:00`;
  const out = execFileSync('node', [path.join(ROOT,'bin/bazi.js'), '--date', d, '--sex', 'male', '--caliber', 'wenzhen'], { encoding: 'utf8' });
  const m = out.match(/起运\s*(逢[^·]+?交大运)/);
  const got = m ? m[1].trim() : '?';
  if (got === c.jiaoYun) hit++;
  else if (miss.length < 5) miss.push(`${c.bz} ${d} 期望「${c.jiaoYun}」实际「${got}」`);
}
const pct = (hit / data.cases.length * 100).toFixed(1);
console.log(`交运对拍：${hit}/${data.cases.length} = ${pct}%`);
miss.forEach(x => console.log('  ', x));
// Critical parity is exact: any disagreement must fail the gate.
process.exit(hit === data.cases.length && data.cases.length > 0 ? 0 : 1);
