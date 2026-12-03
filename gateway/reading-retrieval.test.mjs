import assert from 'node:assert/strict';
import { callTool } from './product.mjs';
import { collectReading } from './reading-export.mjs';
import { SYNTHETIC_CASES } from './synthetic-cases.mjs';

const base = SYNTHETIC_CASES['synthetic-2020-male-001'];
// 差分命例：A 酉月辛官（甲辰 癸酉 甲午 辛未，月令主气正官）；B 寅月比劫（甲辰 丙寅 甲寅 庚午）。
const officer = { ...base, birth_datetime: '2024-09-27T14:00:00' };
const peer = { ...base, birth_datetime: '2024-02-20T12:00:00' };

// 汇总视图：检索主题随命例差分。
const sumA = callTool('corplay_report', { ...officer, delivery: { view: 'summary' } });
const sumB = callTool('corplay_report', { ...peer, delivery: { view: 'summary' } });
const topicOf = (s, term) => s.knowledge_retrieval.topics.find(t => t.term === term);
assert.equal(sumA.knowledge_retrieval.status, 'APPROVED_CATALOG_LOOKUP');
assert.ok(topicOf(sumA, '正官')?.rule_ids.includes('BZ-RULE-000022'), 'officer chart retrieves the ZhengGuan card');
assert.ok(!topicOf(sumB, '正官'), 'peer-month chart has no ZhengGuan topic');

// sections 差分：检索命中真实驱动章节正文。
const secsA = collectReading(officer, 'sections').records;
const secsB = collectReading(peer, 'sections').records;
const careerA = secsA.find(s => s.id === 'career');
const careerB = secsB.find(s => s.id === 'career');
assert.ok(careerA.text.includes('BZ-RULE-000022'), 'career section cites the retrieved card');
assert.ok(Array.isArray(careerA.retrieval_ids) && careerA.retrieval_ids.includes('BZ-RULE-000022'));
assert.ok(!careerB.text.includes('BZ-RULE-000022'), 'peer chart career section does not cite it');
assert.ok(careerA.text.includes('判定'), 'decision state is shown, not bare ids');
// 判定状态来自逐卡决策：022 完整条件未编码，保持 insufficient_evidence，不冒认。
assert.ok(careerA.text.includes('insufficient_evidence'));
const strengthA = secsA.find(s => s.id === 'strength');
assert.ok(strengthA.retrieval_ids.includes('BZ-RULE-000022'), 'month main-qi topic annotates the strength section');

// evidence_pack deep 记录：带结构化元数据（仍无卡片正文）；浅记录保持与 corplay_analyze 相等。
const pack = collectReading(officer, 'evidence_pack').records;
const kr = pack.find(r => r.id === 'knowledge-retrieval');
assert.equal(kr.result.status, 'APPROVED_CATALOG_LOOKUP');
const shallowFromAnalyze = callTool('corplay_analyze', officer).knowledge_retrieval;
assert.deepEqual(kr.result, shallowFromAnalyze, 'shallow record stays equal to corplay_analyze');
const kd = pack.find(r => r.id === 'knowledge-retrieval-deep');
assert.equal(kd.result.status, 'APPROVED_CATALOG_LOOKUP');
const deep22 = kd.result.topics.flatMap(t => t.rules ?? []).find(r => r.rule_id === 'BZ-RULE-000022');
assert.ok(deep22, 'deep retrieval present');
assert.equal(deep22.title, '论正官');
assert.ok(Array.isArray(deep22.conditions) && deep22.conditions.length > 0);
assert.ok(deep22.pages.includes('pdf:212'));
assert.ok(!JSON.stringify(kd).includes('通俗结论'), 'card prose stays out of the strict track');

// 流派隔离：朱鹊桥请求的检索 scope 不返回 approved 目录命中。
const zhu = callTool('corplay_report', { ...officer, analysis_school: '朱鹊桥', delivery: { view: 'summary' } });
assert.ok(zhu.knowledge_retrieval.topics.every(t => t.rule_ids.length === 0), 'school isolation on retrieval');
console.log('Retrieval linkage: differential charts drive topics, section text, decision states and deep evidence PASS');

const roots = callTool('corplay_analyze', {...officer, question:'八字里木的根在哪，为什么不能光看出生季节？'});
assert.equal(roots.knowledge_retrieval.question_scope.section, 'strength');
assert.ok(roots.knowledge_retrieval.question_scope.rule_ids.includes('BZ-RULE-000019'));
assert.ok(roots.knowledge_retrieval.question_scope.rule_ids.includes('BZ-RULE-000001'));
const rootSchool = callTool('corplay_analyze', {...officer, analysis_school:'渊海子平', question:'看看有没有通根'});
assert.ok(rootSchool.knowledge_retrieval.question_scope.rule_ids.includes('BZ-RULE-000019'));
assert.ok(!rootSchool.knowledge_retrieval.question_scope.rule_ids.includes('BZ-RULE-000001'));
