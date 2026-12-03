// tests/bench.js —— 200 例批量计时 + 冷启动计时（零依赖、确定性）
//
// 用法：
//   node tests/bench.js            人读报表
//   node tests/bench.js --json     机器可读（给 docs/EVIDENCE.md / CI）
//   node tests/bench.js --n 500    改批量例数（默认 200）
//
// 时间来源：只用 process.hrtime.bigint() 与 process.uptime()（单调时钟），
// **不用 Date.now()**、**不用 Math.random()**（用例由固定种子的 xorshift32 生成，
// 同一个 node 版本上任意两次跑出的用例集与柱分布完全一致）。
//
// 冷启动口径（三档，别混着比）：
//   · 冷启动 total      process.uptime() 在模块顶层读一次：含 node 自身启动 + 本文件与
//                      src/index.js 整张 ESM 图加载。这是「用户敲一条命令到看到第一行输出」
//                      里**排除了 CLI 参数解析**的部分。
//   · 引擎冷加载        用 `import('./src/index.js?cold=1')` 击穿模块缓存再加载一遍，
//                      隔离出「引擎代码图」本身的装载成本（不含 node 启动）。
//   · 首次 cast         首次排盘要读 data/jieqi/*.json 并构建 201 年节气索引与规则表，
//                      这一项才是「冷路径」的真实成本。
//
// 报数字的纪律：单位 ms，保留 2 位小数；同时给 min / p50 / p95 / max，不只给平均值。
import { cast } from '../src/index.js';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const T0_MS = process.uptime() * 1000;   // 模块图已加载完：含 node 启动
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i > -1 ? args[i + 1] : d; };
const N = Math.max(1, Number(opt('n', 200)) | 0);
const asJson = args.includes('--json');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const nowMs = () => Number(process.hrtime.bigint()) / 1e6;
const ms = (v) => Math.round(v * 100) / 100;

// ── 确定性用例生成（xorshift32，固定种子）──────────────────────────────────
let seed = 0x9e3779b9;
function rnd() {
  seed ^= seed << 13; seed >>>= 0;
  seed ^= seed >>> 17;
  seed ^= seed << 5; seed >>>= 0;
  return seed / 4294967296;
}
const pick = (arr) => arr[Math.floor(rnd() * arr.length) % arr.length];
const int = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));

const LONGS = [120.0, 116.41, 103.85, 121.47, 113.26, 126.53, 108.94];
const WOMEN = ['male', 'female'];

function makeCase(i) {
  // 覆盖 1901–2099（避开表头 1900-01-01..01-05 与表尾 2100-12-22 之后的边界降级，
  // 边界行为由 tests/edge.json 专测）
  const y = int(1901, 2099);
  const m = int(1, 12);
  const d = int(1, 28);
  return {
    id: 'B' + String(i + 1).padStart(3, '0'),
    mode: 'solar',
    solar: { y, m, d, h: int(0, 23), mi: int(0, 59), s: 0 },
    sex: pick(WOMEN),
    lng: pick(LONGS),
    tzOffsetMin: 480,
    truesolar: true,
    lateZi: rnd() < 0.5,
    jieqiSource: i % 10 === 9 ? 'wz' : 'lunar-js',
    rysl: 'zipingzhenquan',
    refYear: 2026,
  };
}

const cases = Array.from({ length: N }, (_, i) => makeCase(i));

// ── 1) 引擎冷加载（缓存击穿）───────────────────────────────────────────────
const tInit0 = nowMs();
await import(new URL('../src/index.js?bench-cold=1', import.meta.url).href);
const engineInitMs = nowMs() - tInit0;

// ── 2) 首次 cast（读数据 + 建节气索引）─────────────────────────────────────
const tFirst0 = nowMs();
const firstChart = cast(cases[0]);
const firstCastMs = nowMs() - tFirst0;

// ── 3) 预热 + 批量计时 ────────────────────────────────────────────────────
const WARMUP = Math.min(20, N);
for (let i = 0; i < WARMUP; i++) cast(cases[i % cases.length]);

const per = [];
let failures = 0;
const failIds = [];
const tBatch0 = nowMs();
for (const c of cases) {
  const t = nowMs();
  try {
    cast(c);
    per.push(nowMs() - t);
  } catch (e) {
    failures++;
    failIds.push(c.id + ': ' + (e && e.message));
  }
}
const batchMs = nowMs() - tBatch0;

per.sort((a, b) => a - b);
const pct = (p) => (per.length ? per[Math.min(per.length - 1, Math.floor((per.length * p) / 100))] : NaN);
const sum = per.reduce((a, b) => a + b, 0);
const stats = {
  n: per.length,
  totalMs: ms(batchMs),
  meanMs: ms(sum / Math.max(1, per.length)),
  minMs: ms(per[0]),
  p50Ms: ms(pct(50)),
  p95Ms: ms(pct(95)),
  maxMs: ms(per[per.length - 1]),
  perSecond: ms((per.length / batchMs) * 1000),
};

// ── 4) 确定性抽检：同一输入两次输出逐字节一致 ──────────────────────────────
const SAMPLE = Math.min(20, N);
let sameOut = 0;
for (let i = 0; i < SAMPLE; i++) {
  const c = cases[Math.floor((i * N) / SAMPLE)];
  const a = JSON.stringify(cast(c));
  const b = JSON.stringify(cast(c));
  if (a === b) sameOut++;
}

// ── 5) 盘面多样性（防止 200 例都是同一柱的无效基准）────────────────────────
const seen = new Set();
for (const c of cases.slice(0, N)) {
  try { seen.add(cast(c).pillars.map((p) => p.gz).join('/')); } catch (e) { /* 已计入 failures */ }
}

const report = {
  node: process.version,
  platform: process.platform + ' ' + process.arch,
  repo: ROOT,
  cold: {
    totalMs: ms(T0_MS + 0),
    engineInitMs: ms(engineInitMs),
    firstCastMs: ms(firstCastMs),
  },
  batch: stats,
  determinism: { sampled: SAMPLE, identical: sameOut },
  variety: { distinctCharts: seen.size, of: cases.length },
  failures,
  failIds: failIds.slice(0, 10),
  firstPillars: firstChart.pillars.map((p) => p.gz).join('/'),
};

if (asJson) {
  console.log(JSON.stringify(report, null, 2));
} else {
  const pad = (s, w) => String(s).padEnd(w);
  console.log(`离线八字引擎 · 基准测试   node ${report.node} · ${report.platform}`);
  console.log('─'.repeat(78));
  console.log(`${pad('冷启动（node 启动 + ESM 图 + 本文件）', 42)}${report.cold.totalMs.toFixed(2).padStart(9)} ms`);
  console.log(`${pad('引擎冷加载（缓存击穿后重新 import）', 42)}${report.cold.engineInitMs.toFixed(2).padStart(9)} ms`);
  console.log(`${pad('首次 cast（读节气表 + 建 201 年索引）', 42)}${report.cold.firstCastMs.toFixed(2).padStart(9)} ms`);
  console.log('─'.repeat(78));
  console.log(`${pad(`批量 ${stats.n} 例（预热 ${WARMUP} 例后）`, 42)}${stats.totalMs.toFixed(2).padStart(9)} ms`);
  console.log(`${pad('单例均值', 42)}${stats.meanMs.toFixed(2).padStart(9)} ms/例`);
  console.log(`${pad('吞吐', 42)}${stats.perSecond.toFixed(0).padStart(9)} 例/秒`);
  console.log(`${pad('min / p50 / p95 / max', 42)}${stats.minMs.toFixed(2)} / ${stats.p50Ms.toFixed(2)} / ${stats.p95Ms.toFixed(2)} / ${stats.maxMs.toFixed(2)} ms`);
  console.log('─'.repeat(78));
  console.log(`${pad('确定性抽检（同输入两次输出一致）', 42)}${String(sameOut + '/' + SAMPLE).padStart(9)}`);
  console.log(`${pad('盘面多样性（不同四柱组合数）', 42)}${String(seen.size + '/' + cases.length).padStart(9)}`);
  console.log(`${pad('失败例数', 42)}${String(failures).padStart(9)}`);
  if (failures) failIds.slice(0, 5).forEach((x) => console.log(`        ✗ ${x}`));
  console.log('注：机器负载会影响绝对值，比较不同提交时请在同一台机器上跑 3 次取中位数。');
}

process.exit(failures ? 1 : 0);
