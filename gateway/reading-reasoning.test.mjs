import assert from 'node:assert/strict';
import { callTool } from './product.mjs';
import { collectReading } from './reading-export.mjs';
import { SYNTHETIC_CASES } from './synthetic-cases.mjs';

const baseline = SYNTHETIC_CASES['synthetic-2020-male-001'];
const shen = { ...baseline, birth_datetime: '2020-09-18T12:00:00', analysis_school: '沈氏子平真诠' };
const read = request => collectReading(request, 'reasoning').records;
assert.ok(callTool('corplay_analyze', shen).available_views.includes('reasoning'));
const [chain] = read(shen);
assert.equal(chain.id, 'shen-support');
assert.equal(chain.status, 'conditional_guidance');
assert.equal(chain.pattern, '正官格');
assert.deepEqual(chain.citations.map(c => c.rule_id), ['BZ-RULE-000052', 'BZ-RULE-000053']);
assert.deepEqual(chain.citations.map(c => c.pages), [['pdf:10', 'pdf:11'], ['pdf:15']]);
assert.deepEqual(chain.discouraged_support, ['比肩', '劫财', '羊刃']);
assert.deepEqual(chain.observations, [{ path: '/facts/pillars/1/ss', value: '劫财' }]);
assert.equal(chain.checks.find(c => c.id === 'strength').result, 'unknown');
assert.equal(chain.checks.find(c => c.id === 'pattern_formation').result, 'unknown');
assert.ok(!read({ ...shen, analysis_school: '渊海子平' }).some(r => r.id === 'shen-support'));
assert.equal(read({ ...baseline, analysis_school: '沈氏子平真诠' })[0].status, 'insufficient_evidence');
assert.equal(read({ ...shen, analysis_school: '梁湘润' })[0].school, '沈氏子平真诠');
console.log('Source-bound Shen reasoning: dependency, blockers, citations and school isolation PASS');

const liang = { ...baseline, birth_datetime: '2020-09-10T12:00:00', analysis_school: '梁湘润' };
const warming = read(liang).find(record => record.id === 'liang-seasonal-priority');
assert.equal(warming.example_stem, '壬');
assert.deepEqual(warming.citations.map(c => [c.rule_id, c.pages]), [['BZ-RULE-000048', ['pdf:26']]]);
assert.equal(warming.checks.find(c => c.id === 'example_stem_presence').result, 'fail');
assert.equal(warming.checks.find(c => c.id === 'overall_selection').result, 'unknown');
assert.equal(read({ ...liang, analysis_school: '沈氏子平真诠' }).some(r => r.id === warming.id), false);
assert.equal(read({ ...liang, analysis_school: 'all' }).some(r => r.id === warming.id), true);
const hidden = read({ ...liang, birth_datetime: '2020-09-10T22:00:00' }).find(r => r.id === warming.id);
assert.equal(hidden.checks.find(c => c.id === 'example_stem_presence').result, 'pass');
assert.ok(hidden.observations.some(o => o.path.startsWith('/facts/pillars/3/cg/') && o.value === '壬'));

console.log('Source-bound Liang reasoning: exact example, stem presence and school isolation PASS');

const yuan = {...liang, birth_datetime:'2020-09-10T22:00:00',analysis_school:'渊海子平'};
const yuanRecords = read(yuan);
const correction = yuanRecords.find(r => r.id === 'yuanhai-stage-counterexample');
assert.equal(correction.citations[0].rule_id,'BZ-RULE-000021');
assert.equal(correction.checks.find(c=>c.id==='overall_strength').result,'unknown');
assert.ok(correction.observations.some(x=>x.path==='/facts/pillars/3/cgss/1'&&x.value==='偏印'));
assert.ok(!read({...yuan, birth_datetime:'2020-09-10T12:00:00'}).some(r=>r.id===correction.id));
const year = yuanRecords.find(r=>r.id==='yuanhai-timing-2030');
assert.equal(year.citations[0].rule_id,'BZ-RULE-000036');
assert.equal(year.checks.find(c=>c.id==='rescue').result,'unknown');
assert.equal(year.year_controls_day,false);
assert.equal(year.day_controls_year,true);
assert.equal(year.periods[0].year_controls_luck,false);
assert.equal(year.periods[0].luck_controls_year,true);
assert.equal(yuanRecords.find(r=>r.id==='yuanhai-timing-2032').periods[0].year_controls_luck,true);
assert.deepEqual(yuanRecords.find(r=>r.id==='yuanhai-timing-2026').periods,[]);
const split = read({...yuan,ref_year:2039}).find(r=>r.id==='yuanhai-timing-2039');
assert.equal(split.periods.length,2);
assert.equal(split.periods[0].end_exclusive,split.periods[1].start_inclusive);
for(const period of year.periods) assert.ok(period.start_inclusive < period.end_exclusive);
assert.ok(!read({...yuan,analysis_school:'沈氏子平真诠'}).some(r=>r.id===year.id));
console.log('Yuanhai reasoning: stage counterexample, timing directions and rescue gates PASS');

const select = (section, cursor) => callTool('corplay_analyze',{
  ...yuan,delivery:{view:'reasoning',section,page_size:1,...(cursor&&{cursor})},
});
const selected=select('yuanhai-timing-2030');
assert.ok(selected.items.every(item=>item.record_id==='yuanhai-timing-2030'));
assert.throws(()=>select('yuanhai-timing-2032',selected.pagination.next_cursor),{code:'E_INVALID_CURSOR'});
assert.throws(()=>select('ziwei-or-unknown'),{code:'E_SCHEMA'});
