#!/usr/bin/env node
// tools/decision-brief.test.mjs —— 综合决策证据单（不给假断语）
//
// 验收：
//   1) 五个决策域齐全（旺衰/格局/调候/喜忌/岁运）；
//   2) 只汇总证据与缺口，verdict 必须是 NOT_RUN，不得出现「身强/身弱」断言；
//   3) 有对应原文时 classic_source_available=true；
//   4) 缺口域与 unknown 检查逐条列出，供 Agent 如实说明。
import { decisionBrief } from '../gateway/decision-brief.mjs';

function ok(cond, msg) {
  if (!cond) { console.error('✗ ' + msg); process.exitCode = 1; } else { console.log('✓ ' + msg); }
}

const chart = { facts: { pillars: [{ gan: '甲' }, { gan: '癸', zhi: '酉' }, { gan: '甲' }, { gan: '辛' }] } };
// 注意：facts.pillars[1].zhi 是月支，[2].gan 是日干 → key=甲酉
const reasoning = [
  { id: 'wang-seasonal', status: 'insufficient_evidence', checks: [{ id: 'overall_strength', result: 'unknown', reason: '季节标签不是力量评分' }] },
  { id: 'roots-peers', status: 'conditional_guidance', checks: [] },
  { id: 'tiaohou-lookup', status: 'conditional_guidance', checks: [{ id: 'application', result: 'unknown', reason: '须透藏与旺衰证据' }] },
  { id: 'xiji-conditional', status: 'conditional_guidance', checks: [] },
];
const timeline = [{ id: 'y1' }, { id: 'y2' }];

const brief = decisionBrief(chart, reasoning, { timeline });
ok(brief.domains.length === 5, `五个决策域（${brief.domains.map((d) => d.domain).join('/')}）`);
ok(brief.verdict === 'NOT_RUN', 'verdict=NOT_RUN（不产出假断语）');
const scoped = brief.school_scoped_verdicts || [];
ok(scoped.every((v) => v.scope === 'school_scoped' && v.school), '流派范围内裁决必须标明 scope/school');
ok(brief.verdict === 'NOT_RUN', '综合裁决仍 NOT_RUN，不冒充全流派结论');
ok(brief.classic_source_available === true, '甲酉有公版原文条目');
ok(brief.covered_domains.includes('旺衰') && brief.covered_domains.includes('调候'), '覆盖域正确');
ok(brief.missing_domains.includes('岁运'), '未覆盖域如实列出（岁运）');
ok(brief.domains.find((d) => d.domain === '格局').condition_candidates.length > 0, '格局域带通用条件候选');
const strength = brief.domains.find((d) => d.domain === '旺衰');
ok(strength.status === (scoped.length ? 'school_scoped_verdict' : 'partial'), '旺衰域状态与是否流派裁决一致');
ok(strength.unknown_checks.some((c) => c.check === 'overall_strength'), 'unknown 检查逐条列出');
ok(strength.needed_to_conclude.length > 0, '给出下结论所缺条件');
if (scoped.length) {
  const v = scoped[0];
  ok(v.direction === '生扶' || v.direction === '剋洩', '流派裁决带扶抑方向');
  ok(Array.isArray(v.favorable) && v.favorable.length > 0, '方向带喜用十神');
  ok(v.direction_rule && v.direction_rule.rule === 'ZQ-CJ-YONG-01', '方向规则可追溯 ZQ-CJ-YONG-01');
  ok(brief.domains.find((d) => d.domain === '喜忌').status === 'school_scoped_direction', '喜忌域标为流派内推导');
}
const cc = brief.claim_checklist;
ok(cc && cc.allowed.length > 0 && cc.forbidden.length > 0 && cc.required.length > 0, '核验清单三段齐全');
ok(cc.forbidden.some((x) => x.includes('吉凶')), '禁止把结构信号当吉凶断语');
ok(cc.required.some((x) => x.includes('verify-evidence')), '要求交付前复算证据包');
if (scoped.length) ok(cc.allowed.some((x) => x.includes('school_scoped')), '允许项标明流派范围');

ok(brief.timeline_records === 2, '岁运记录数正确');
ok(brief.instruction.includes('不得补写断语'), '带有 Agent 使用约束');

console.log(`\n[decision-brief] ${process.exitCode ? '失败' : '全部通过'}`);
