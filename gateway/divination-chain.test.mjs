import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { routeIntent } from './capabilities.mjs';
import { divinationResearchCall } from './divination-research.mjs';

// 路由：正向命中与互斥负例。
const meihua = routeIntent('帮我用梅花易数起一卦，看到院里8棵树');
assert.equal(meihua.status, 'routed');
assert.equal(meihua.system, 'meihua');
assert.deepEqual(meihua.args, { system: 'meihua', method: 'object_count' });
assert.ok(!meihua.matched_keywords.some(k => k.includes('六爻') || k.includes('八字')), 'meihua keywords never cross');

const tie = routeIntent('用梅花还是六爻帮我起卦');
assert.equal(tie.status, 'clarify', 'tied intents force clarification, never silent routing');

const bazi = routeIntent('帮我孩子排个八字看看');
assert.equal(bazi.system, 'bazi');
assert.equal(bazi.tool, 'corplay_analyze');

// 缺参：必须问询，不得造数。
const missing = routeIntent('梅花起卦');
assert.equal(missing.status, 'routed');
assert.ok(missing.ask_when_missing.length >= 2);
assert.throws(() => divinationResearchCall({ system: 'meihua', method: 'object_count' }),
  { code: 'E_DIVINATION_INPUT' }, 'missing count/hour is rejected, never fabricated');

// 梅花完整链：互卦/体用/引文/校验/合同。
const chain = divinationResearchCall({ system: 'meihua', method: 'object_count', count: 8, hour_number: 4 });
assert.equal(chain.original.name, '地雷复');
assert.deepEqual(chain.mutual.lower_mutual.name, '坤');
assert.deepEqual(chain.mutual.upper_mutual.name, '坤');
assert.equal(chain.body_use.body, '震'); // 静卦为体
assert.equal(chain.body_use.use, '坤');  // 上六动在上坤 → 用坤
assert.equal(chain.changed.name, '山雷颐');
const sections = Object.fromEntries(chain.report.sections.map(s => [s.id, s]));
assert.equal(sections.classical.status, 'quoted');
assert.equal(sections.classical.integrity, 'verified');
const ids = sections.classical.quotes.map(q => q.quote_id);
assert.ok(ids.includes('MH-WUSHU-01') && ids.includes('MH-HUGUA-01'));
assert.equal(sections.classical.document.document_sha256,
  'e88c437e320bd63b62f0aadf98982fc5c3d0d3913a6c7a28faddbd3a8be3c852');
assert.ok(sections.classical.quotes.every(q => q.locator && q.paras.every(p => p.length > 10)),
  'quotes carry locator and real body text');
assert.ok(sections.verification.checks.every(c => c.result === 'pass'));
assert.equal(sections.interpretation_brief.status, 'ready_for_agent_interpretation');
assert.ok(sections.interpretation_brief.forbidden_claims.some(t => t.includes('吉凶')));

// 六壬门类 → 对应引文；奇门 → 如实 pending。
const shehai = divinationResearchCall({ system: 'daliuren', method: 'supplied_calendar', month_general: '子', day_ganzhi: '乙卯', hour_branch: '寅' });
const shSec = shehai.report.sections.find(s => s.id === 'classical');
assert.ok(shSec.quotes.some(q => q.quote_id === 'LR-SHEHAI-01'), 'gate-matched quote');
// R01 留出审计（2026-12-01）：大六壬失物主题——引文随题取出，伏吟限定条件消费反证。
const lostR01 = divinationResearchCall({ system: 'daliuren', method: 'supplied_calendar', month_general: '子', day_ganzhi: '甲子', hour_branch: '卯', question: '想问一件丢失的东西能不能找。' });
const lostClassical = lostR01.report.sections.find(s => s.id === 'classical');
assert.equal(lostClassical.topic.status, 'research_only', 'lost-item topic selected');
assert.equal(lostClassical.topic.selected[0].quote_id, 'LR-LOST-01');
assert.ok(lostClassical.topic.selected[0].paras.some(t => t.includes('失物')), 'verbatim lost-item verse');
const lostApp = lostClassical.topic.application;
assert.equal(lostApp.observed_gate, '元首', 'R01 gate is 元首');
assert.equal(lostApp.gate_applies, false, '元首 is not 伏吟: sentence conditions do not apply');
assert.ok(lostApp.limitation.includes('元首'), 'counterevidence limitation records observed gate');
assert.equal(lostR01.report.status, 'insufficient_evidence', 'no shiwu conclusion fabricated');
const lostOff = divinationResearchCall({ system: 'daliuren', method: 'supplied_calendar', month_general: '子', day_ganzhi: '甲子', hour_branch: '卯', question: '看看最近的行程。' });
assert.equal(lostOff.report.sections.find(s => s.id === 'classical').topic.status, 'no_matching_topic', 'non-lost question gets no topic');
const lostFuyin = divinationResearchCall({ system: 'daliuren', method: 'supplied_calendar', month_general: '子', day_ganzhi: '甲子', hour_branch: '子', question: '失物能找吗。' });
assert.ok(/伏吟/.test(lostFuyin.transmissions.gate), 'fuyin probe chart is fuyin');
assert.equal(lostFuyin.report.sections.find(s => s.id === 'classical').topic.application.gate_applies, true, 'fuyin chart consumes the sentence applicability');
console.log('Daliuren lost-item topic: verbatim verse + fuyin-gate counterevidence + negative PASS');
const qimen = divinationResearchCall({ system: 'qimen', method: 'chaibu_rotating', cast_datetime: '2024-06-04T10:00:00', jieqi_source: 'lunar-js' });
const qSec = qimen.report.sections.find(s => s.id === 'classical');
assert.equal(qSec.status, 'quoted');
assert.equal(qSec.integrity, 'verified');
assert.ok(qSec.quotes.some(q => q.quote_id === 'QM-ZHIFU-01'), 'zhifu gate quote');
const xlCast = divinationResearchCall({ system: 'xiaoliuren', method: 'yuxia_month_day_hour', lunar_month: 3, lunar_day: 5, hour_branch: '辰' });
assert.ok(xlCast.report.sections.find(s => s.id === 'classical').quotes.some(q => q.quote_id === 'YX-LI-01'));
const xl = divinationResearchCall({ system: 'xiaoliuren', method: 'yuxia_month_day_hour', lunar_month: 3, lunar_day: 5, hour_branch: '辰' });
const xlSec = xl.report.sections.find(s => s.id === 'classical');
assert.equal(xlSec.status, 'quoted');
assert.ok(xlSec.quotes.some(q => q.quote_id === 'YX-LI-01'), 'the classical worked example matches the test fixture case');
console.log('Divination chain: routing negatives, ask-dont-fabricate, mutual/body-use, quotes, verification and brief PASS');

// 周易引文层：易经取卦辞；六爻按动爻位取爻辞；增删卜易子层如实 pending。
const hex = divinationResearchCall({ system: 'yijing', method: 'hexagram_number', sequence: 1 });
const hexSec = hex.report.sections.find(s => s.id === 'classical');
assert.equal(hexSec.status, 'quoted');
assert.equal(hexSec.quotes[0].paras[0], '乾：元亨。利貞。');
assert.ok(hexSec.quotes[0].locator.page_revid, 'page revid pinned');

const shock = divinationResearchCall({ system: 'liuyao', method: 'supplied_lines', lines: [7, 8, 8, 9, 8, 8], day_stem: '甲' });
const shockSec = shock.report.sections.find(s => s.id === 'classical');
assert.equal(shockSec.status, 'quoted');
const lineQuote = shockSec.quotes.find(q => q.quote_id.endsWith(':line4'));
assert.ok(lineQuote && lineQuote.paras[0].startsWith('九四'), 'moving-line quote at position 4');
assert.equal(shockSec.pending_layers[0].title, '增刪卜易', 'sub-layer honestly pending');
assert.ok(!JSON.stringify(shockSec.quotes).includes('用神'), 'quotes carry no fabricated yongshen text');
console.log('Zhouyi layer: hexagram text, moving-line citations and honest sub-pending PASS');

const themed = question => divinationResearchCall({
  system:'meihua', method:'object_count', count:8, hour_number:5, question,
});
const cooperation = themed('想问合作');
const travel = themed('想问出行');
assert.deepEqual(cooperation.original, travel.original);
assert.deepEqual(cooperation.body_use, travel.body_use);
const topic = result => result.report.sections.find(section=>section.id==='classical').topic;
assert.deepEqual(topic(cooperation).selected.map(quote=>quote.quote_id), ['MH-QIUMOU-01']);
assert.deepEqual(topic(travel).selected.map(quote=>quote.quote_id), ['MH-CHUXING-01']);
assert.equal(topic(cooperation).application.relation, 'use_controls_body');
assert.equal(topic(travel).application.relation, 'use_controls_body');
assert.equal(topic(themed('想问合作和出行')).status, 'ambiguous');
assert.equal(topic(themed('想问学习')).status, 'no_matching_topic');

assert.equal(routeIntent('我在院里数到八盆花，辰时起一卦，想问合作').system,'meihua');
assert.equal(routeIntent('我数到八盆花，帮我记下来').status,'clarify');
assert.equal(routeIntent('用六爻看看，我刚数到八盆花，辰时想起一卦').system,'liuyao');
assert.equal(routeIntent('用梅花易数或六爻，铜钱掷了六次').status,'clarify');

const six = question => divinationResearchCall({
  system:'liuyao',method:'supplied_lines',lines:[9,7,7,7,7,7],day_stem:'甲',question,
});
const career = topic(six('想问功名'));
const finance = topic(six('想问求财'));
assert.equal(career.application.relative,'官鬼');
assert.equal(finance.application.relative,'妻财');
assert.deepEqual(career.application.candidates.map(line=>line.position),
  six('想问功名').lines.filter(line=>line.original.relative==='官鬼').map(line=>line.position));
assert.ok(career.selected.every(quote=>quote.locator.oldid===2100700));
assert.equal(topic(six('想问功名与求财')).status,'ambiguous');

const anotherLiuRen = divinationResearchCall({
  system:'xiaoliuren',method:'yuxia_month_day_hour',lunar_month:3,lunar_day:6,hour_branch:'辰',
});
assert.deepEqual(anotherLiuRen.report.sections.find(s=>s.id==='classical').quotes.map(q=>q.quote_id),['YX-FA-01']);

const {verifyDivinationReferences} = await import('./divination-research.mjs');
const support = topic(cooperation).selected[0];
const receipt = {
  identity:cooperation.report.evidence_identity,
  facts:[{path:'/body_use/use',value:'巽'}],
  quotes:[{quote_id:support.quote_id,excerpt:support.paras[0],document_sha256:support.document_sha256}],
};
assert.equal(verifyDivinationReferences(cooperation,receipt).valid,true);
assert.equal(verifyDivinationReferences(travel,receipt).valid,false);
assert.equal(verifyDivinationReferences(cooperation,{...receipt,facts:[{path:'/body_use/use',value:'坤'}]}).valid,false);
assert.equal(verifyDivinationReferences(cooperation,{...receipt,quotes:[{...receipt.quotes[0],excerpt:'凭空补写'}]}).valid,false);
assert.equal(verifyDivinationReferences(cooperation,{identity:receipt.identity,facts:[],quotes:[]}).valid,false);

const verifyCLI = (question, candidateReceipt) => {
  const request = {system:'meihua',method:'object_count',count:8,hour_number:5,question};
  const input = JSON.stringify({kind:'divination_references',request,receipt:candidateReceipt});
  const result = spawnSync(process.execPath,[fileURLToPath(new URL('../bin/corplay.mjs',import.meta.url)),'verify-evidence'],
    {input,encoding:'utf8'});
  return {status:result.status,verification:JSON.parse(result.stdout)};
};
assert.equal(verifyCLI('想问合作',receipt).verification.valid,true);
assert.equal(verifyCLI('想问出行',receipt).status,1);
assert.equal(verifyCLI('想问合作',{...receipt,quotes:[null]}).verification.reason,'QUOTE_MISMATCH');

const qimenQuestion=question=>divinationResearchCall({
  system:'qimen',method:'chaibu_rotating',cast_datetime:'2024-05-21T12:00:00',jieqi_source:'lunar-js',question,
});
const chiefTopic=qimenQuestion('请解释值符值使');
const gateTopic=qimenQuestion('查本盘生门与三奇');
assert.deepEqual(chiefTopic.palaces,gateTopic.palaces);
assert.deepEqual(topic(chiefTopic).selected.map(q=>q.quote_id),['QM-ZHIFU-01']);
assert.deepEqual(topic(gateTopic).selected.map(q=>q.quote_id),['QM-GATE-WONDER-01','QM-GATES-01']);
assert.equal(topic(gateTopic).application.gate_seats.length,3);
for(const seat of topic(gateTopic).application.gate_seats){
  const calculation=gateTopic.palaces.find(palace=>palace.index===seat.palace);
  assert.equal(seat.heaven_stem,calculation.heaven_stem);
}

const xiaoQuestion=(question,lunar_day=5)=>divinationResearchCall({
  system:'xiaoliuren',method:'yuxia_month_day_hour',lunar_month:3,lunar_day,hour_branch:'辰',question,
});
const lost=xiaoQuestion('请查失物');
const person=xiaoQuestion('想看行人');
assert.deepEqual(lost.steps,person.steps);
assert.equal(topic(lost).selected[0].quote_id,'YX-XIAOJI-LOST');
assert.equal(topic(person).selected[0].quote_id,'YX-XIAOJI-PERSON');
assert.equal(topic(xiaoQuestion('请查失物',6)).selected[0].quote_id,'YX-KONGWANG-LOST');
assert.equal(topic(xiaoQuestion('问失物跟行人')).status,'ambiguous');

// 六爻用神主题扩充（接力项③）：婚姻/子女/父母/兄弟按用神章取引；歧义主题不静默择一。
const marry = divinationResearchCall({ system: 'liuyao', method: 'supplied_lines', lines: [7,7,7,7,7,7], day_stem: '甲', question: '问婚姻' });
const marryQuote = marry.report.sections.find(s => s.id === 'classical').quotes.find(q => q.quote_id === 'LY-YONGSHEN-WEALTH');
assert.ok(marryQuote && marryQuote.paras[0].includes('妻財'), 'marriage topic cites the wealth-god clause');
const kids = divinationResearchCall({ system: 'liuyao', method: 'supplied_lines', lines: [7,7,7,7,7,7], day_stem: '甲', question: '问子女' });
assert.ok(kids.report.sections.find(s => s.id === 'classical').quotes.some(q => q.quote_id === 'LY-YONGSHEN-CHILDREN'));
const ambTopic = divinationResearchCall({ system: 'liuyao', method: 'supplied_lines', lines: [7,7,7,7,7,7], day_stem: '甲', question: '问功名和求财' });
assert.equal(ambTopic.report.sections.find(s => s.id === 'classical').topic?.status, 'ambiguous');
console.log('Liuyao yongshen topics: four new topics cited, ambiguity honest PASS');

// ⑤庙旺异本：卷二七级总表解析 + iztro 全网格分歧登记。

const bl = JSON.parse(readFileSync(new URL('../data/quotes/ziwei-brightness.json', import.meta.url), 'utf8'));
const check = { ...bl, meta: { ...bl.meta, stored_sha256: undefined } };
assert.equal(createHash('sha256').update(JSON.stringify(check)).digest('hex'), bl.meta.stored_sha256, 'brightness layer integrity');
assert.equal(bl.table['辰']['七杀'], '庙', 'spot-check matches the raw figure row');
assert.ok(bl.meta.conflicts.length >= 3, 'transcription conflicts registered: ' + bl.meta.conflicts.length);
const cmp = JSON.parse(readFileSync(new URL('../docs/wz-master/evidence/local-multisystem/zcode-20261130-brightness/comparison.json', import.meta.url), 'utf8'));
assert.equal(cmp.schema, 'corplay.ziwei.brightness-comparison.v2', 'v2 comparison');
assert.equal(cmp.pairs, 168, "full grid");
assert.equal(cmp.totals.comparable + cmp.totals.not_compared, cmp.pairs, "every pair accounted for");
assert.ok(cmp.divergences.every(d => d.book_raw_excerpt && d.reason && d.book_mapped && d.iztro), 'each divergence carries original text, program output and reason');
assert.ok(Array.isArray(cmp.not_compared), 'unmatched pairs listed separately');
// 子宫三元组在对照产物中的镜像断言（不预设合/分数量）
const trip = [['天机','子','庙'],['紫微','子','平和'],['太阳','子','落陷']];
for (const [star, branch, book] of trip) {
  const pair = cmp.divergences.find(d => d.star === star && d.branch === branch)
    ?? { star, branch, book_level: bl.table[branch][star], book_mapped: { 庙:'庙',旺:'旺',得地:'得',利益:'利',平和:'平',不得地:'不',落陷:'陷' }[bl.table[branch][star]], iztro: cmp.agree_note ?? undefined };
  assert.equal(pair.book_level ?? pair.book_mapped, book, 'triple mirror ' + star + '@' + branch);
}
for (const c of cmp.in_book_conflicts ?? []) {
  assert.ok(c.book_raw_excerpt && 'iztro_brightness' in c, 'in-book conflict carries raw text and iztro reference');
}
const v1 = JSON.parse(readFileSync(new URL('../docs/wz-master/evidence/local-multisystem/zcode-20261130-brightness/comparison-v1-superseded.json', import.meta.url), 'utf8'));
assert.equal(v1.superseded, true, 'v1 kept and marked superseded');
console.log('Brightness cross-edition v2: triple verified, full grid ' + cmp.totals.agree + '/' + cmp.totals.comparable + ' agree, ' + cmp.totals.not_compared + ' not-compared, v1 superseded PASS');

// B 批次：紫微运限取文——同盘不同参考年 → 大限/流年宫不同，限运引文齐备且吉凶不入。
process.env.CORPLAY_ENABLE_RESEARCH_ZIWEI = '1';
process.env.CORPLAY_ENABLE_RESEARCH_ZIWEI = '1';
const { callTool: zc } = await import('./product.mjs');
const zA = zc('corplay_ziwei', { calendar: 'solar', date: '1979-08-21', time_index: 8, sex: 'male', leap_month_policy: 'split', reference_date: '2026-06-15' });
const zB = zc('corplay_ziwei', { calendar: 'solar', date: '1979-08-21', time_index: 8, sex: 'male', leap_month_policy: 'split', reference_date: '2032-06-15' });
assert.equal(zA.timing_scope.decadal.branch, '申');
assert.equal(zB.timing_scope.decadal.branch, '未');
assert.notEqual(zA.timing_scope.decadal.branch, zB.timing_scope.decadal.branch, 'differential decadal palaces');
assert.notEqual(zA.timing_scope.yearly.branch, zB.timing_scope.yearly.branch);
assert.ok(zA.timing_scope.decadal_palace_name, 'decadal palace name resolved');
// 2026-12-01 留出集 Z05 审计：宫名必须取自命盘该支宫名，不许从限运对象按支序错索引。
for (const [zRef, label] of [[zA, '2026'], [zB, '2032']]) {
  const decadalChartName = zRef.palaces.find(p => p.earthlyBranch === zRef.timing_scope.decadal.branch)?.name;
  const yearlyChartName = zRef.palaces.find(p => p.earthlyBranch === zRef.timing_scope.yearly.branch)?.name;
  assert.equal(zRef.timing_scope.decadal_palace_name, decadalChartName, 'decadal palace name matches chart lookup @ ' + label);
  assert.equal(zRef.timing_scope.yearly_palace_name, yearlyChartName, 'yearly palace name matches chart lookup @ ' + label);
}
const ysQuotes = zA.timing_scope.classical.quotes.map(q => q.quote_id);
assert.deepEqual(ysQuotes, ['ZW-YS-01', 'ZW-YS-02', 'ZW-YS-03']);
assert.ok(zA.timing_scope.classical.quotes.every(q => q.locator && q.paras[0]), 'verses carry locators and text');
assert.equal(zA.timing_scope.brief.status, 'ready_for_agent_interpretation');
assert.ok(zA.timing_scope.brief.forbidden_claims.some(t => t.includes('吉凶')), 'fate claims stay forbidden');
console.log('Ziwei timing scope: differential reference years, three verses, brief PASS');

const cooperationApplication = topic(cooperation).application;
assert.equal(cooperationApplication.counterevidence_status, 'changed_relation_checked');
assert.deepEqual(cooperationApplication.changed_relation, {
  relation:'body_generates_use', fact_path:'/changed/lower', evidence_id:'MH-GUANMEI-01',
});

const focusedLine = divinationResearchCall({system:'yijing',method:'hexagram_number',sequence:1,
  question:'想讨论《易经》乾卦九二，主要想知道原文和它谈行动时机的意思。'});
const lineSource = focusedLine.report.sections.find(s=>s.id==='classical').quotes.find(q=>q.locator.line_position===2);
assert.match(lineSource?.paras[0] ?? '', /^九二：見龍在田/);
assert.deepEqual(focusedLine.moving_positions, []);
assert.equal(focusedLine.changed, null);

const missingDay = divinationResearchCall({system:'liuyao',method:'supplied_lines',lines:[6,7,8,7,7,8],question:'问求财'});
assert.deepEqual(missingDay.moving_positions, [1]);
assert.ok(missingDay.lines.every(line=>line.six_spirit===null));
assert.equal(missingDay.six_spirit_status, 'missing_day_stem');
assert.equal(topic(missingDay).application.relative, '妻财');
assert.throws(()=>divinationResearchCall({...missingDay.input,day_stem:'未知'}), {code:'E_DIVINATION_INPUT'});

const qimenTravel = topic(qimenQuestion('短途出行，先说局怎么来的'));
assert.equal(qimenTravel.topic,'travel');
assert.ok(qimenTravel.selected.some(q=>q.quote_id==='QM-TRAVEL-01'));
assert.equal(qimenTravel.application.destination_direction_status,'missing');
const meeting = topic(xiaoQuestion('问今天的约见'));
assert.equal(meeting.topic,'meeting');
assert.equal(meeting.application.position,'小吉');
assert.equal(meeting.selected[0].quote_id,'YX-XIAOJI-MEETING');
assert.equal(topic(xiaoQuestion('问今天的约见',6)).status,'source_unavailable');
