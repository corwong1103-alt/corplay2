import assert from 'node:assert/strict';
import { verifyDayunCase } from './verify-dayun.mjs';

const G = [...'甲乙丙丁戊己庚辛壬癸'];
const Z = [...'子丑寅卯辰巳午未申酉戌亥'];
const all = Array.from({ length: 60 }, (_, i) => G[i % 10] + Z[i % 12]);
const mod = (i) => (i % 60 + 60) % 60;
const reference = { bz: '己亥丁丑丁巳庚子', sex: 'male', qiyunarr: [2, 11, 2] };
const month = all.indexOf('丁丑');
const correct = {
  yun: {
    direction: 'backward',
    start: { y: 2022, m: 12, d: 17, h: 11 },
    dayun: Array.from({ length: 12 }, (_, k) => ({
      gz: all[mod(month - (k + 1))],
      startAge: 2 + k * 10, endAge: 12 + k * 10,
      startAt: { y: 2022 + k * 10 },
    })),
  },
};
const copy = (v) => JSON.parse(JSON.stringify(v));
assert.equal(verifyDayunCase(correct, reference).ok, true, 'full correct sequence passes');
for (const i of [0, 5, 11]) {
  const bad = copy(correct);
  bad.yun.dayun[i].gz = '甲子';
  assert.equal(verifyDayunCase(bad, reference).ok, false, `wrong step ${i + 1} must fail`);
}
const cases = [
  (d) => { d.yun.dayun.pop(); },
  (d) => { [d.yun.dayun[1], d.yun.dayun[2]] = [d.yun.dayun[2], d.yun.dayun[1]]; },
  (d) => { d.yun.direction = 'forward'; },
  (d) => { d.yun.dayun[0].startAge++; },
  (d) => { d.yun.dayun[6].endAge++; },
  (d) => { d.yun.dayun[11].startAt.y++; },
  (d) => { d.yun.dayun = []; },
];
for (const mutate of cases) {
  const bad = copy(correct);
  mutate(bad);
  assert.equal(verifyDayunCase(bad, reference).ok, false, 'mutated DaYun must fail');
}
console.log('verify-dayun: PASS (correct sequence + 10 adversarial cases)');
