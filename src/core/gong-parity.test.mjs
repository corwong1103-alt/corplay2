// src/core/gong-parity.test.mjs —— 命宫/身宫 与问真 144 盘对拍
// 问真口径（实测）：命宫支＝(5−月支序−时支序) mod 12；身宫支＝(1＋月支序＋时支序) mod 12；干用五虎遁。
// fixture: data/wenzhen/命宫身宫-144盘.json
import { assert, eq, done } from '../util/assert.js';
import { readJson } from '../util/data.js';
import { buildExtras } from './extras.js';

const POS = ['year', 'month', 'day', 'hour'];
const cases = readJson('wenzhen/命宫身宫-144盘.json').cases;
let n = 0, bad = [];
for (const c of cases) {
  const gz = c.bz.match(/../g);
  const pillars = gz.map((g, i) => ({ pos: POS[i], gz: g, gan: g[0], zhi: g[1] }));
  const r = buildExtras({ pillars, rysl: 'zipingzhenquan' });
  if (r.minggong !== c.minggong || r.shenggong !== c.shenggong) {
    bad.push(`${c.bz} 期望 ${c.minggong}/${c.shenggong} 实际 ${r.minggong}/${r.shenggong}`);
  }
  n++;
}
assert(n === 144, '应为 144 盘');
assert(bad.length === 0, `命宫/身宫不一致 ${bad.length} 例：` + bad.slice(0, 3).join('; '));
console.log(`命宫/身宫对拍：${n} 盘全过`);
done('gong-parity');
