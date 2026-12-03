// src/util/hanzi.js —— 中文比对工具（繁简归一 + 2-gram 重叠）
//
// 用途：把「判据的某一行」与「成品里的某一句话」做字面比对，
// 判断这句话到底是不是这一行支撑的（verify-interpretation 第 ⑦ 项）。
//
// 两个必须做的归一，否则真依据会被判成假依据：
//   ① 繁 → 简：判据原文是繁体，成品是简体；
//   ② 去掉汉字以外的字符（标点、阿拉伯数字、if/and/then、箭头），只比汉字 2-gram。
//
// 纯函数、无 IO、无时间/随机源（离线三查会扫 src）。

import { T2S } from './t2s-map.js';

// 基本汉字 + 扩展 A（判据与成品都在 BMP 内，够用）
const HAN_RE = /[\u3400-\u9fff]/;

/** 逐字繁→简。映射表里没有的字原样保留。 */
export function toSimplified(s) {
  let out = '';
  for (const ch of String(s == null ? '' : s)) out += T2S[ch] || ch;
  return out;
}

/** 只留汉字（繁简归一后），用于 2-gram */
export function hanOnly(s) {
  const simp = toSimplified(s);
  let out = '';
  for (const ch of simp) if (HAN_RE.test(ch)) out += ch;
  return out;
}

/** 汉字 2-gram 集合 */
export function bigrams(s) {
  const h = hanOnly(s);
  const set = new Set();
  const a = [...h];
  for (let i = 0; i + 1 < a.length; i++) set.add(a[i] + a[i + 1]);
  return set;
}

/**
 * 行覆盖度：被引行里有多少 2-gram 出现在了句子里。
 *   |line ∩ sentence| / |line|
 * 分母取「行」——问的是「这一行的内容在句中复现了多少」，
 * 句子写得再长也不会稀释，只有真复述了这一行才拿得到分。
 * @returns {{ratio:number, hit:number, total:number}}
 */
export function lineCoverage(line, sentence) {
  const A = bigrams(line);
  const B = bigrams(sentence);
  if (!A.size) return { ratio: 0, hit: 0, total: 0 };
  let hit = 0;
  for (const g of A) if (B.has(g)) hit++;
  return { ratio: hit / A.size, hit, total: A.size };
}

/** 简化写法：只要比例 */
export function overlap(line, sentence) {
  return lineCoverage(line, sentence).ratio;
}

export default { toSimplified, hanOnly, bigrams, lineCoverage, overlap };
