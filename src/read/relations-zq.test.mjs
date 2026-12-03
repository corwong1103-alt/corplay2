// src/read/relations-zq.test.mjs —— 合冲刑朱鹊桥口径自测
// 用四柱 mock 覆盖：合化两条件、日主被合原性不失、土冲土、半方局不成立、多条合同时成立
import { cast } from '../index.js';
import { judgeRelationsZQ } from './relations-zq.js';
import { assert, eq, done } from '../util/assert.js';

function mk(rows, relItems) {
  return { pillars: rows.map(([gan, zhi, cg]) => ({ gan, zhi, cg })), relations: { items: relItems } };
}
const base = { mode: 'solar', solar: '1990-01-01 00:00', lunar: null, pillars: null,
  sex: 'male', lng: 120, tzOffsetMin: 480, truesolar: true, lateZi: false,
  jieqiSource: 'lunar-js', rysl: 'zipingzhenquan', refYear: 2026 };

// ── 1. 真盘：丙寅/甲午/乙未/己卯，月提主气丁=火 ──────────────────
const c = cast(base);
const real = judgeRelationsZQ(c);
assert(real.ok, '真盘判定成功');
assert(real.items.length > 0, '有关系条目');
assert(real.powerOrder[0].includes('三会'), '力量序首位为三会(方局)');

// ── 2. 合化的两个条件 ──────────────────────────────────────────
// 月提主气为金（庚），天干无木化神 → 卯未合木不能化
const noHua = mk(
  [['庚','申',['庚']],['庚','申',['庚']],['甲','子',['癸']],['甲','戌',['戊']]],
  [{ kind: '半合', pair: '卯未', hua: '木', positions: [1,2], labels: ['月','日'] }],
);
const r2 = judgeRelationsZQ(noHua);
eq(r2.items[0].huaJudgement, '合而不化', '无化神 → 合而不化');
assert(String(r2.items[0].binding || '').includes('扣八成'), '合而不化 → 力量扣八成');

// 天干有化神但月提剋化神 → 仍不化（月提水剋火）
const keHua = mk(
  [['壬','子',['癸']],['壬','子',['癸']],['丙','午',['丁']],['丙','寅',['甲']]],
  [{ kind: '半合', pair: '寅午', hua: '火', positions: [1,2], labels: ['月','日'] }],
);
const r3 = judgeRelationsZQ(keHua);
eq(r3.items[0].huaJudgement, '合而不化', '月提剋化神 → 合而不化');

// ── 3. 日主被合：原性不失 ────────────────────────────────────
const dayBound = mk(
  [['甲','子',['癸']],['甲','子',['癸']],['己','卯',['乙']],['甲','戌',['戊']]],
  [{ kind: '天干五合', pair: '甲己', hua: '土', positions: [2,3], labels: ['日干','时干'] }],
);
const r4 = judgeRelationsZQ(dayBound);
eq(r4.items[0].dayZhuBound, true, '日主被合已标记');
assert(String(r4.items[0].dayZhuNote || '').includes('原性不失'), '日主被合 → 原性不失');

// ── 4. 土冲土：只冲去余气，主气反纯 ──────────────────────────
const tuChong = mk(
  [['甲','辰',['戊']],['甲','戌',['戊']],['甲','子',['癸']],['甲','寅',['甲']]],
  [{ kind: '地支相冲', pair: '辰戌', positions: [0,1], labels: ['年支','月支'] }],
);
const r5 = judgeRelationsZQ(tuChong);
eq(r5.items[0].tuChong, true, '土冲土已识别');
assert(String(r5.items[0].tuChongNote || '').includes('主气反更纯'), '土冲土 → 主气反纯');

// 非土冲不触发
const feiTu = mk(
  [['甲','子',['癸']],['甲','午',['丁']],['甲','寅',['甲']],['甲','戌',['戊']]],
  [{ kind: '地支相冲', pair: '子午', positions: [0,1], labels: ['年支','月支'] }],
);
eq(judgeRelationsZQ(feiTu).items[0].tuChong, undefined, '非土冲不标土冲');

// ── 5. 半方局不成立 ──────────────────────────────────────────
const banFang = mk(
  [['甲','寅',['甲']],['甲','卯',['乙']],['甲','子',['癸']],['甲','戌',['戊']]],
  [{ kind: '三会', pair: '寅卯', positions: [0,1], labels: ['年支','月支'] }],
);
const r6 = judgeRelationsZQ(banFang);
eq(r6.items[0].invalid, true, '二字三会 → 判为不成立');
assert(r6.warnings.some((w) => w.includes('半方局')), '对半方局给出警告');

// ── 6. 多条合同时成立 → 警告，不排序不折中 ────────────────────
// 构造：天干有木、有火；月提为火（不剋木、不剋火）→ 卯未化木 与 寅午化火 同时成立
const multiHua = mk(
  [['甲','寅',['甲']],['丙','午',['丁']],['乙','卯',['乙']],['丙','戌',['戊']]],
  [
    { kind: '半合', pair: '卯未', hua: '木', positions: [1,2], labels: ['月','日'] },
    { kind: '半合', pair: '寅午', hua: '火', positions: [0,1], labels: ['年','月'] },
  ],
);
const r7 = judgeRelationsZQ(multiHua);
eq(r7.summary.hua, 2, '两组合化同时成立');
assert(r7.warnings.some((w) => w.includes('多条合同时成立')), '多合成化时给出「书未言优先级」警告');

// ── 7. 缺柱容错 ──────────────────────────────────────────────
eq(judgeRelationsZQ({ pillars: [] }).ok, false, '缺四柱 → ok=false');

done('relations-zq');
