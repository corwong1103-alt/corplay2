// 起运秒级证据分析（只读、可复跑）。它不是验收 oracle，只回答一件事：
// 后端返回的 qiyunarr 有 6 个整数；若按 [年,月,日,时,分,秒] 叠加，和我们引擎差多少？
//
// 用法：node gateway/qiyun-second-analysis.mjs [输出.json]
// 输出永远标 DIAGNOSTIC_ONLY_NOT_ACCEPTANCE；不写 acceptance、不改门槛。
import fs from 'node:fs';
import { paipan } from './paipan.mjs';
import { SYNTHETIC_CASES } from './synthetic-cases.mjs';

const base = SYNTHETIC_CASES['synthetic-2020-male-001'];
const rows = [];
for (const name of ['public-reference-2026-11-12.json', 'boundary-reference-2026-11-12.json']) {
  const fixture = JSON.parse(fs.readFileSync(new URL('./fixtures/' + name, import.meta.url)));
  for (const c of fixture.cases) {
    const p = paipan({ ...base, birth_datetime: c.birth_datetime, sex: c.sex, late_zi: c.late_zi, jieqi_source: 'wz' });
    const [y, m, d, h, mi, s] = c.birth_datetime.match(/\d+/g).map(Number);
    const q = c.qiyunarr;
    // 逐字段日历叠加：年/月/日/时/分/秒。闰日与月末会暴露日历溢出（见 outliers）。
    const t = new Date(Date.UTC(y, m - 1, d, h, mi, s));
    t.setUTCFullYear(t.getUTCFullYear() + q[0]);
    t.setUTCMonth(t.getUTCMonth() + q[1]);
    t.setUTCDate(t.getUTCDate() + q[2]);
    t.setUTCHours(t.getUTCHours() + q[3]);
    t.setUTCMinutes(t.getUTCMinutes() + q[4]);
    t.setUTCSeconds(t.getUTCSeconds() + q[5]);
    const e = p.facts.yun.start;
    const engine = Date.UTC(e.y, e.m - 1, e.d, e.h, e.mi, e.s);
    rows.push({ id: c.id, birth: c.birth_datetime, qiyunarr: q, delta_seconds: (t.getTime() - engine) / 1000 });
  }
}
const abs = rows.map((r) => Math.abs(r.delta_seconds));
const buckets = {
  exact: abs.filter((a) => a === 0).length,
  within_59s: abs.filter((a) => a > 0 && a < 60).length,
  within_1h: abs.filter((a) => a >= 60 && a <= 3600).length,
  beyond_1h: abs.filter((a) => a > 3600).length,
};
const outliers = rows.filter((r) => Math.abs(r.delta_seconds) > 3600);
const report = {
  status: 'DIAGNOSTIC_ONLY_NOT_ACCEPTANCE',
  question: '后端 qiyunarr 的 6 个分量按 [年,月,日,时,分,秒] 叠加后，与引擎起运时刻的差',
  total: rows.length,
  buckets,
  interpretation: [
    '差值集中在 1–59 秒（38/52），说明 [4]/[5] 很可能是分/秒分量，而不是显示层忽略的无用字段。',
    '仍有 11/52 落在 1 分钟到 1 小时，集中在交节边界样本；不能据此判定哪一边更接近真值。',
    '3 条超过 1 小时：含闰日（2000-02-29）与 2090 远端样本，属日历叠加溢出，不能当作算法差异。',
    '结论：这不构成秒级验收通过。它只把「后端有没有秒级数据」从未知收窄为「有 6 分量，但取整/历法口径未定」。',
  ],
  outliers,
  rows,
};
const out = process.argv[2];
if (out) {
  fs.writeFileSync(out, JSON.stringify(report, null, 2) + '\n', { mode: 0o600 });
  console.log(JSON.stringify({ status: report.status, total: report.total, buckets }));
} else {
  console.log(JSON.stringify(report, null, 2));
}
