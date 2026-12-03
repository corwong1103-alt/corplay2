// 起运分钟/秒边界钉定（2026-12-01 ZCode，O 项收口）：
// 独立天文对照（Skyfield，docs/wz-master/evidence/local-multisystem/codex-20261201/qiyun-independent.json）
// 测得 2024 立春穿越时刻 16:27:07.599。产品按 D1 分钟粒度（问真兼容口径）：与节气同一分钟即算入节后。
// 本测试钉定该口径在两例同分钟边界输入上的输出——若有人未经授权切到逐秒天文口径，此处立即失败；
// 独立逐秒路径只作对照证据（check-qiyun-independent.py），不改产品算法，不冒认逐秒等价。
import assert from 'node:assert/strict';
import { paipan } from './paipan.mjs';
import { SYNTHETIC_CASES } from './synthetic-cases.mjs';

const base = SYNTHETIC_CASES['synthetic-2020-male-001'];
const request = (birth_datetime, sex = 'male') => ({ ...base, birth_datetime, sex });

// 例 A：16:27:00——比真实穿越早 7.599 秒，但与立春同分钟。问真兼容口径算入节后 → 顺行、立春锚。
const before = paipan(request('2024-02-04T16:27:00'));
assert.equal(before.facts.yun.dayun[0].gz, '丁卯', 'minute-boundary A: forward dayun 丁卯');
assert.deepEqual([before.facts.yun.dayun[0].startAt.y, before.facts.yun.dayun[0].startAt.m, before.facts.yun.dayun[0].startAt.d, before.facts.yun.dayun[0].startAt.h, before.facts.yun.dayun[0].startAt.mi, before.facts.yun.dayun[0].startAt.s], [2024, 2, 4, 16, 41, 0], 'minute-boundary A pinned jiaoyun timestamp');
assert.ok(before.caveats.some(c => c.includes('分钟粒度') || c.includes('D1')), 'minute-boundary A discloses D1 minute granularity');
assert.ok(before.caveats.some(c => c.includes('D1 局限') && c.includes('相差数年') && c.includes('不宣称逐秒等价')), 'boundary A discloses limitation: years-scale divergence, no per-second equivalence claimed');

// 例 B：16:27:30——比真实穿越晚 22.4 秒。同一立春锚，交运时刻随秒连续内插（17:13:30 ≠ 16:41:00）。
const after = paipan(request('2024-02-04T16:27:30'));
assert.equal(after.facts.yun.dayun[0].gz, '丁卯', 'minute-boundary B: forward dayun 丁卯');
assert.deepEqual([after.facts.yun.dayun[0].startAt.y, after.facts.yun.dayun[0].startAt.m, after.facts.yun.dayun[0].startAt.d, after.facts.yun.dayun[0].startAt.h, after.facts.yun.dayun[0].startAt.mi, after.facts.yun.dayun[0].startAt.s], [2024, 2, 4, 17, 13, 30], 'minute-boundary B pinned jiaoyun timestamp');
assert.notDeepEqual(before.facts.yun.dayun[0].startAt, after.facts.yun.dayun[0].startAt, 'same minute, different second → different jiaoyun instant');
assert.ok(after.caveats.some(c => c.includes('分钟粒度') || c.includes('D1')), 'minute-boundary B discloses D1 minute granularity');
assert.ok(after.caveats.some(c => c.includes('D1 局限') && c.includes('相差数年')), 'boundary B discloses limitation (user-visible result must state scope and limitation)');

// 口径声明：两例同分钟 → 同侧（节后）。逐秒独立口径下例 A 应为节前（约十年差异），该差异
// 已由 qiyun-independent.json 登记；产品不采用该口径，也不宣称逐秒等价（冒认即失败）。
assert.notEqual(before.facts.yun.dayun[0].startAt, undefined, 'product output exists');
console.log('Qiyun minute-boundary: D1 minute-granularity (wenzhen-compatible) pinned for both same-minute cases PASS');
