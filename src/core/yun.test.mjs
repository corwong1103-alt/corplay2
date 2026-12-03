// yun 自测：node src/core/yun.test.mjs
// 用自造 pillars fixture（不依赖他人模块），覆盖：顺逆四种组合、起运折算、交运文本、
// 大运十二步与十神、小运（child 默认 / full）、中气入参归一、prov、caveats、异常。

import { assert, eq, done } from '../util/assert.js';
import { buildYun } from './yun.js';

const P = (...gzs) => gzs.map((gz, i) => ({ pos: ['year', 'month', 'day', 'hour'][i], gz, gan: gz[0], zhi: gz[1] }));

// 站点样例：己巳/丙子/丙寅/戊子，1990-01-01 00:00，男
const BIRTH = { y: 1990, m: 1, d: 1, h: 0, mi: 0, s: 0 };
const JIEQI = {
  prev: { name: '大雪', at: { y: 1989, m: 12, d: 7, h: 11, mi: 20, s: 57 } },
  next: { name: '小寒', at: { y: 1990, m: 1, d: 5, h: 22, mi: 33, s: 14 } },
};
const SAMPLE = buildYun({ pillars: P('己巳', '丙子', '丙寅', '戊子'), sex: 'male', birth: BIRTH, jieqi: JIEQI, source: 'lunar-js' });

// —— 1. 顺逆（阳男阴女顺，阴男阳女逆）——
eq(SAMPLE.direction, 'backward', '己年（阴）男 → 逆排');
const JIEQI_1990 = {
  prev: { name: '立春', at: { y: 1990, m: 2, d: 4, h: 10, mi: 14, s: 0 } },
  next: { name: '惊蛰', at: { y: 1990, m: 3, d: 6, h: 4, mi: 19, s: 18 } },
};
const FWD = buildYun({ pillars: P('甲子', '丙寅', '戊辰', '庚申'), sex: 'male', birth: { y: 1990, m: 2, d: 10, h: 8, mi: 0, s: 0 }, jieqi: JIEQI_1990 });
eq(FWD.direction, 'forward', '甲年（阳）男 → 顺排');
const F_FEMALE = buildYun({ pillars: P('甲子', '丙寅', '戊辰', '庚申'), sex: 'female', birth: { y: 1990, m: 2, d: 10, h: 8, mi: 0, s: 0 }, jieqi: JIEQI_1990 });
eq(F_FEMALE.direction, 'backward', '甲年（阳）女 → 逆排');
const YIN_FEMALE = buildYun({ pillars: P('己巳', '丙子', '丙寅', '戊子'), sex: 'female', birth: BIRTH, jieqi: JIEQI });
eq(YIN_FEMALE.direction, 'forward', '己年（阴）女 → 顺排');

// —— 2. 起运：三天折一年 ——
eq(SAMPLE.start.y, 1998, '起运年 1998（距大雪 24.53 天 → 8 年余）');
eq([SAMPLE.start.m, SAMPLE.start.d, SAMPLE.start.h, SAMPLE.start.mi, SAMPLE.start.s], [3, 4, 6, 6, 0], '起运 1998-03-04 06:06:00（保留余秒）');
eq(SAMPLE.start.basis, '三天一年', 'start.basis 标口径');
eq(SAMPLE.start.age, { y: 8, m: 2, d: 3 }, '折算年龄 8 年 2 月 3 天');
assert(Math.abs(SAMPLE.start.daysToJie - 24.53) < 0.01, '距前往之节 24.53 天（大雪 12-07 11:20:57 → 01-01 00:00）');
eq(FWD.start.age.y, 7, '顺排：距惊蛰 23.85 天 → 7 年 11 月 12 天');
eq(FWD.start.y, 1998, '顺排起运年 1998');

// —— 3. 交运文本：逢X、Y年 节气名后N天 交大运 ——
assert(/^逢[甲乙丙丁戊己庚辛壬癸]、[甲乙丙丁戊己庚辛壬癸]年 \S+后\d+天 交大运$/.test(SAMPLE.jiaoYun), '交运文本格式与站点一致：' + SAMPLE.jiaoYun);
assert(SAMPLE.jiaoYun.indexOf('逢戊、癸年') === 0, '交运年年干 戊（1998）＋五合对宫 癸');
assert(SAMPLE.jiaoYun.indexOf('立春') > 0, '交运落在立春之后（1998-03-04）');
assert(/^逢丁、壬年 小寒后1[0-9]天/.test(FWD.jiaoYun), '顺排交运：1998-01-22 在小寒之后：' + FWD.jiaoYun);

// —— 4. 大运十二步 ——
eq(SAMPLE.dayun.length, 12, '大运 12 步');
eq(SAMPLE.dayun.slice(0, 4).map((d) => d.gz), ['乙亥', '甲戌', '癸酉', '壬申'], '自月柱丙子逆排：乙亥、甲戌、癸酉、壬申');
eq(SAMPLE.dayun[11].gz, '甲子', '第 12 步 甲子');
eq([SAMPLE.dayun[0].startAge, SAMPLE.dayun[0].endAge], [8, 18], '首运 8–18 岁');
eq([SAMPLE.dayun[1].startAge, SAMPLE.dayun[1].endAge], [18, 28], '次运 18–28 岁');
eq(SAMPLE.dayun[0].ss, '正印', '乙（木）生丙（火）→ 正印');
eq(SAMPLE.dayun[0].ssZhi, '七杀', '亥本气壬（水）克丙（火）→ 七杀');
eq(SAMPLE.dayun[1].ss, '偏印', '甲（木）生丙（火）同性 → 偏印');
eq(SAMPLE.dayun[1].ssZhi, '食神', '戌本气戊（土）被丙火生同性 → 食神');
eq(SAMPLE.dayun[0].startAt, { y: 1998, m: 3, d: 4, h: 6, mi: 6, s: 0 }, '首运交脱时刻 = start');
eq(SAMPLE.dayun[2].startAt.y, 2018, '第三步交脱十年一进');
eq(FWD.dayun[0].gz, '丁卯', '顺排自月柱丙寅 +1 → 丁卯');

// —— 5. 小运：默认 child（童限）/ full（HB-13）——
// 依据《三命通会·论小运》「大运司十年之休咎，小运掌一岁之灾祥…童限未交大运，专用此法」：
// 小运是起运前（童限）逐年用的，默认只排到「交第一步大运那年（含）」。
// 旧断言「固定 110 步」因此过时：110 改为 full 模式的期望值，默认值改为 9（1990 生、1998 交运）。
eq(SAMPLE.xiaoyun.length, 9, '默认 child：1990 生、1998 交运 → 1990–1998 共 9 步（max(1, 1998-1990+1)）');
eq(SAMPLE.xiaoyun[0], { year: 1990, gz: '丁亥' }, 'child 首柱不变：自时柱戊子逆排，出生年丁亥');
eq(SAMPLE.xiaoyun[8], { year: 1998, gz: '己卯' }, 'child 末柱落在交首运年 1998（含）');
eq(SAMPLE.xiaoyun[SAMPLE.xiaoyun.length - 1].year, SAMPLE.dayun[0].startAt.y, 'child 末柱年 = 大运首步交脱年');

const SAMPLE_FULL = buildYun({
  pillars: P('己巳', '丙子', '丙寅', '戊子'), sex: 'male', birth: BIRTH, jieqi: JIEQI,
  source: 'lunar-js', xiaoyunMode: 'full',
});
eq(SAMPLE_FULL.xiaoyun.length, 110, 'full：仍排 110 柱（旧行为保留）');
eq(SAMPLE_FULL.xiaoyun[0], { year: 1990, gz: '丁亥' }, 'full 首柱与 child 相同');
eq(SAMPLE_FULL.xiaoyun[109], { year: 2099, gz: '戊戌' }, 'full 末柱仍是 110 步（1990+109=2099）');

// 合成样例盘 A：1993-05-12 02:00 生（原真实生日已脱敏），1995-06-10 交首运 → child 恰 3 条
const SAMPLE_A = buildYun({
  pillars: P('癸酉', '丁巳', '癸巳', '癸丑'), sex: 'male',
  birth: { y: 1993, m: 5, d: 12, h: 2, mi: 0, s: 0 },
  jieqi: {
    prev: { name: '立夏', at: { y: 1993, m: 5, d: 5, h: 20, mi: 1, s: 43 } },
    next: { name: '芒种', at: { y: 1993, m: 5, d: 18, h: 8, mi: 0, s: 0 } },
  },
});
eq(SAMPLE_A.dayun[0].startAt.y, 1995, '样例盘 A 交首运年 1995');
eq(SAMPLE_A.xiaoyun.length, 3, 'child：1993 生、1995 交运 → 3 条（1993/1994/1995）');
eq(SAMPLE_A.xiaoyun.map((x) => x.year), [1993, 1994, 1995], 'child 逐年一柱，末柱含交运年');
eq(SAMPLE_A.xiaoyun.map((x) => x.gz), ['壬子', '辛亥', '庚戌'], '阴男逆排：癸丑 -1 → 壬子/辛亥/庚戌');
eq(F_FEMALE.xiaoyun[0].gz, '己未', '阳女逆排：庚申 -1 → 己未（child 首柱与旧行为一致）');

// prov 文案必须跟着条数走（HB-13 第 5 点）：child 不许自称排了 110 步
assert(SAMPLE.prov.xiaoyun.value.includes('9 步') && SAMPLE.prov.xiaoyun.value.includes('童限'), 'child prov：写实际 9 步并标童限');
assert(!SAMPLE.prov.xiaoyun.value.includes('110'), 'child prov：不写 110（与实际 9 条矛盾）');
assert(SAMPLE.prov.xiaoyun.basis.includes('1990–1998'), 'child prov.basis 带实际年份区间');
assert(SAMPLE_FULL.prov.xiaoyun.value.includes('110 步') && SAMPLE_FULL.prov.xiaoyun.value.includes('full'), 'full prov：写 110 步并标 full');

// —— 6. caveats ——
assert(SAMPLE.caveats[0].includes('折算保留到秒'), 'caveats 准确标记秒级精度');
assert(SAMPLE.caveats.some((c) => c.indexOf('五合对宫') > 0), 'caveats 说明交运文本 Y 的取法');
assert(SAMPLE.caveats.some((c) => c.includes('查真实节气表')), 'caveats 说明交运依据真实节气表');
assert(SAMPLE.caveats.every((c) => typeof c === 'string' && c.length > 0), 'caveats 均为非空字符串');

// —— 7. 中气入参：自动归一到「节」并标注 ——
const ZHONGQI = buildYun({
  pillars: P('己巳', '丙子', '丙寅', '戊子'), sex: 'male', birth: BIRTH,
  jieqi: { prev: { name: '冬至', at: { y: 1989, m: 12, d: 22, h: 5, mi: 22, s: 0 } }, next: { name: '大寒', at: { y: 1990, m: 1, d: 20, h: 16, mi: 1, s: 33 } } },
});
assert(ZHONGQI.caveats.some((c) => c.indexOf('含中气') > 0), '入参为中气时给出归一 caveat');
eq(ZHONGQI.start.jieqi.name, '大雪', '冬至 → 折回前一节「大雪」');
eq(ZHONGQI.direction, 'backward', '归一后方向不变');
assert(Math.abs(ZHONGQI.start.age.y - 8) === 0, '归一后仍是 8 岁起运（近似到日）');

// —— 8. prov（D10）——
assert(SAMPLE.prov.direction && SAMPLE.prov.direction.rule === 'YUN-大运顺逆' && SAMPLE.prov.direction.source, 'direction 带 prov');
assert(SAMPLE.prov.start && SAMPLE.prov.start.value === '三天一年', 'start 带 prov');
assert(SAMPLE.prov.jiaoYun && SAMPLE.prov.jiaoYun.value === SAMPLE.jiaoYun, 'jiaoYun 带 prov');
assert(SAMPLE.prov.dayun && SAMPLE.prov.dayun.source.indexOf('大运') > 0, 'dayun 带 prov');
assert(SAMPLE.prov.xiaoyun !== null, 'xiaoyun 带 prov');

// —— 9. 输入形态与异常 ——
eq(buildYun({ pillars: ['己巳', '丙子', '丙寅', '戊子'], sex: 'male', birth: BIRTH, jieqi: JIEQI }).dayun.length, 12, '接受纯干支字符串四柱');
const throws = (fn, code) => { try { fn(); return 0; } catch (e) { return e.message.indexOf(code) === 0 ? 1 : 0; } };
eq(throws(() => buildYun({ pillars: P('己巳', '丙子', '丙寅', '戊子'), sex: 'x', birth: BIRTH, jieqi: JIEQI }), 'E_BAD_SEX'), 1, '非法性别抛 E_BAD_SEX');
eq(throws(() => buildYun({ pillars: P('己巳', '丙子', '丙寅', '戊子'), sex: 'male', birth: BIRTH }), 'E_BAD_JIEQI'), 1, '缺 jieqi 抛 E_BAD_JIEQI');
eq(throws(() => buildYun({ pillars: ['己巳', '丙子', '丙寅'], sex: 'male', birth: BIRTH, jieqi: JIEQI }), 'E_BAD_PILLARS'), 1, '三柱抛 E_BAD_PILLARS');
eq(throws(() => buildYun({ pillars: ['己巳', '丙子', '丙寅', '戊丑'], sex: 'male', birth: BIRTH, jieqi: JIEQI }), 'E_BAD_PILLARS'), 1, '阴阳不配抛 E_BAD_PILLARS');
eq(throws(() => buildYun({ pillars: P('己巳', '丙子', '丙寅', '戊子'), sex: 'male', birth: { y: 1990 }, jieqi: JIEQI }), 'E_BAD_MOMENT'), 1, 'birth 缺月日抛 E_BAD_MOMENT');
eq(throws(() => buildYun({ pillars: P('己巳', '丙子', '丙寅', '戊子'), sex: 'male', birth: BIRTH, jieqi: JIEQI, xiaoyunMode: 'x' }), 'E_BAD_XIAOYUN_MODE'), 1, '非法 xiaoyunMode 抛 E_BAD_XIAOYUN_MODE（不静默降级）');

done('yun');
