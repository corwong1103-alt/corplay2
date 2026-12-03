// src/input/normalize.test.mjs — 输入归一化自测（独立运行：node src/input/normalize.test.mjs）
// 覆盖：公历/农历两种入口、默认值、透传、非法日期、越界、pillars 模式拒绝、notes 口径说明。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assert, eq, done } from '../util/assert.js';
import { mk } from '../util/moment.js';
import { normalize, DEFAULTS, SEX, RYSL, XIAOYUN_MODES } from './normalize.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const src = fs.readFileSync(path.join(here, 'normalize.js'), 'utf8');
const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');

// —— 0. 铁律静态扫描 ——
assert(!/Date\.now\s*\(|Math\.random\s*\(|new Date\s*\(\s*\)/.test(code), '确定性：模块内无 Date.now / Math.random / 无参 new Date');
assert(!/fetch\s*\(|\brequire\s*\(\s*['"]/.test(code), '零依赖：模块内无 fetch / require');
const imports = [...code.matchAll(/\bfrom\s+'([^']+)'/g)].map((m) => m[1]);
assert(
  imports.length > 0 && imports.every((s) => s.startsWith('.') || /^node:(fs|path|url|module)$/.test(s)),
  'import 仅限本地相对路径与 node 白名单',
);

const throws = (fn, re, msg) => {
  try { fn(); assert(false, msg + '（未抛错）'); }
  catch (e) { assert(re.test(String(e.message)), msg + `（实际：${e.message}）`); }
};

// —— 1. 公历直用 + 默认值 ——
const r1 = normalize({ mode: 'solar', solar: { y: 1990, m: 1, d: 1, h: 23, mi: 0 }, sex: 'male' });
eq(r1.civil, mk(1990, 1, 1, 23, 0, 0), '公历对象直用，秒补 0');
eq([r1.lng, r1.tzOffsetMin, r1.truesolar, r1.lateZi, r1.jieqiSource, r1.rysl],
  [DEFAULTS.lng, DEFAULTS.tzOffsetMin, DEFAULTS.truesolar, DEFAULTS.lateZi, DEFAULTS.jieqiSource, DEFAULTS.rysl],
  '未提供的参数取 DEFAULTS');
eq(r1.xiaoyunMode, 'child', '小运口径默认 child（童限；HB-13）');
// 旧断言只有 9 个返回字段；HB-13 新增 xiaoyunMode（运程口径），故契约字段多一个。
// 这是**行为变更**（不是迁就实现）：输入多一个白名单枚举、输出多一个回显字段。
eq(Object.keys(r1), ['civil', 'sex', 'lng', 'tzOffsetMin', 'truesolar', 'lateZi', 'jieqiSource', 'rysl', 'xiaoyunMode', 'notes'], '返回字段与契约 §3.5 一致（含 HB-13 的 xiaoyunMode）');
assert(Array.isArray(r1.notes) && r1.notes.length >= 2, 'notes 是字符串数组且给出说明');
assert(r1.notes.some((n) => n.includes('默认值：lng=120')), 'notes 说明使用了哪些默认值');
assert(r1.notes.some((n) => n.includes('分钟粒度')), 'notes 写明分钟粒度口径（D1）');
assert(r1.notes.some((n) => n.includes('经度 120') && n.includes('标准子午线 120')), 'lng=120 且 truesolar=on 时提示 D9 特判');

// 要求 7 的入口：golden 里 solar 是字符串
const r2 = normalize({ mode: 'solar', solar: '1990-01-01 23:00', sex: 'male' });
eq(r2.civil, mk(1990, 1, 1, 23, 0, 0), 'solar 字符串 "YYYY-MM-DD HH:mm" 可解析');
assert(r2.notes.some((n) => n.includes('字符串')), 'notes 提示字符串已解析');
const r3 = normalize({ mode: 'solar', solar: '2024-02-04 16:26:53', sex: 'female' });
eq(r3.civil, mk(2024, 2, 4, 16, 26, 53), 'solar 字符串带秒可解析');
assert(r3.notes.some((n) => n.includes('16:26:53')), 'notes 回显公历时刻');

// —— 2. 农历转公历 ——
const r4 = normalize({
  mode: 'lunar', lunar: { y: 2023, m: 2, d: 25, isLeap: true, h: 16, mi: 28, s: 0 }, sex: 'female',
});
eq(r4.civil, mk(2023, 4, 15, 16, 28, 0), '农历闰二月廿五 16:28 → 公历 2023-04-15 16:28（T0016）');
assert(r4.notes.some((n) => n.includes('闰')), 'notes 标明闰月');
const r5 = normalize({ mode: 'lunar', lunar: { y: 2023, m: 2, d: 25, isLeap: false, h: 16, mi: 28 }, sex: 'female' });
eq(r5.civil, mk(2023, 3, 16, 16, 28, 0), '农历非闰二月廿五 → 公历 2023-03-16（T0017）');
const r6 = normalize({ mode: 'lunar', lunar: { y: 1989, m: 12, d: 5, h: 0 }, sex: 'male' });
eq(r6.civil, mk(1990, 1, 1, 0, 0, 0), '农历 1989 年腊月初五 → 公历 1990-01-01');
assert(!r6.notes.some((n) => n.includes('闰')), '非闰月不写闰字');

// —— 3. 参数透传 ——
const pass = normalize({
  mode: 'solar', solar: { y: 2023, m: 3, d: 16, h: 17, mi: 28 }, sex: 'female',
  lng: 103.85, tzOffsetMin: 480, truesolar: false, lateZi: true, jieqiSource: 'wz', rysl: 'sanmingtonghui',
  xiaoyunMode: 'full',
});
eq([pass.lng, pass.tzOffsetMin, pass.truesolar, pass.lateZi, pass.jieqiSource, pass.rysl, pass.xiaoyunMode],
  [103.85, 480, false, true, 'wz', 'sanmingtonghui', 'full'], 'lng/tz/truesolar/lateZi/jieqiSource/rysl/xiaoyunMode 原样透传');
assert(pass.notes.some((n) => n.includes('wz')), 'wz 源有 D3 提示');
assert(pass.notes.some((n) => n.includes('真太阳时已关闭')), 'truesolar=false 有说明');
assert(pass.notes.some((n) => n.includes('早晚子时')), 'lateZi=true 有 D4 说明');

// —— 4. 非法日期与越界 ——
throws(() => normalize({ mode: 'solar', solar: { y: 2023, m: 2, d: 30 }, sex: 'male' }), /E_INVALID_DATE/, '2/30 → E_INVALID_DATE');
throws(() => normalize({ mode: 'solar', solar: { y: 2023, m: 13, d: 1 }, sex: 'male' }), /E_INVALID_DATE/, '13 月 → E_INVALID_DATE');
throws(() => normalize({ mode: 'solar', solar: { y: 2023, m: 4, d: 31 }, sex: 'male' }), /E_INVALID_DATE/, '4/31 → E_INVALID_DATE');
throws(() => normalize({ mode: 'solar', solar: { y: 2023, m: 1, d: 1, h: 24 }, sex: 'male' }), /E_INVALID_DATE/, '24 时 → E_INVALID_DATE');
throws(() => normalize({ mode: 'solar', solar: { y: 2023, m: 1, d: 1, mi: 60 }, sex: 'male' }), /E_INVALID_DATE/, '60 分 → E_INVALID_DATE');
throws(() => normalize({ mode: 'solar', solar: 'not-a-date', sex: 'male' }), /E_INVALID_DATE/, '非法字符串 → E_INVALID_DATE');
throws(() => normalize({ mode: 'solar', solar: { y: 1899, m: 12, d: 31 }, sex: 'male' }), /E_OUT_OF_RANGE/, '1899-12-31 → E_OUT_OF_RANGE（要求 7）');
throws(() => normalize({ mode: 'solar', solar: { y: 2101, m: 1, d: 1 }, sex: 'male' }), /E_OUT_OF_RANGE/, '2101-01-01 → E_OUT_OF_RANGE');
throws(() => normalize({ mode: 'lunar', lunar: { y: 2023, m: 1, d: 1, isLeap: true }, sex: 'male' }), /E_INVALID_DATE/, '闰正月不存在 → E_INVALID_DATE');
throws(() => normalize({ mode: 'lunar', lunar: { y: 2023, m: 12, d: 31 }, sex: 'male' }), /E_INVALID_DATE/, '农历 12 月无 31 日 → E_INVALID_DATE');
throws(() => normalize({ mode: 'lunar', lunar: { y: 1898, m: 12, d: 1 }, sex: 'male' }), /E_OUT_OF_RANGE/, '农历 1898 → E_OUT_OF_RANGE');

// —— 5. 模式与枚举 ——
throws(() => normalize({ mode: 'pillars', pillars: {}, sex: 'male' }), /E_MODE_PILLARS/, 'mode=pillars 交由 anticipate.js，本模块拒绝');
throws(() => normalize({ mode: 'junk', solar: { y: 2023, m: 1, d: 1 }, sex: 'male' }), /E_BAD_MODE/, '未知 mode → E_BAD_MODE');
throws(() => normalize({ mode: 'solar', solar: { y: 2023, m: 1, d: 1 } }), /E_INVALID_SEX/, '缺 sex → E_INVALID_SEX');
throws(() => normalize({ mode: 'solar', solar: { y: 2023, m: 1, d: 1 }, sex: 'x' }), /E_INVALID_SEX/, 'sex 非 male/female → E_INVALID_SEX');
throws(() => normalize({ mode: 'solar', solar: { y: 2023, m: 1, d: 1 }, sex: 'male', jieqiSource: 'x' }), /E_INVALID_INPUT/, '未知 jieqiSource → E_INVALID_INPUT');
throws(() => normalize({ mode: 'solar', solar: { y: 2023, m: 1, d: 1 }, sex: 'male', rysl: 'x' }), /E_INVALID_INPUT/, '未知 rysl → E_INVALID_INPUT');
throws(() => normalize({ mode: 'solar', solar: { y: 2023, m: 1, d: 1 }, sex: 'male', xiaoyunMode: 'x' }), /E_INVALID_INPUT/, '非法 xiaoyunMode=\'x\' → E_INVALID_INPUT（HB-13，不静默降级）');
throws(() => normalize({ mode: 'solar', solar: { y: 2023, m: 1, d: 1 }, sex: 'male', lng: 200 }), /E_INVALID_INPUT/, 'lng 越界 → E_INVALID_INPUT');
throws(() => normalize({ mode: 'solar', solar: { y: 2023, m: 1, d: 1 }, sex: 'male', tzOffsetMin: 9999 }), /E_INVALID_INPUT/, 'tzOffsetMin 越界 → E_INVALID_INPUT');
throws(() => normalize(null), /E_INVALID_INPUT/, 'input 为空 → E_INVALID_INPUT');

// —— 6. 纯函数：不改输入 ——
const srcInput = { mode: 'solar', solar: { y: 1990, m: 1, d: 1, h: 0, mi: 0 }, sex: 'male', lng: 120.0 };
const snapshot = JSON.stringify(srcInput);
normalize(srcInput);
eq(JSON.stringify(srcInput), snapshot, 'normalize 不修改入参');
const again = normalize(srcInput);
eq(again.notes, normalize(srcInput).notes, '同一输入两次归一化 notes 完全一致（确定性）');

// —— 7. 白名单与默认值常量 ——
eq(SEX, ['male', 'female'], '性别白名单');
assert(RYSL.length === 6 && RYSL.includes('zipingzhenquan') && RYSL.includes('wanyuwu'), '人元司令 6 家白名单');
eq(XIAOYUN_MODES, ['child', 'full'], '小运口径白名单（HB-13）');
eq(DEFAULTS.xiaoyunMode, 'child', '小运默认 child');

done('src/input/normalize');
