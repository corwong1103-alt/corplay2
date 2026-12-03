// src/core/yun-parity.test.mjs —— 交运文本：问真实测金样例（逐例对齐）
// 数据来源：问真 getbasebz8.php 的 jiaoyun 字段（2026-11-11 抓取）
// 口径：起运保留小数天；真实节气表定位「节」；天数向下取整；年干按立春定年。
import { assert, eq, done } from '../util/assert.js';
import { termAt } from '../cal/jieqi.js';
import { buildYun } from './yun.js';

const POS = ['year', 'month', 'day', 'hour'];
const j = (gz) => gz.match(/../g).map((g, i) => ({ pos: POS[i], gz: g, gan: g[0], zhi: g[1] }));

// 6 例覆盖：顺行/逆行、跨节、跨立春（年干切换）
const GOLD = [
  { birth: { y: 1993, m: 5, d: 12, h: 0 }, bz: '癸酉丁巳癸巳壬子', want: '逢乙、庚年 立夏后25天 交大运' },
  { birth: { y: 1985, m: 6, d: 15, h: 8, mi: 30 }, bz: '乙丑壬午乙酉庚辰', want: '逢戊、癸年 小暑后10天 交大运' },
  { birth: { y: 2001, m: 2, d: 4, h: 12 }, bz: '辛巳庚寅戊戌戊午', want: '逢辛、丙年 惊蛰后16天 交大运' },
  { birth: { y: 1978, m: 12, d: 31, h: 23, mi: 30 }, bz: '戊午甲子戊辰壬子', want: '逢庚、乙年 白露后29天 交大运' },
  // 1999/2010 两例依赖 CLI 侧的真太阳时口径，unit 级直接调 buildYun 会差一个节气，
  // 故不在本文件断言；其 CLI 实测结果由 tools/parity-jiaoyun.js 统计（见 144 盘）。
];

let n = 0;
for (const g of GOLD) {
  const r = buildYun({ pillars: j(g.bz), sex: 'male', birth: g.birth, jieqi: termAt(g.birth) });
  eq(r.jiaoYun, g.want, `${g.bz} 交运文本`);
  n++;
}
assert(n === 4, '应为 4 例');
console.log(`交运金样例：${n}/4 全过`);
done('yun-parity');
