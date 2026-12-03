#!/usr/bin/env node
// tools/zhuqiao-timeline.test.mjs —— 朱鹊桥口径岁运结构信号
import { collectReading } from '../gateway/reading-export.mjs';
import { SYNTHETIC_CASES } from '../gateway/synthetic-cases.mjs';
import { decisionBrief } from '../gateway/decision-brief.mjs';
import { paipan } from '../gateway/paipan.mjs';

function ok(cond, msg) {
  if (!cond) { console.error('✗ ' + msg); process.exitCode = 1; } else { console.log('✓ ' + msg); }
}

const base = SYNTHETIC_CASES['synthetic-2020-male-001'];
const recs = collectReading(base, 'reasoning').records;
const t = recs.find((x) => x.id === 'zhuqiao-timeline');
ok(!!t, '产出 zhuqiao-timeline 记录');
ok(t.school === '朱鹊桥' && t.status === 'school_scoped_signal', '标为流派内信号');
ok(Array.isArray(t.steps) && t.steps.length === 12, `12 步大运（实际 ${t.steps && t.steps.length}）`);
ok(t.steps.every((s) => s.gz && s.ganShiShen && s.zhiShiShen && s.signal), '每步带干支与十神与信号');
const signals = new Set(['双喜（干支同气）', '截脚（天干喜被地支克，无用）', '盖头（地支喜被天干克，无用）', '天干喜、地支非喜', '地支喜、天干非喜', '非喜用', '多冲（一冲二，ZQ-JJ-YUN-09）', '多刑（刑同理，ZQ-JJ-YUN-09）']);
ok(t.steps.every((s) => signals.has(s.signal)), '信号取值合法');
ok(t.steps.every((s) => typeof s.geTou === 'boolean' && typeof s.jieJiao === 'boolean'), '每步标明盖头/截脚判定');
ok(t.steps.some((s) => s.jieJiao) || t.steps.some((s) => s.geTou), '样例盘出现盖头或截脚');
ok(t.steps.every((s) => Array.isArray(s.clashes) && s.chongCount === s.clashes.length), '冲数=冲支数');
ok(t.steps.every((s) => s.chongCount < 2 || s.signal.startsWith('多冲')), '二冲覆盖为必凶信号');
ok(t.steps.every((s) => Array.isArray(s.xing) && s.xingCount === s.xing.length && Array.isArray(s.hai) && s.haiCount === s.hai.length), '刑/害计数与明细一致');
ok(t.steps.every((s) => s.xingCount < 2 || s.signal.startsWith('多刑')), '二刑覆盖为必凶信号');
ok(t.steps.every((s) => Array.isArray(s.he) && s.heCount === s.he.length), '六合计对与明细一致');
ok(t.steps.every((s) => s.heDetails.length === s.heCount), '合化明细与合对数一致');
ok(t.steps.every((s) => s.heDetails.every((d) => ['木', '火', '土', '金', '水'].includes(d.hua) && ['pass', 'fail'].includes(d.conditionA) && d.conditionB === 'unknown')), '合化仅判条件 a，条件 b 保持 unknown');
const sanhes = new Set(['申子辰', '亥卯未', '寅午戌', '巳酉丑']);
ok(t.steps.every((s) => s.sanHe === null || sanhes.has(s.sanHe)), '三合局取值合法');
ok(t.steps.some((s) => s.sanHe), '样例盘至少出现一个三合局');
ok((t.source_refs || []).some((x) => x.rule === 'ZQ-JJ-YUN-04'), '引用 ZQ-JJ-YUN-04');
ok((t.limitations || []).some((x) => x.includes('NOT_RUN')), '限制注明 NOT_RUN');

ok(Array.isArray(t.years) && t.years.length === 10, `10 个流年（实际 ${t.years && t.years.length}）`);
ok(t.years[0].year === 2026 && t.years[0].gz === '丙午', '首年 2026 丙午（立春口径）');
ok(t.years.every((y) => y.ganShiShen && y.zhiShiShen && signals.has(y.signal)), '流年带十神与合法信号');

const other = collectReading({ ...base, analysis_school: '渊海子平' }, 'reasoning').records;
ok(!other.some((x) => x.id === 'zhuqiao-timeline'), '流派隔离：渊海子平不产出');

const brief = decisionBrief(paipan(base), recs, {});
ok(brief.domains.find((d) => d.domain === '岁运').evidence.some((e) => e.id === 'zhuqiao-timeline'), 'decision-brief 岁运域含该记录');

console.log(`\n[zhuqiao-timeline] ${process.exitCode ? '失败' : '全部通过'}`);
