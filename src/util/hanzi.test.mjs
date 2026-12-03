// src/util/hanzi.test.mjs —— 繁简归一 / 2-gram 行覆盖度自测
// 跑法：node src/util/hanzi.test.mjs
import assert from 'node:assert/strict';
import { toSimplified, hanOnly, bigrams, lineCoverage, overlap } from './hanzi.js';

let n = 0;
const t = (name, fn) => { fn(); n++; console.log('  ✓ ' + name); };

t('繁体转简体', () => {
  assert.equal(toSimplified('為人正派、心地好、求知慾強'), '为人正派、心地好、求知欲强');
  assert.equal(toSimplified('幼年必得父母寵愛、師長歡心'), '幼年必得父母宠爱、师长欢心');
  assert.equal(toSimplified('已经是简体'), '已经是简体');
});

t('只留汉字（去标点/数字/英文）', () => {
  assert.equal(hanOnly('if 身弱 → 喜 自黨'), '身弱喜自党');
  assert.equal(hanOnly('1993 年 5 月 12 日'), '年月日');
});

t('2-gram 集合', () => {
  assert.deepEqual([...bigrams('中国人')].sort(), ['中国', '国人']);
  assert.equal(bigrams('一').size, 0);          // 不足两个字，没有 2-gram
  assert.equal(bigrams('，。！').size, 0);
});

t('真复述：繁简不同也认', () => {
  const line = '一 身弱透正印 → 因為樣貌娟好、有進取心、個性純良、懂得自律 → 幼年必得父母寵愛、師長歡心';
  const sent = '书上说：样貌娟好、有进取心、个性纯良、懂得自律的人，幼年必得父母宠爱、师长欢心';
  const r = lineCoverage(line, sent);
  assert.ok(r.ratio >= 0.25, `应 >=0.25，实际 ${r.ratio.toFixed(2)}`);
});

t('挂错判据：行文与行无关时接近 0', () => {
  const line = '循環三刑 = {(寅,申,巳),(戌,丑,未)}';
  const sent = '你今年的收入比去年稳，花销主要在孩子身上';
  assert.ok(overlap(line, sent) < 0.1);
});

t('返回值结构', () => {
  const r = lineCoverage('為人正派', '为人正派');
  assert.equal(r.hit, 3);
  assert.equal(r.total, 3);
  assert.equal(r.ratio, 1);
});

console.log(`\nhanzi: ${n} 项全过`);
