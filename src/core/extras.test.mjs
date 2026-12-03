// extras 自测：node src/core/extras.test.mjs
// 用自造 pillars fixture（不依赖他人模块），覆盖：胎元/胎息/命宫/身宫、纳音、人元司令 6 家、
// 中气定天文参考月将（不参与命宫）、五虎遁定干、status、prov、异常。

import { assert, eq, done } from '../util/assert.js';
import { buildExtras, nayinOf, wuhuDun } from './extras.js';

const P = (...gzs) => gzs.map((gz, i) => ({ pos: ['year', 'month', 'day', 'hour'][i], gz, gan: gz[0], zhi: gz[1] }));
const SAMPLE_P = P('己巳', '丙子', '丙寅', '戊子'); // 站点样例四柱（T0007：1990-01-01 00:00）
const CIVIL = { y: 1990, m: 1, d: 1, h: 0, mi: 0, s: 0 };

// —— 1. 样例四项 ——
const S = buildExtras({ pillars: SAMPLE_P, civil: CIVIL, jieqiSource: 'lunar-js', rysl: 'zipingzhenquan' });
eq(S.taiyuan, '丁卯', '胎元＝月干进一、月支进三（丙子→丁卯）');
eq(S.taixi, '辛亥', '胎息＝日干五合＋日支六合（丙寅→辛亥）');
eq(S.minggong, '己巳', '命宫＝己巳（与样例一致）');
eq(S.shenggong, '丁丑', '身宫＝丁丑（与样例一致）');

// —— 2. 纳音 ——
eq(S.nayin, { taiyuan: '炉中火', taixi: '钗钏金', minggong: '大林木', shenggong: '涧下水' }, '四项纳音');
eq(nayinOf('甲子'), '海中金', '纳音：甲子→海中金');
eq(nayinOf('壬戌'), '大海水', '纳音：壬戌→大海水（六十甲子末位）');
eq(nayinOf('庚申'), '石榴木', '纳音：庚申→石榴木');

// —— 3. 命宫干/身宫干由五虎遁自年干推得（不是照抄年柱）——
const MG2 = buildExtras({ pillars: P('甲子', '丙寅', '丙寅', '戊子'), rysl: 'zipingzhenquan' });
eq(MG2.minggong, '丁卯', '甲年寅月子时 → 命宫丁卯（五虎遁 甲年卯月＝丁卯）');
eq(MG2.shenggong, '丁卯', '甲年寅月子时 → 身宫丁卯（问真实测同值：命身可同柱）');
assert(MG2.minggong !== MG2.meta.pillarGz.year, '命宫不被年柱顶替（甲子≠丁卯）');
eq(wuhuDun('己', '巳'), '己', '五虎遁：己年巳月＝己巳（与样例命宫干一致）');
eq(wuhuDun('己', '丑'), '丁', '五虎遁：己年丑月＝丁丑（与样例身宫干一致）');

// —— 4. 中气定天文参考月将，命宫/身宫仍按节气月支 ——
const BEFORE_DONGZHI = buildExtras({ pillars: SAMPLE_P, civil: { y: 1989, m: 12, d: 15, h: 0, mi: 0, s: 0 } });
eq(BEFORE_DONGZHI.term.zhongqi.name, '小雪', '1989-12-15 的最近中气为小雪');
eq(BEFORE_DONGZHI.term.yueJiang, '寅', '小雪后月将为寅（太阳所躔）');
// 问真口径：命宫/身宫只依赖「节气月支 + 时支」，不随中气推移。
eq(BEFORE_DONGZHI.minggong, S.minggong, '小寒后未过中气 → 命宫与冬至后同值（按节气月，不按中气月）');
eq(BEFORE_DONGZHI.shenggong, S.shenggong, '同左 → 身宫不随中气变');
eq(S.term.zhongqi.name, '冬至', '1990-01-01 的最近中气为冬至');
eq(S.term.yueJiang, '丑', '冬至后月将为丑');

// —— 5. 人元司令：子月 壬10 癸20（子平真诠）——
const withDays = (d, school) => buildExtras({ pillars: SAMPLE_P, daysAfterJie: d, rysl: school || 'zipingzhenquan' });
eq(withDays(24).rysl.value, '癸', '子平真诠 子月：交节 24 天 → 癸');
eq(withDays(10).rysl.value, '壬', '子平真诠 子月：交节 10 天 → 壬（壬主前十日）');
eq(withDays(11).rysl.value, '癸', '子平真诠 子月：第 11 天起归癸');
eq(withDays(0).rysl.value, '壬', '交节当天（0 天）→ 壬');
assert(withDays(24).rysl.source.indexOf('子平真诠') > 0, '人元司令 source 写明流派');
eq(withDays(24).rysl.school, 'zipingzhenquan', 'school 回传契约 §2 的流派码');
eq(withDays(12, 'sanmingtonghui').rysl.value, '辛', '三命通会 子月（壬九辛三癸十八）：12 天 → 辛');
eq(withDays(24, 'sanmingtonghui').rysl.value, '癸', '三命通会 子月：24 天 → 癸');
eq(withDays(8, 'wanyuwu').rysl.value, '癸', '万育吾 子月（壬七癸二十三）：8 天 → 癸');
eq(withDays(5, 'wanyuwu').rysl.value, '壬', '万育吾 子月：5 天 → 壬');
eq(withDays(24, 'yuanhaiziping').rysl.value, '癸', '渊海子平 子月：24 天 → 癸');
eq(withDays(24, 'shenfengtongkao').rysl.value, '癸', '神峰通考 子月：24 天 → 癸');
eq(withDays(24, 'xingpinghuihai').rysl.value, '癸', '星平会海 子月：24 天 → 癸');
assert(withDays(24).rysl.daysAfterJie === 24, 'rysl 回传交节天数');

// —— 6. 交节天数三种来源：显式 / jieqi / 内置节气表 ——
eq(S.rysl.daysAfterJie, 24.53, '内置节气表：大雪 12-07 11:20:57 → 24.53 天');
eq(S.rysl.value, '癸', '内置节气表路径也落到癸');
assert(/^出生于大雪后24天12小时\d+分$/.test(S.jieqiText), 'jieqiText：' + S.jieqiText);
const INJ = buildExtras({ pillars: SAMPLE_P, civil: CIVIL, jieqi: { prev: { name: '大雪', at: { y: 1989, m: 12, d: 7, h: 11, mi: 20, s: 57 } } } });
eq(INJ.rysl.daysAfterJie, 24.53, '调用方 jieqi 优先：交节天数一致');
eq(INJ.term.jie.name, '大雪', '节名取自传入 jieqi');
const INJ_ZQ = buildExtras({ pillars: SAMPLE_P, civil: CIVIL, jieqi: { prev: { name: '冬至', at: { y: 1989, m: 12, d: 22, h: 5, mi: 22, s: 0 } } } });
eq(INJ_ZQ.term.jie.name, '大雪', '传入中气（冬至）→ 折算到前一节「大雪」');
assert(INJ_ZQ.status.notes.some((n) => n.indexOf('折算') > 0 || n.indexOf('近似') > 0), '中气折算写进 status.notes');

// —— 7. status：逐项如实标注 ——
eq(S.status.code, 'PARTIAL', '总状态 PARTIAL（胎息仅单例反推）');
eq(S.status.taixi, 'UNVERIFIED', '胎息标 UNVERIFIED（SOURCES #22）');
eq(S.status.minggong, 'VERIFIED', '命宫已与样例复核');
eq(S.status.shenggong, 'VERIFIED', '身宫已与样例复核');
eq(S.status.rysl, 'VERIFIED', '人元司令已判定');
eq(S.status.taiyuan, 'VERIFIED', '胎元已与样例复核');
assert(S.status.notes.length >= 3, 'status.notes 说明推导与未复核项');
const NO_CIVIL = buildExtras({ pillars: SAMPLE_P, rysl: 'zipingzhenquan' });
eq(NO_CIVIL.rysl.value, null, '无 civil/交节天数 → 不臆造人元司令');
eq(NO_CIVIL.status.rysl, 'UNVERIFIED', '缺条件时 status.rysl 标 UNVERIFIED');

// —— 8. prov（D10）——
assert(S.prov.taiyuan.rule === 'EX-胎元' && S.prov.taiyuan.source, '胎元带 prov');
assert(S.prov.taixi.rule === 'EX-胎息', '胎息带 prov');
assert(S.prov.minggong.value === S.minggong && S.prov.minggong.source.includes('冻结观测'), '命宫带 prov（问真冻结观测，不能伪指古籍）');
assert(S.prov.shenggong.value === S.shenggong, '身宫带 prov');
assert(S.prov.rysl.rule.indexOf('子平真诠') > 0, '人元司令带 prov');

// —— 9. 边界：月柱/日柱越界与纳音 ——
const WRAP = buildExtras({ pillars: P('甲子', '癸亥', '己卯', '甲子'), rysl: 'zipingzhenquan' });
eq(WRAP.taiyuan, '甲寅', '月柱癸亥 → 胎元甲寅（月支 亥+3 折回寅）');
eq(WRAP.taixi, '甲戌', '日柱己卯 → 胎息甲戌（己合甲、卯六合戌）');
eq(WRAP.nayin.taiyuan, '大溪水', '甲寅纳音大溪水');

// —— 10. 输入形态与异常 ——
eq(buildExtras({ pillars: ['己巳', '丙子', '丙寅', '戊子'], civil: CIVIL }).minggong, '己巳', '接受纯干支字符串四柱');
const throws = (fn, code) => { try { fn(); return 0; } catch (e) { return e.message.indexOf(code) === 0 ? 1 : 0; } };
eq(throws(() => buildExtras({ pillars: SAMPLE_P, rysl: 'not-a-school' }), 'E_BAD_RYSL'), 1, '非法流派抛 E_BAD_RYSL');
eq(throws(() => buildExtras({ pillars: ['己巳', '丙子', '丙寅'], rysl: 'zipingzhenquan' }), 'E_BAD_PILLARS'), 1, '三柱抛 E_BAD_PILLARS');
eq(throws(() => buildExtras({ pillars: ['己巳', '丙子', '丙寅', '戊丑'], rysl: 'zipingzhenquan' }), 'E_BAD_PILLARS'), 1, '阴阳不配抛 E_BAD_PILLARS');

done('extras');
