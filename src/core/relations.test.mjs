// relations 自测：node src/core/relations.test.mjs
// 用自造 pillars fixture（不依赖他人模块），覆盖：样例、三合/半合抑制、三会、天干、自刑、
// 暗合局（支+干条件）、拱合（目标支不见）、extraGz 槽位、summary、异常。

import { assert, eq, done } from '../util/assert.js';
import { computeRelations } from './relations.js';

const P = (...gzs) => gzs.map((gz, i) => ({ pos: ['year', 'month', 'day', 'hour'][i], gz, gan: gz[0], zhi: gz[1] }));
const SL = (gz) => ({ gz, gan: gz[0], zhi: gz[1] }); // 契约 §3.6 的柱对象形态

const has = (items, kind, pair) => items.filter((it) => it.kind === kind && it.pair === pair);
const kinds = (items) => items.map((it) => it.kind);

// —— 1. 站点样例：己巳/丙子/丙寅/戊子 ——
const SAMPLE = computeRelations(P('己巳', '丙子', '丙寅', '戊子'));
eq(SAMPLE.items.length, 3, '样例只命中 3 组关系（子巳暗合、寅巳相刑、寅巳相害）');
eq(kinds(SAMPLE.items), ['暗合', '相刑', '相害'], '样例关系种类与站点原文一致');
eq(SAMPLE.items[0].pair, '子巳', '子巳暗合');
eq(SAMPLE.items[0].positions, [0, 1], '子巳：年支 0 / 月支 1（时支 3 同字去重取靠前）');
eq(SAMPLE.items[1].pair, '寅巳', '寅巳相刑');
eq(SAMPLE.items[2].pair, '寅巳', '寅巳相害');
eq(SAMPLE.items[1].positions, [0, 2], '寅巳：年支 0 / 日支 2');
eq(SAMPLE.summary.gan, [], '样例天干无合冲（己丙丙戊）');
eq(SAMPLE.summary.zhi, ['暗合', '相刑', '相害'], 'summary.zhi 按契约 kind 顺序聚合');
assert(SAMPLE.items.every((it) => typeof it.source === 'string' && it.source.indexOf('04-干支关系-87条.json#') === 0), '每条 item.source 指向规则数据文件');
assert(SAMPLE.items.every((it) => it.prov && it.prov.rule && it.prov.source && it.prov.basis), '每条 item.prov 带 rule/source/basis（D10）');

// —— 2. 三合成局：申子辰 ——
const SANHE = computeRelations(P('甲子', '丙寅', '戊辰', '庚申'));
const sanhe = has(SANHE.items, '三合', '申子辰');
eq(sanhe.length, 1, '申子辰三合成立');
eq(sanhe[0].positions, [0, 2, 3], '三合 positions 三支齐全（子/辰/申）');
eq(has(SANHE.items, '半合', '申子').length, 0, '成三合后不再报申子半合（抑制）');
eq(has(SANHE.items, '半合', '子辰').length, 0, '成三合后不再报子辰半合（抑制）');
assert(has(SANHE.items, '相冲', '寅申').length === 1, '寅申相冲不因三合而丢');
assert(has(SANHE.items, '暗合', '子辰').length === 1, '子辰暗合（与六合无关的暗合）保留');

// —— 3. 半合（缺一支）：只有申子 ——
const BANHE = computeRelations(P('甲子', '丙寅', '戊申', '庚午'));
eq(has(BANHE.items, '半合', '申子').length, 1, '申子齐而辰不见 → 半合水局');
eq(has(BANHE.items, '三合', '申子辰').length, 0, '缺辰不成三合');

// —— 4. 三会方局：寅卯辰 ——
const SANHUI = computeRelations(P('甲寅', '乙卯', '戊辰', '庚申'));
assert(has(SANHUI.items, '三会', '寅卯辰').length === 1, '寅卯辰三会木局');
eq(has(SANHUI.items, '相害', '卯辰').length, 1, '卯辰相害与三会并存');
eq(has(SANHUI.items, '相冲', '寅申').length, 1, '寅申相冲');
const anSanhui = has(SANHUI.items, '三会', '寅辰');
assert(anSanhui.length === 1, '乙透 → 寅辰暗三会成立（04#50）');
eq(anSanhui[0].subkind, '暗三会', 'subkind 标注为暗三会');

// 4b. 拱三会：所拱之支不见才成立
const GONGSANHUI = computeRelations(P('甲寅', '丙辰', '戊戌', '庚申'));
const gongSanhui = has(GONGSANHUI.items, '三会', '寅辰');
assert(gongSanhui.length === 1, '卯不见且天干无乙 → 寅辰拱会卯');
eq(gongSanhui[0].subkind, '拱三会', 'subkind 标注为拱三会');
eq(has(SANHUI.items, '三会', '寅辰')[0].subkind === '拱三会' ? 1 : 0, 0, '卯在时不得再报寅辰拱三会');

// —— 5. 三刑成局后抑制单对相刑 ——
const SANXING = computeRelations(P('甲寅', '丁巳', '戊申', '庚午'));
assert(has(SANXING.items, '相刑', '寅巳申').length === 1, '寅巳申三刑成局');
eq(has(SANXING.items, '相刑', '寅巳').length, 0, '成三刑后不重复报寅巳相刑');
eq(has(SANXING.items, '相刑', '巳申').length, 0, '成三刑后不重复报巳申相刑');
assert(has(SANXING.items, '六合', '巳申').length === 1, '巳申六合与三刑并存（刑合互见）');

// —— 6. 天干：冲/克/五合并存 ——
const GANREL = computeRelations(P('甲子', '庚午', '己卯', '丙寅'));
assert(has(GANREL.items, '天干相冲', '甲庚').length === 1, '甲庚相冲');
assert(has(GANREL.items, '天干相克', '庚甲').length === 1, '庚甲相克（04#11）');
const wuhe = has(GANREL.items, '天干五合', '甲己');
assert(wuhe.length === 1, '甲己合化土');
eq(wuhe[0].hua, '土', '五合带合化五行');
assert(has(GANREL.items, '天干相克', '丙庚').length === 1, '丙庚相克');
assert(GANREL.summary.gan.indexOf('天干五合') >= 0, 'summary.gan 含天干五合');

// —— 7. 自刑：四辰 ——
const ZIXING = computeRelations(P('甲辰', '丙辰', '戊辰', '庚辰'));
const zixing = has(ZIXING.items, '相刑', '辰辰');
eq(zixing.length, 1, '辰辰自刑（同字两支成对，去重只报一次）');
eq(zixing[0].positions, [0, 1], '自刑取最靠前两槽位');

// —— 8. 暗合局（地支见两支 + 天干见字） ——
const ANHEJU = computeRelations(P('甲申', '丙辰', '癸亥', '戊子'));
const anhe = has(ANHEJU.items, '暗合', '申辰');
assert(anhe.length === 1, '地支见申辰且天干见癸 → 暗合局');
eq(anhe[0].subkind, '暗合局', 'subkind 标注为暗合局');
assert(anhe[0].prov.basis.indexOf('天干见癸') > 0, '暗合局 basis 写明天干条件');
const NOGAN = computeRelations(P('甲申', '丙辰', '丁亥', '戊子'));
eq(has(NOGAN.items, '暗合', '申辰').length, 0, '天干无癸则暗合局不成立');

// —— 9. 拱合：两支见、所拱之支不见 ——
const GONG = computeRelations(P('甲申', '丙辰', '戊寅', '庚午'));
const gong = has(GONG.items, '三合', '申辰');
assert(gong.length === 1, '申辰拱合子成局（子不见）');
eq(gong[0].subkind, '拱合', 'subkind 标注为拱合');
assert(gong[0].prov.basis.indexOf('所拱之支') > 0, '拱合 basis 写明所拱之支不见');

// —— 10. extraGz 槽位（4 起） ——
const EXTRA = computeRelations(P('己巳', '丙寅', '戊辰', '庚申'), ['甲子']);
const extra = has(EXTRA.items, '暗合', '子巳');
assert(extra.length === 1, '运柱（甲子）之支与年支巳暗合');
eq(extra[0].positions, [0, 4], 'extraGz 位置码 4');
eq(extra[0].labels, ['年支', '运1支'], 'extraGz 标签为「运1支」');

// —— 11. 输入形态兼容 ——
eq(computeRelations([SL('己巳'), SL('丙子'), SL('丙寅'), SL('戊子')]).items.length, 3, '接受 {gz,gan,zhi} 形态（契约 §3.6）');
eq(computeRelations(['己巳', '丙子', '丙寅', '戊子']).items.length, 3, '接受纯干支字符串形态');

// —— 12. 异常 ——
let threw = 0;
try { computeRelations(['己巳', '丙子', '丙寅']); } catch (e) { threw = e.message.indexOf('E_BAD_PILLARS') === 0 ? 1 : 0; }
eq(threw, 1, '三柱输入抛 E_BAD_PILLARS');
threw = 0;
try { computeRelations(['己巳', '丙子', '丙寅', '戊丑']); } catch (e) { threw = e.message.indexOf('E_BAD_PILLARS') === 0 ? 1 : 0; }
eq(threw, 1, '阴阳不配的干支（戊丑）抛 E_BAD_PILLARS');

done('relations');
