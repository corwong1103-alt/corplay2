// src/core/pillars.test.mjs —— 四柱定盘自测（node src/core/pillars.test.mjs）
//
// 覆盖：8 条派发用例（黄金集 T0007/T0002/T0021/T0020/T0008/T0005 等）+ 契约形状 + 日界 + 节气定位
//       + 真太阳时（D2）+ 分钟粒度（D1）+ 双节气源（D3）+ 出处（D10）+ 异常 + 确定性 + 铁律静态扫描。
//
// 关于「23:00–24:00 时干」两端口径（本模块唯一需要裁决的地方，详见 src/core/pillars.js 文件头）：
//   ① 站点口径（默认）：夜子时时干取「子初换日」的次日日干起五鼠遁 → 黄金集 T0021 = 癸酉日甲子时；
//   ② 契约字面口径（hourStemFrom:'dayPillar'）：夜子时时干取日柱之干 → 1990-01-01 23:00 丙寅日戊子时。
//   这两条断言在本文件里都会跑，故两组期望值都能被验证；默认取 ①（对齐站点 20/20）。
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parse, fmt } from '../util/moment.js';
import { toTrueSolar } from '../input/truesolar.js';
import { isProv } from '../util/prov.js';
import { assert, eq, done } from '../util/assert.js';
import { buildPillars, hourZhiOf } from './pillars.js';

const SRC = fileURLToPath(new URL('./pillars.js', import.meta.url));

// 便捷封装：civil 字符串 → toTrueSolar 修正 → buildPillars
function cast(solarStr, o = {}) {
  const lng = o.lng == null ? 120 : o.lng;
  const tz = o.tz == null ? 480 : o.tz;
  const civil = parse(solarStr);
  const ts = toTrueSolar(civil, { lng, tzOffsetMin: tz, truesolar: o.truesolar !== false });
  const r = buildPillars({
    civil,
    trueSolar: ts.trueSolar,
    sex: o.sex == null ? 'male' : o.sex,
    lateZi: o.lateZi === true,
    jieqiSource: o.source == null ? 'lunar-js' : o.source,
    tzOffsetMin: tz,
    lng,
    hourStemFrom: o.hourStemFrom,
  });
  return { r, gz: r.pillars.map((p) => p.gz).join('/'), ts };
}

const throws = (fn, re, msg) => {
  let err = null;
  try { fn(); } catch (e) { err = e; }
  assert(!!err && re.test(String(err.message)), msg + (err ? '' : '（未抛错）'));
};

console.log('— 派发用例 1–8 —');

// 1) 1990-01-01 00:00 lng120
{
  const { gz } = cast('1990-01-01 00:00');
  eq(gz, '己巳/丙子/丙寅/戊子', '1) 1990-01-01 00:00 lng120 = 己巳/丙子/丙寅/戊子');
}
// 2) 1990-01-01 23:00 lateZi=false（日柱进次日）
{
  const { gz } = cast('1990-01-01 23:00', { lateZi: false });
  eq(gz, '己巳/丙子/丁卯/庚子', '2) 1990-01-01 23:00 lateZi=false = 己巳/丙子/丁卯/庚子');
}
// 3) 1990-01-01 23:00 lateZi=true：当日日柱丙寅
{
  const site = cast('1990-01-01 23:00', { lateZi: true });
  const literal = cast('1990-01-01 23:00', { lateZi: true, hourStemFrom: 'dayPillar' });
  eq(site.r.pillars[2].gz, '丙寅', '3a) lateZi=true 时 23:00–24:00 用当日日柱（丙寅，不前进）');
  eq(site.r.pillars[3].zhi, '子', '3b) lateZi=true 时 23:00–24:00 时支仍为子');
  eq(literal.gz, '己巳/丙子/丙寅/戊子', '3c) 契约字面口径（hourStemFrom=dayPillar）：丙日 子时 = 戊子');
  eq(site.gz, '己巳/丙子/丙寅/庚子', '3d) 站点口径（默认）：夜子时按次日丁卯起五鼠遁 = 庚子（见 T0021）');
}
// 4) 2023-03-16 15:15:20 lng120
{
  const { gz } = cast('2023-03-16 15:15:20');
  eq(gz, '癸卯/乙卯/癸酉/庚申', '4) 2023-03-16 15:15:20 lng120 = 癸卯/乙卯/癸酉/庚申');
}
// 5) 2023-03-16 23:28 lateZi=false
{
  const { gz } = cast('2023-03-16 23:28', { lateZi: false });
  eq(gz, '癸卯/乙卯/甲戌/甲子', '5) 2023-03-16 23:28 lateZi=false = 癸卯/乙卯/甲戌/甲子');
}
// 6) 2023-03-16 23:28 lateZi=true
{
  const site = cast('2023-03-16 23:28', { lateZi: true });
  const literal = cast('2023-03-16 23:28', { lateZi: true, hourStemFrom: 'dayPillar' });
  eq(site.gz, '癸卯/乙卯/癸酉/甲子', '6) 2023-03-16 23:28 lateZi=true = 癸卯/乙卯/癸酉/甲子');
  eq(site.gz, '癸卯/乙卯/癸酉/甲子', '6=黄金集 T0021 逐字一致（站点口径）');
  eq(literal.gz, '癸卯/乙卯/癸酉/壬子', '6b) 若按日柱癸起五鼠遁则是壬子——两种口径在此处分叉，故默认取站点口径');
}
// 7) 2024-02-04 立春夹逼：lunar-js 16:27:07 vs wz 16:26:53（D1 分钟粒度 + D3 双源）
{
  const a = cast('2024-02-04 16:25');
  eq(a.gz, '癸卯/乙丑/戊戌/庚申', '7a) 2024-02-04 16:25 = 癸卯/乙丑/戊戌/庚申');
  const b = cast('2024-02-04 16:26');
  eq(b.gz, '癸卯/乙丑/戊戌/庚申', '7b) 2024-02-04 16:26 lunar-js 源 = 癸卯/乙丑（已知 D3 口径差：表内立春 16:27:07）');
  const c = cast('2024-02-04 16:26', { source: 'wz' });
  eq(c.gz, '甲辰/丙寅/戊戌/庚申', '7c) 2024-02-04 16:26 wz 源 = 甲辰/丙寅（覆盖立春 16:26:53）');
  const d = cast('2024-02-04 16:27');
  eq(d.gz, '甲辰/丙寅/戊戌/庚申', '7d) 2024-02-04 16:27 lunar-js 源 = 甲辰/丙寅（分钟相等即入节后，D1）');
  eq(b.r.meta.lichunPassed, false, '7e) 16:26 lunar-js 未过立春（meta.lichunPassed=false）');
  eq(c.r.meta.lichunPassed, true, '7f) 16:26 wz 已过立春（分钟相等算入节后）');
}
// 8) 2023-04-15 15:23:51 lng120
{
  const { gz } = cast('2023-04-15 15:23:51');
  eq(gz, '癸卯/丙辰/癸卯/庚申', '8) 2023-04-15 15:23:51 lng120 = 癸卯/丙辰/癸卯/庚申');
}

console.log('\n— 契约形状 / 日界 / 节气 —');

// 形状：4 柱、pos 顺序、gan/zhi 与 gz 自洽
{
  const { r } = cast('1990-01-01 00:00');
  eq(r.pillars.length, 4, 'pillars 恒为 4 柱');
  eq(r.pillars.map((p) => p.pos), ['year', 'month', 'day', 'hour'], 'pillars 顺序 = 年/月/日/时');
  eq(Object.keys(r.pillars[0]).sort(), ['gan', 'gz', 'pos', 'zhi'], 'pillar 字段严格为 {pos,gz,gan,zhi}');
  assert(r.pillars.every((p) => p.gz === p.gan + p.zhi), '每柱 gz === gan + zhi');
}
// 日界：applied 只在 23:00–24:00 命中
{
  const day = cast('1990-01-01 22:59').r.dayBoundary;
  eq([day.lateZi, day.applied], [false, false], '22:59 不落在子时特区：dayBoundary.applied=false');
  const late = cast('1990-01-01 23:00', { lateZi: false }).r.dayBoundary;
  eq([late.lateZi, late.applied], [false, true], '23:00 lateZi=false：applied=true（日柱进次日）');
  const zz = cast('1990-01-01 23:00', { lateZi: true }).r.dayBoundary;
  eq([zz.lateZi, zz.applied], [true, true], '23:00 lateZi=true：applied=true（日柱不变）');
  assert(typeof zz.note === 'string' && zz.note.length > 20, 'dayBoundary.note 是说明性非空字符串');
  eq(cast('1990-01-02 00:00').gz, '己巳/丙子/丁卯/庚子', '边界对照：1990-01-02 00:00 与 1990-01-01 23:00 同为丁卯/庚子（T0004 vs T0002）');
  eq(cast('1990-01-01 22:59').gz, '己巳/丙子/丙寅/己亥', '边界对照：22:59 仍属当日亥时（T0003）');
}
// 节气上下文：prev/next 为前后最近的节气（含中气）
{
  const { r } = cast('1990-01-01 00:00');
  eq(r.jieqi.prev.name, '冬至', 'jieqi.prev = 冬至（1989-12-22，最近节气；定月支的「节」是更早的大雪）');
  eq(fmt(r.jieqi.prev.at), '1989-12-22 05:22:00', 'jieqi.prev.at 与节气表逐秒一致');
  eq(r.jieqi.next.name, '小寒', 'jieqi.next = 小寒（1990-01-05，下一个节气＝「节」，换丑月）');
  eq(fmt(r.jieqi.next.at), '1990-01-05 22:33:14', 'jieqi.next.at 与节气表逐秒一致');
  eq(typeof r.jieqi.prev.idx, 'number', 'jieqi.prev.idx 为节气表内序号（供上游排序/定位）');
}
// 分钟粒度（D1）：小寒 1990-01-05 22:33:14 —— 22:33 已算入节后（丑月），22:32 仍是子月
{
  const after = cast('1990-01-05 22:33');
  const before = cast('1990-01-05 22:32');
  eq(after.r.pillars[1].gz, '丁丑', 'D1：22:33 对小寒 22:33:14 判入节后 → 丑月丁丑（分钟相等即入节后）');
  eq(before.r.pillars[1].gz, '丙子', 'D1：22:32 仍在子月 → 丙子');
  eq(after.r.pillars[0].gz, '己巳', 'D1：小寒不换年，年柱仍为己巳（立春才换年）');
}

console.log('\n— 真太阳时（D2 / D9）—');

// D2：拿真太阳时墙钟去比节气墙钟（北京 16:28 → 真太阳约 15:59 → 仍属小寒，癸卯/乙丑）
{
  const { gz, ts } = cast('2024-02-04 16:28', { lng: 116.41 });
  assert(ts.trueSolar.h === 15, `D2：lng=116.41 时真太阳时落在 15 点档（实际 ${fmt(ts.trueSolar)}）`);
  eq(gz, '癸卯/乙丑/戊戌/庚申', 'D2：2024-02-04 16:28 lng116.41 → 癸卯/乙丑（按真太阳时比节气，非绝对时刻）');
}
// 时支随时框走：同一民用墙钟，truesolar 开/关得申/酉（黄金集 T0018/T0019 口径）
{
  eq(cast('2023-03-16 17:28', { lng: 103.85, truesolar: true }).gz, '癸卯/乙卯/癸酉/庚申', 'truesolar=true（真太阳约 16:14）→ 申时庚申');
  eq(cast('2023-03-16 17:28', { lng: 103.85, truesolar: false }).gz, '癸卯/乙卯/癸酉/辛酉', 'truesolar=false（民用 17:28）→ 酉时辛酉');
}
// D9：经度等于标准子午线时整段跳过修正，并在 caveats 写明
{
  // 调用方路径：显式用 toTrueSolar 修正后再传入（集成者就是这么做的）
  const { r } = cast('1990-01-01 00:00', { lng: 120 });
  eq(r.meta.offsetSec, 0, 'D9：lng=120 且 tz=480 时偏移 0（站点特判跳过修正）');
  assert(r.caveats.some((c) => c.includes('D9') && c.includes('120')), 'D9：调用方路径下 caveats 也写明「经度=标准子午线，跳过真太阳时修正」');
  // 自算路径：只给 civil + lng，模块自己调上游 truesolar 并转述跳过原因
  const auto = buildPillars({ civil: parse('1990-01-01 00:00'), lng: 120, tzOffsetMin: 480, jieqiSource: 'lunar-js' });
  eq(auto.meta.offsetSec, 0, 'D9：自算路径 lng=120 偏移 0');
  assert(auto.caveats.some((c) => c.includes('D9') && c.includes('跳过')), 'D9：自算路径 caveats 转述「跳过真太阳时修正」');
  assert(auto.pillars.map((p) => p.gz).join('/') === '己巳/丙子/丙寅/戊子', 'D9：跳过修正后四柱不变（己巳/丙子/丙寅/戊子）');
}
// 未给 trueSolar 且未给 lng：回落 civil，并在 caveats 说明（不臆造修正量）
{
  const civil = parse('1990-01-01 00:00');
  const r = buildPillars({ civil, sex: 'male', lateZi: false, jieqiSource: 'lunar-js', tzOffsetMin: 480 });
  eq(r.pillars.map((p) => p.gz).join('/'), '己巳/丙子/丙寅/戊子', '缺 trueSolar/lng 时回落 civil，四柱与正经路径一致');
  assert(r.caveats.some((c) => c.includes('未提供 trueSolar')), '缺 trueSolar/lng 时 caveats 注明回落原因');
  assert(r.meta.frameFrom === 'fallback', 'meta.frameFrom=fallback 可审计');
}
// 给了 lng 就自动调上游 truesolar 自算（frameFrom=computed）
{
  const civil = parse('2024-02-04 16:28');
  const r = buildPillars({ civil, lng: 116.41, tzOffsetMin: 480, jieqiSource: 'lunar-js' });
  eq(r.meta.frameFrom, 'computed', '给 lng 未给 trueSolar：自算真太阳时（frameFrom=computed）');
  eq(r.pillars.map((p) => p.gz).join('/'), '癸卯/乙丑/戊戌/庚申', '自算路径与显式传 trueSolar 结果一致');
}

console.log('\n— 出处（D10）/ caveats —');

{
  const { r } = cast('1990-01-01 23:00', { lateZi: false });
  for (const k of ['year', 'month', 'day', 'hour', 'jieqi', 'dayBoundary']) {
    assert(isProv(r.prov[k]), `prov.${k} 是 prov() 包装（含 rule/source/basis）`);
    assert(!!r.prov[k].rule && !!r.prov[k].source, `prov.${k}.rule / .source 非空`);
  }
  eq(r.prov.year.value, '己巳', 'prov.year.value = 己巳（与 pillars[0].gz 一致）');
  eq(r.prov.day.value, '丁卯', 'prov.day.value = 丁卯（lateZi=false 进次日）');
  eq(r.prov.hour.value, '庚子', 'prov.hour.value = 庚子');
  assert(r.prov.hour.basis.includes('次日') || r.prov.hour.basis.includes('日柱'), 'prov.hour.basis 写明时干起算依据');
}
{
  const { r } = cast('2023-03-16 15:15:20');
  assert(Array.isArray(r.caveats) && r.caveats.length >= 5, `caveats 至少 5 条（实际 ${r.caveats.length}）`);
  assert(r.caveats.every((c) => typeof c === 'string' && c.trim().length > 0), 'caveats 全是非空字符串');
  assert(r.caveats.some((c) => c.startsWith('D1')), 'caveats 含 D1 分钟粒度口径说明');
  assert(r.caveats.some((c) => c.startsWith('D2')), 'caveats 含 D2 真太阳时墙钟口径说明');
  assert(r.caveats.some((c) => c.includes('D3')), 'caveats 含 D3 节气源口径差说明');
  assert(r.caveats.some((c) => c.includes('立春')), 'caveats 含年柱立春判定依据');
  const wz = cast('2023-03-16 15:15:20', { source: 'wz' }).r;
  assert(wz.caveats.some((c) => c.includes('wz')), 'wz 源的 caveats 写明覆盖范围');
}

console.log('\n— 时支换算 —');
{
  eq(hourZhiOf({ y: 2023, m: 3, d: 16, h: 23, mi: 0, s: 0 }), '子', '23:00 → 子');
  eq(hourZhiOf({ y: 2023, m: 3, d: 16, h: 0, mi: 30, s: 0 }), '子', '00:30 → 子');
  eq(hourZhiOf({ y: 2023, m: 3, d: 16, h: 1, mi: 0, s: 0 }), '丑', '01:00 → 丑');
  eq(hourZhiOf({ y: 2023, m: 3, d: 16, h: 15, mi: 15, s: 0 }), '申', '15:15 → 申');
  eq(hourZhiOf({ y: 2023, m: 3, d: 16, h: 22, mi: 59, s: 0 }), '亥', '22:59 → 亥');
}

console.log('\n— 异常输入 —');
{
  throws(() => buildPillars({}), /E_INVALID_MOMENT/, '缺 civil 抛 E_INVALID_MOMENT');
  throws(() => buildPillars({ civil: { y: 2024, m: 2, d: 30, h: 0, mi: 0, s: 0 } }), /E_INVALID_DATE/, '2/30 非法日期抛 E_INVALID_DATE');
  throws(() => buildPillars({ civil: parse('1990-01-01 00:00'), sex: 'x' }), /E_INVALID_SEX/, 'sex 非 male/female 抛 E_INVALID_SEX');
  throws(() => buildPillars({ civil: parse('1990-01-01 00:00'), lateZi: 'yes' }), /E_INVALID_INPUT/, 'lateZi 非布尔抛 E_INVALID_INPUT');
  throws(() => buildPillars({ civil: parse('1990-01-01 00:00'), jieqiSource: 'nope' }), /E_BAD_SOURCE/, '未知节气源抛 E_BAD_SOURCE');
  throws(() => buildPillars({ civil: parse('1990-01-01 00:00'), hourStemFrom: 'x' }), /E_INVALID_INPUT/, '未知时干口径抛 E_INVALID_INPUT');
  throws(() => buildPillars({ civil: { y: 1990, m: 1, d: 1, h: 24, mi: 0, s: 0 } }), /E_INVALID_DATE/, 'h=24 越界抛 E_INVALID_DATE');
}

console.log('\n— 确定性与铁律 —');
{
  const a = JSON.stringify(cast('1990-01-01 23:00', { lateZi: false }).r);
  const b = JSON.stringify(cast('1990-01-01 23:00', { lateZi: false }).r);
  assert(a === b, '同一输入两次调用结果逐字节相同（确定性）');

  const src = fs.readFileSync(SRC, 'utf8');
  // 剥离行注释后再扫，避免把「禁用清单」注释本身当成违规
  const code = src.split('\n').map((l) => l.replace(/\/\/.*$/, '')).join('\n');
  assert(!/Date\.now\s*\(/.test(code), '铁律：模块源码不含 Date.now()');
  assert(!/new Date\s*\(\s*\)/.test(code), '铁律：模块源码不含无参 new Date()');
  assert(!/Math\.random\s*\(/.test(code), '铁律：模块源码不含 Math.random()');
  assert(!/toLocaleString|toLocaleDateString|Intl\./.test(code), '铁律：模块源码不含 toLocale*（依赖时区）');
  assert(!/\bfetch\s*\(|node:https?|node:net|require\s*\(/.test(code), '铁律：模块源码无 fetch/http/net/require');
  const imports = [...src.matchAll(/from\s+'([^']+)'/g)].map((m) => m[1]);
  assert(imports.length > 0 && imports.every((p) => p.startsWith('../')), '铁律：只 import 本仓相对路径模块（零第三方依赖）');
  assert(imports.every((p) => !/cal\/lunar|vendor\//.test(p)), '模块不依赖 vendor/lunar.js（节气只读 data/jieqi 表）');
}

done('pillars');
