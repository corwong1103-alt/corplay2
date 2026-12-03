// 验收跑批：黄金集 / 边界集。
//
// 用法：
//   node tests/run.js                        默认 lunar-js 口径 + tests/golden.json
//   node tests/run.js --source wz            对齐问真站点口径（D3）
//   node tests/run.js --only T0005           只跑一条
//   node tests/run.js --file tests/edge.json 边界集（E01–E12）
//   node tests/run.js --json                 机器可读结果（给 EVIDENCE / CI 用）
//
// 断言能力（golden.json 用到的只是第一项，其余为边界集扩展，均为可选字段）：
//   expect.pillars         '年/月/日/时' 四柱字符串（四柱主断言）
//   expectError            期望抛错，值为错误码或消息子串（如 'E_INVALID_DATE'）
//   expect.trueSolar       真太阳时墙钟 'YYYY-MM-DD HH:mm'（可带秒）
//   expect.offsetSec       真太阳时总偏移秒数
//   expect.lngSkip         'lng==std'：验证 D9 特判（steps 里有 skipped 标记）
//   expect.applied         dayBoundary.applied（23:00–24:00 是否命中）
//   expect.direction       chart.yun.direction（'forward' | 'backward'）
//   expect.samePillarsAs   四柱与另一条用例相同（用例 id）
//   expect.directionOppositeOf 大运方向与另一条用例相反（用例 id）
//   expect.dayDelta        { from:'E11a', delta:1 }：日柱序号相对另一条用例的位移
//   expect.warningLike      meta.warnings 里必须出现该子串（证明降级不是静默的）
//   expect.caveatLike       meta.caveats 里必须出现该子串
//   expect.noWarnings      true：meta.warnings 必须为空
//
// 设计要点：两遍执行。第一遍把全部用例算出来（chart/err），第二遍做断言 ——
// 这样「男女同刻四柱相同」「相邻两天日柱差一位」这类跨用例断言才能成立。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cast } from '../src/index.js';
import { fmt } from '../src/util/moment.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i > -1 ? args[i + 1] : d; };
const source = opt('source', 'lunar-js');
const only = opt('only', null);
const file = opt('file', 'tests/golden.json');
const asJson = args.includes('--json');

const set = JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'));
const cases = (set.cases || []).filter((c) => !only || c.id === only);

const pillarsOf = (chart) => chart.pillars.map((p) => p.gz).join('/');
const fmtMoment = (t) => (t ? fmt(t) : null);
// 'YYYY-MM-DD HH:mm' / 'YYYY-MM-DD HH:mm:ss' 都接受：只比较给到的长度
const momentMatches = (actual, expected) => {
  if (!actual) return false;
  const a = fmt(actual).slice(0, expected.length);
  return a === expected;
};

// ── 第一遍：计算 ────────────────────────────────────────────────────────────
const runs = new Map();
for (const c of cases) {
  const input = {
    mode: c.mode, solar: c.solar, lunar: c.lunar, pillars: c.pillars,
    sex: c.sex, lng: c.lng, tzOffsetMin: c.tzOffsetMin,
    truesolar: c.truesolar, lateZi: c.lateZi,
    jieqiSource: c.jieqiSource || source, rysl: c.rysl || 'zipingzhenquan', refYear: 2026,
  };
  let chart = null;
  let err = null;
  try {
    chart = cast(input);
  } catch (e) {
    err = e && e.message ? e.message : String(e);
  }
  runs.set(c.id, { chart, err, got: chart ? pillarsOf(chart) : 'ERROR' });
}

// ── 第二遍：断言 ────────────────────────────────────────────────────────────
// 返回 [{ label, ok, expect, got }]；label 用于失败时定位是哪条子断言。
function evaluate(c, r) {
  const checks = [];
  const push = (label, ok, exp, got) => checks.push({ label, ok: !!ok, expect: exp, got: got == null ? null : String(got) });

  if (c.expectError) {
    push('错误码', r.err && r.err.includes(c.expectError), c.expectError, r.err || '（未抛错）');
    return checks;
  }

  if (r.err) {
    push('不抛错', false, 'no throw', r.err);
    return checks;
  }

  const x = c.expect || {};
  if (x.pillars != null) push('四柱', r.got === x.pillars, x.pillars, r.got);
  if (x.trueSolar != null) {
    let actual = null;
    try { actual = fmtMoment(r.chart.resolved.trueSolar); } catch (e) { actual = null; }
    push('真太阳时', momentMatches(r.chart.resolved.trueSolar, x.trueSolar), x.trueSolar, actual);
  }
  if (x.offsetSec != null) {
    push('真太阳时偏移', r.chart.resolved.offsetSec === x.offsetSec, x.offsetSec, r.chart.resolved.offsetSec);
  }
  if (x.lngSkip != null) {
    const hit = (r.chart.resolved.steps || []).some((s) => s && s.skipped === x.lngSkip);
    push('D9 特判', hit, `steps[].skipped=${x.lngSkip}`, hit ? '命中' : '未命中');
  }
  if (x.applied != null) {
    const db = r.chart.resolved.dayBoundary || {};
    push('日界命中', db.applied === x.applied, x.applied, db.applied);
  }
  if (x.direction != null) {
    const d = r.chart.yun && r.chart.yun.direction;
    push('大运方向', d === x.direction, x.direction, d || '（yun 缺失）');
  }
  if (x.samePillarsAs != null) {
    const other = runs.get(x.samePillarsAs);
    const og = other && !other.err ? other.got : null;
    push('四柱与 ' + x.samePillarsAs + ' 相同', og != null && r.got === og, og, r.got);
  }
  if (x.directionOppositeOf != null) {
    const other = runs.get(x.directionOppositeOf);
    const od = other && other.chart && other.chart.yun ? other.chart.yun.direction : null;
    const d = r.chart.yun && r.chart.yun.direction;
    push('大运方向与 ' + x.directionOppositeOf + ' 相反', d != null && od != null && d !== od, od ? 'not ' + od : null, d);
  }
  if (x.warningLike != null) {
    const ws = (r.chart.meta && r.chart.meta.warnings) || [];
    push('降级警告', ws.some((w) => String(w).includes(x.warningLike)), `含「${x.warningLike}」`, ws.join(' | ') || '（无警告）');
  }
  if (x.caveatLike != null) {
    const cs = (r.chart.meta && r.chart.meta.caveats) || [];
    push('口径说明', cs.some((w) => String(w).includes(x.caveatLike)), `含「${x.caveatLike}」`, cs.length + ' 条');
  }
  if (x.noWarnings === true) {
    const ws = (r.chart.meta && r.chart.meta.warnings) || [];
    push('无降级警告', ws.length === 0, 0, ws.length);
  }
  if (x.dayDelta != null) {
    const other = runs.get(x.dayDelta.from);
    const oi = other && other.chart ? gzDayIndex(other.chart) : null;
    const mi = gzDayIndex(r.chart);
    const want = x.dayDelta.delta;
    push(`日柱相对 ${x.dayDelta.from} 位移 ${want}`, oi != null && mi != null && mi - oi === want, want, mi != null && oi != null ? mi - oi : null);
  }
  return checks;
}

// 日柱 0..59 序号（只读 chart，不碰引擎内部）
function gzDayIndex(chart) {
  const day = chart.pillars.find((p) => p.pos === 'day');
  if (!day) return null;
  const GAN = '甲乙丙丁戊己庚辛壬癸';
  const ZHI = '子丑寅卯辰巳午未申酉戌亥';
  const g = GAN.indexOf(day.gan);
  const z = ZHI.indexOf(day.zhi);
  if (g < 0 || z < 0) return null;
  for (let i = 0; i < 60; i++) if (i % 10 === g && i % 12 === z) return i;
  return null;
}

const rows = [];
let pass = 0;
let fail = 0;
let assertions = 0;
for (const c of cases) {
  const r = runs.get(c.id);
  const checks = evaluate(c, r);
  const ok = checks.length > 0 && checks.every((k) => k.ok);
  assertions += checks.length;
  ok ? pass++ : fail++;
  rows.push({
    id: c.id,
    note: c.note || null,
    expect: c.expectError ? 'ERROR ' + c.expectError : (c.expect && c.expect.pillars) || '（跨用例断言）',
    got: r.err ? 'ERROR ' + r.err : r.got,
    ok,
    err: r.err,
    checks,
    caveats: r.chart && r.chart.meta && r.chart.meta.caveats,
    warnings: r.chart && r.chart.meta && r.chart.meta.warnings,
  });
}

if (asJson) {
  console.log(JSON.stringify({
    source, file, name: set.meta && set.meta.name, pass, fail, assertions, rows,
  }, null, 2));
  process.exit(fail ? 1 : 0);
}

console.log(`口径 source=${source}  file=${file}  ${set.meta && set.meta.name ? '· ' + set.meta.name : ''}`);
console.log('─'.repeat(78));
for (const r of rows) {
  const flag = r.ok ? '✅' : '❌';
  const head = `${flag} ${r.id.padEnd(6)} 期望 ${r.expect}`;
  console.log(r.ok ? head : `${head}  实际 ${r.got}`);
  if (r.note) console.log(`        · ${r.note}`);
  if (!r.ok) {
    for (const k of r.checks.filter((x) => !x.ok)) {
      console.log(`        ✗ ${k.label}：期望 ${k.expect}，实际 ${k.got}`);
    }
    if (r.caveats && r.caveats.length) r.caveats.slice(0, 4).forEach((x) => console.log(`         说明: ${x}`));
    if (r.warnings && r.warnings.length) r.warnings.forEach((x) => console.log(`         警告: ${x}`));
  }
}
console.log('─'.repeat(78));
console.log(`${pass}/${rows.length} 用例通过（${assertions} 条断言）${fail ? `，${fail} 失败` : ''}`);
if (fail) {
  if (/golden/.test(file)) {
    console.log('\n提示：若仅 T0005/T0010 失败，属 D3 已知口径差（lunar-js 立春 16:27:07）；用 --source wz 复核。');
  }
  process.exit(1);
}
