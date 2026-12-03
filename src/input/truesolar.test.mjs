// 自测：src/input/truesolar.js（真太阳时修正）
// 运行：node src/input/truesolar.test.mjs   —— 全绿退出码 0
// 真值来自实机观测（tests/golden.json T0013/T0014/T0018/T0022 对应的 App 显示时刻）。
// 取整口径：经度差秒数、均时差秒数各自四舍五入到整秒后再相加（Math.round，-0.5 向 −∞）。
// 断言允许 ±3 秒容差（站点内部同表，但我们不能保证其浮点路径完全一致）。
import { assert, done } from '../util/assert.js';
import { toTrueSolar, eqTime, eqTimeSec, stdLngOf } from './truesolar.js';
import { mk, parse, fmt, epochSec } from '../util/moment.js';

const TZ = 480;
const TOL = 3;
const secDiff = (a, b) => Math.abs(epochSec(a) - epochSec(b));

// 分钟级构造，方便书写
const m = (str) => parse(str);

// 真太阳时断言：±3 秒
function near(label, got, expectStr) {
  const d = secDiff(got, parse(expectStr));
  assert(d <= TOL, `${label}: ${fmt(got)} 应≈ ${expectStr}（差 ${d}s ≤ ${TOL}s）`);
}

console.log('# 一、实机观测真值（±3s）');

// 1) 2024-02-04 16:28 @116.41 UTC+8 → 15:59:37
const r1 = toTrueSolar(m('2024-02-04 16:28'), { lng: 116.41, tzOffsetMin: TZ, truesolar: true });
near('T0013 2024-02-04 16:28 lng116.41', r1.trueSolar, '2024-02-04 15:59:37');

// 2) 2024-02-04 16:28 @103.85 UTC+8 → 15:09:23
const r2 = toTrueSolar(m('2024-02-04 16:28'), { lng: 103.85, tzOffsetMin: TZ, truesolar: true });
near('T0014 2024-02-04 16:28 lng103.85', r2.trueSolar, '2024-02-04 15:09:23');

// 3) 2023-03-16 16:28 @103.85 → 15:15:20
const r3 = toTrueSolar(m('2023-03-16 16:28'), { lng: 103.85, tzOffsetMin: TZ, truesolar: true });
near('2023-03-16 16:28 lng103.85', r3.trueSolar, '2023-03-16 15:15:20');

// 4) 2023-03-16 17:28 @103.85 → 16:15:20
const r4 = toTrueSolar(m('2023-03-16 17:28'), { lng: 103.85, tzOffsetMin: TZ, truesolar: true });
near('T0018 2023-03-16 17:28 lng103.85', r4.trueSolar, '2023-03-16 16:15:20');

console.log('# 二、steps / offsetSec / prov 结构');

assert(r1.steps.length === 2 && r1.steps[0].name === 'longitude' && r1.steps[1].name === 'eqtime',
  'steps 依次为 longitude、eqtime');
assert(r1.steps[0].deltaSec === -862, `116.41 经度差 = 4×(−3.59)min = −861.6s → 四舍五入 −862s（实际 ${r1.steps[0].deltaSec}）`);
assert(r1.steps[1].deltaSec === -841, `2-4 均时差 = 841×(−1) = −841s（实际 ${r1.steps[1].deltaSec}）`);
assert(r1.offsetSec === -1703 && r1.offsetSec === r1.steps[0].deltaSec + r1.steps[1].deltaSec,
  `offsetSec 为两段之和 −1703s（实际 ${r1.offsetSec}）`);
assert(Number.isInteger(r1.offsetSec) && Number.isInteger(r1.trueSolar.s),
  'offsetSec 与结果秒数均为整数（无浮点残留）');
assert(epochSec(r1.trueSolar) - epochSec(r1.civil) === r1.offsetSec,
  'trueSolar − civil 精确等于 offsetSec（逐秒一致）');
assert(r1.steps.every(s => s.prov && s.prov.rule && s.prov.source && s.prov.basis),
  '每个 step 都带 prov(rule/source/basis)（D10 出处强制）');
assert(r1.steps.every(s => s.prov.value === s.deltaSec),
  'prov 包装的就是该段的 deltaSec 值');

console.log('# 三、lng==std 站点特判（D9）');
const skip = toTrueSolar(m('2024-02-04 16:28'), { lng: 120.0, tzOffsetMin: TZ, truesolar: true });
assert(skip.trueSolar === skip.civil, 'lng=120.0 时 trueSolar 与 civil 同一引用（未修正）');
assert(skip.offsetSec === 0, 'lng=120.0 时 offsetSec = 0');
assert(skip.steps.length === 1 && skip.steps[0].name === 'skipped' && skip.steps[0].skipped === 'lng==std',
  'steps 里写明 skipped / skipped:"lng==std"');
assert(skip.steps[0].note === 'lng==std', 'skipped 步的 note 为 lng==std');
assert(toTrueSolar(m('2024-02-04 16:28'), { lng: stdLngOf(-300), tzOffsetMin: -300, truesolar: true })
  .steps[0].skipped === 'lng==std',
  '非 UTC+8 时同样按 tzOffsetMin/4 特判（UTC−5 → 经度 −75）');
assert(!toTrueSolar(m('2024-02-04 16:28'), { lng: 120.01, tzOffsetMin: TZ, truesolar: true })
  .steps.some(s => s.name === 'skipped'),
  'lng 严格不等（120.01）不跳过，正常修正');

console.log('# 四、truesolar=false 恒等');
const off = toTrueSolar(m('2024-02-04 16:28'), { lng: 103.85, tzOffsetMin: TZ, truesolar: false });
assert(off.trueSolar === off.civil && fmt(off.trueSolar) === '2024-02-04 16:28:00',
  'truesolar=false 原样返回（trueSolar === civil，16:28:00）');
assert(off.offsetSec === 0, 'truesolar=false 时 offsetSec = 0');
assert(!off.steps.some(s => s.name === 'longitude' || s.name === 'eqtime'),
  'truesolar=false 时不做经度/均时差，无对应 step');

console.log('# 五、跨日 / 跨月：均时差查表用「经度修正后」的月-日');
// 2023-03-17 00:05 @103.85：先 −3876s → 03-16 23:00:24，再按 3-16 的 −484s → 03-16 22:52:20
const crossDay = toTrueSolar(m('2023-03-17 00:05'), { lng: 103.85, tzOffsetMin: TZ, truesolar: true });
assert(crossDay.steps[1].deltaSec === -484, `跨日后应查 3-16 而非 3-17（−484s，实际 ${crossDay.steps[1].deltaSec}）`);
near('跨日 2023-03-17 00:05 lng103.85', crossDay.trueSolar, '2023-03-16 22:52:20');

// 2023-03-01 00:10 @103.85：先 −3876s → 02-28 23:05:24，再按 2-28 的 −741s → 02-28 22:53:03
const crossMonth = toTrueSolar(m('2023-03-01 00:10'), { lng: 103.85, tzOffsetMin: TZ, truesolar: true });
assert(crossMonth.steps[1].deltaSec === -741, `跨月后应查 2-28（−741s，实际 ${crossMonth.steps[1].deltaSec}）`);
near('跨月 2023-03-01 00:10 lng103.85', crossMonth.trueSolar, '2023-02-28 22:53:03');

console.log('# 六、东经与无参默认值');
// 2024-02-04 16:28 @151.2（悉尼）UTC+8：+124.8min=+7488s → 18:32:48，再 −841s → 18:18:47
const east = toTrueSolar(m('2024-02-04 16:28'), { lng: 151.2, tzOffsetMin: TZ, truesolar: true });
assert(east.steps[0].deltaSec === 7488, `东经 151.2 → +7488s（实际 ${east.steps[0].deltaSec}）`);
near('东经 151.2 lng', east.trueSolar, '2024-02-04 18:18:47');
assert(east.offsetSec > 0 && east.trueSolar.y === 2024 && east.trueSolar.d === 4, '东经为正偏移，日期不变');

// truesolar 缺省视为 true（CONTRACT §2 默认 true）
const noFlag = toTrueSolar(m('2024-02-04 16:28'), { lng: 103.85, tzOffsetMin: TZ });
assert(noFlag.offsetSec === -4717, `truesolar 缺省按 true 处理（offsetSec −4717，实际 ${noFlag.offsetSec}）`);
near('truesolar 缺省', noFlag.trueSolar, '2024-02-04 15:09:23');

console.log('# 七、均时差表本身');
const e316 = eqTime(m('2023-03-16'));
assert(e316.key === '3-16' && e316.sec === 484 && e316.sign === -1 && e316.signedSec === -484,
  '3-16 表项 484s×(−1) = −484s');
assert(eqTimeSec(m('2023-11-03')) === 985, `11-3 表项 985s×(+1) = +985s（实际 ${eqTimeSec(m('2023-11-03'))}）`);
assert(eqTimeSec(m('2024-02-29')) === -728, '闰日 2-29 有独立表项（−728s）');
let threw = false;
try { eqTime(mk(2024, 2, 30, 0, 0, 0)); } catch (e) { threw = /^E_EQTIME_MISSING/.test(e.message); }
assert(threw, '不存在的 2-30 抛 E_EQTIME_MISSING（不外推、不猜值）');

console.log('# 八、异常入参');
threw = false;
try { toTrueSolar({ y: 2024 }, { lng: 120, tzOffsetMin: TZ }); } catch (e) { threw = e.message.startsWith('E_INVALID_MOMENT'); }
assert(threw, '缺少 m/d 的墙钟抛 E_INVALID_MOMENT');
threw = false;
try { toTrueSolar(m('2024-02-04 16:28'), { lng: 'abc', tzOffsetMin: TZ }); } catch (e) { threw = e.message.startsWith('E_INVALID_LNG'); }
assert(threw, 'lng 非数值抛 E_INVALID_LNG');

console.log('# 九、纯函数：不改动入参');
const original = m('2024-02-04 16:28');
const snapshot = JSON.stringify(original);
toTrueSolar(original, { lng: 116.41, tzOffsetMin: TZ, truesolar: true });
assert(JSON.stringify(original) === snapshot, '入参 civil 未被修改（纯函数）');

done('truesolar');
