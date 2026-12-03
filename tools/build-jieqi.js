// 一次性生成 1900-2100 节气表（build 期工具，运行期不依赖 lunar.js 的节气计算）
// 数据源：vendor/lunar.js (6tail/lunar-javascript, MIT)
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const require = createRequire(import.meta.url);
const L = require('../vendor/lunar.js');

const NAMES = ['小寒','大寒','立春','雨水','惊蛰','春分','清明','谷雨','立夏','小满','芒种','夏至',
               '小暑','大暑','立秋','处暑','白露','秋分','寒露','霜降','立冬','小雪','大雪','冬至'];
// lunar-javascript 对「去年同名的末两个节气」用拼音别名避免覆盖
const ALIAS = { DA_XUE:'大雪', DONG_ZHI:'冬至', XIAO_HAN:'小寒', DA_HAN:'大寒',
                LI_CHUN:'立春', YU_SHUI:'雨水', JING_ZHE:'惊蛰' };

const out = { meta: { source: 'lunar-javascript (MIT) jieqi', tz: '+08:00', compare: 'minute',
  generatedBy: 'tools/build-jieqi.js', range: [1900, 2100] }, years: {} };

for (let y = 1900; y <= 2100; y++) {
  const map = new Map();
  for (let m = 1; m <= 12; m++) {
    const t = L.Solar.fromYmd(y, m, 15).getLunar().getJieQiTable();
    for (const [k, s] of Object.entries(t)) {
      if (!s || typeof s.getYear !== 'function') continue;
      if (s.getYear() !== y) continue;
      const name = ALIAS[k] || k;
      if (!NAMES.includes(name)) continue;
      if (!map.has(name)) map.set(name, s.toYmdHms());
    }
  }
  const arr = NAMES.map(n => [n, map.get(n) || null]);
  const missing = arr.filter(x => !x[1]).map(x => x[0]);
  if (missing.length) console.error('MISSING', y, missing.join(','));
  out.years[y] = arr;
}
fs.mkdirSync('data/jieqi', { recursive: true });
const f = 'data/jieqi/jieqi-1900-2100.json';
fs.writeFileSync(f, JSON.stringify(out));
console.log('wrote', f, (fs.statSync(f).size/1024).toFixed(0)+'KB');
// 校验点
const check = (y,n) => { const row = out.years[y].find(x=>x[0]===n); console.log(y,n,row&&row[1]); };
check(2024,'立春'); check(1989,'大雪'); check(1990,'小寒'); check(2023,'惊蛰');
