import assert from 'node:assert/strict';
import { callTool } from './product.mjs';
import { tiaohouLookup } from './reading-conditions.mjs';
import { collectReading } from './reading-export.mjs';
import { SYNTHETIC_CASES } from './synthetic-cases.mjs';

const base = SYNTHETIC_CASES['synthetic-2020-male-001'];
const read = request => collectReading(request, 'reasoning').records;
const req = (birth, school) => ({ ...base, ...(birth ? { birth_datetime: birth } : {}), ...(school ? { analysis_school: school } : {}) });

// Verified pillars (engine, Node 22.23.5):
// 2024-02-20T12:00 -> 甲辰 丙寅 甲寅 庚午 (prev=雨水)
// 2024-07-09T12:00 -> 甲辰 辛未 甲戌 庚午 (prev=小暑)
// 2024-09-27T14:00 -> 甲辰 癸酉 甲午 辛未 (prev=秋分)
// 2024-09-17T14:00 -> 甲辰 癸酉 甲申 辛未 (prev=白露)
// 2020-09-28T12:00 -> 庚子 乙酉 甲戌 庚午 (prev=秋分)

// Seasonal strength table: only the three source-verified rows assert a state.
const spring = read({ ...base, birth_datetime: '2024-02-20T12:00:00' }).find(r => r.id === 'wang-seasonal');
assert.equal(spring.season, '春');
assert.equal(spring.day_master_state, '王');
assert.equal(spring.day_master_element, '木');
assert.equal(spring.checks.find(c => c.id === 'month_row_in_source').result, 'pass');
assert.equal(spring.checks.find(c => c.id === 'overall_strength').result, 'unknown');
assert.deepEqual(spring.citations.map(c => c.rule_id), ['BZ-RULE-000001']);
const sixth = read({ ...base, birth_datetime: '2024-07-09T12:00:00' }).find(r => r.id === 'wang-seasonal');
assert.equal(sixth.season, '六月');
assert.equal(sixth.day_master_state, '囚');
const outOfTable = read({ ...base, birth_datetime: '2024-10-27T12:00:00' }).find(r => r.id === 'wang-seasonal');
assert.equal(outOfTable.season, null);
assert.equal(outOfTable.day_master_state, null);
assert.equal(outOfTable.checks.find(c => c.id === 'month_row_in_source').result, 'unknown');
assert.equal(outOfTable.status, 'insufficient_evidence');
assert.ok(!read(req('2024-02-20T12:00:00', '朱鹊桥')).some(r => r.id === 'wang-seasonal'), 'school isolation');
assert.ok(read(req('2024-02-20T12:00:00', '五行大义')).some(r => r.id === 'wang-seasonal'));
console.log('Seasonal strength observations: source-verified rows, unknown rows and school isolation PASS');

// Month-branch changSheng lookup stays a table read.
const stageSpring = read({ ...base, birth_datetime: '2024-02-20T12:00:00' }).find(r => r.id === 'changsheng-month');
assert.equal(stageSpring.stage, '临官');
assert.equal(stageSpring.checks.find(c => c.id === 'overall_strength').result, 'unknown');
assert.deepEqual(stageSpring.citations.map(c => c.rule_id), ['BZ-RULE-000012']);
const stageYou = read({ ...base, birth_datetime: '2024-09-27T14:00:00' }).find(r => r.id === 'changsheng-month');
assert.equal(stageYou.stage, '胎');
assert.ok(!read(req('2024-09-27T14:00:00', '朱鹊桥')).some(r => r.id === 'changsheng-month'), 'school isolation');
console.log('Month changSheng lookup: table value and school isolation PASS');

// Roots / peers stay presence observations without a strength score.
const rooted = read({ ...base, birth_datetime: '2024-02-20T12:00:00' }).find(r => r.id === 'roots-peers');
const rootStems = rooted.observations.filter(o => o.kind === 'root').map(o => o.pos + o.zhi + o.stem);
assert.deepEqual(rootStems.sort(), ['年柱辰乙', '月柱寅甲', '日柱寅甲'].sort());
assert.equal(rooted.observations.filter(o => o.kind === 'peer').length, 1);
assert.equal(rooted.checks.find(c => c.id === 'overall_strength').result, 'unknown');
assert.ok(!read(req('2024-02-20T12:00:00', '朱鹊桥')).some(r => r.id === 'roots-peers'), 'school isolation');
console.log('Roots and peers observations: presence-only with unknown strength PASS');

// ZhengGuan formation path A (after Zhongqi) stays classification-only.
const clean = read({ ...base, birth_datetime: '2024-09-27T14:00:00' }).find(r => r.id === 'zhenguan-pattern');
assert.equal(clean.pattern, '正官格');
assert.equal(clean.status, 'conditional_guidance');
assert.equal(clean.formation.result, 'pass');
assert.equal(clean.formation.path, 'A');
assert.deepEqual(clean.breaking, []);
assert.equal(clean.checks.find(c => c.id === 'officer_pure_one').result, 'pass');
assert.equal(clean.checks.find(c => c.id === 'verified_strength').result, 'unknown');
assert.equal(clean.checks.find(c => c.id === 'rescue').result, 'unknown');
assert.equal(clean.checks.find(c => c.id === 'year_luck').result, 'unknown');
const cleanCites = clean.citations.map(c => c.rule_id);
assert.ok(cleanCites.includes('BZ-RULE-000022'));
assert.deepEqual(clean.citations.find(c => c.rule_id === 'BZ-RULE-000022').pages, ['pdf:212', 'pdf:213']);

// Broken observation: visible QiSha twice plus You-Xu harm on the month branch.
const broken = read({ ...base, birth_datetime: '2020-09-28T12:00:00' }).find(r => r.id === 'zhenguan-pattern');
assert.equal(broken.status, 'pattern_broken_observation');
assert.equal(broken.formation.path, 'A');
const brokenIds = broken.breaking.map(b => b.id).sort();
assert.deepEqual(brokenIds, ['month_harm', 'qi_sha_mix']);
assert.ok(broken.breaking.every(b => b.result === 'fail' && b.reason.includes('pdf:263')));
assert.equal(broken.checks.find(c => c.id === 'rescue').result, 'unknown');

// Outside the two encoded paths: formation stays unknown, never fabricates the name.
const beforeZhongqi = read({ ...base, birth_datetime: '2024-09-17T14:00:00' }).find(r => r.id === 'zhenguan-pattern');
assert.equal(beforeZhongqi.status, 'insufficient_evidence');
assert.equal(beforeZhongqi.formation.result, 'unknown');
const otherMonth = read({ ...base, birth_datetime: '2024-07-09T12:00:00' }).find(r => r.id === 'zhenguan-pattern');
assert.equal(otherMonth.status, 'insufficient_evidence');

// Non-Jia day masters and non-Yuanhai schools produce no record.
assert.ok(!read(base).some(r => r.id === 'zhenguan-pattern'), 'non-Jia day master has no encoded pattern');
for (const school of ['朱鹊桥', '沈氏子平真诠', '梁湘润']) {
  assert.ok(!read(req('2024-09-27T14:00:00', school)).some(r => r.id === 'zhenguan-pattern'), 'school isolation: ' + school);
}
assert.ok(read(req('2024-09-27T14:00:00', '渊海子平')).some(r => r.id === 'zhenguan-pattern'));
console.log('ZhengGuan pattern: source paths, breaking observations, unknowns and school isolation PASS');

// Section text reflects the narrow additions; 26-card decisions unchanged.
const sections = collectReading({ ...base, birth_datetime: '2024-09-27T14:00:00' }, 'sections').records;
assert.ok(sections.find(s => s.id === 'strength').text.includes('窄范围补充'));
const legacy = await import('./service.mjs');
const audit = legacy.callTool('wenzhen_analyze', { ...base, birth_datetime: '2024-09-27T14:00:00' });
assert.equal(audit.rule_evaluations.length, 26);
assert.equal(audit.rule_evaluations.find(x => x.rule_id === 'BZ-RULE-000022').condition_result, 'insufficient_evidence');
console.log('Strength section note and unchanged 26-card decisions PASS');

// QiSha: hour-stem path (Shi-Shang Yi-Wei Gui) and month-branch main-qi path.
// 甲辰 丙寅 甲辰 庚午 (2024-02-10T12:00): hour QiSha unique, ShiShen control visible.
const shishang = read({ ...base, birth_datetime: '2024-02-10T12:00:00' }).find(r => r.id === 'qisha-shishang');
assert.equal(shishang.pattern, '时上一位贵格');
assert.equal(shishang.checks.find(c => c.id === 'uniqueness').result, 'pass');
assert.equal(shishang.checks.find(c => c.id === 'control_presence').result, 'pass');
assert.equal(shishang.checks.find(c => c.id === 'clash_yangren_exclusion').result, 'not_applicable');
assert.equal(shishang.checks.find(c => c.id === 'verified_strength').result, 'unknown');
assert.ok(!read({ ...base, birth_datetime: '2024-02-10T12:00:00' }).some(r => r.id === 'qisha-yueshang'), 'month main qi is not QiSha');

// 甲辰 壬申 甲寅 庚午 (2024-08-18T12:00): month main-qi QiSha with Yin-Shen clash.
const monthSha = read({ ...base, birth_datetime: '2024-08-18T12:00:00' }).find(r => r.id === 'qisha-yueshang');
assert.equal(monthSha.pattern, '月上偏官');
assert.equal(monthSha.checks.find(c => c.id === 'single_kill').result, 'pass');
assert.equal(monthSha.checks.find(c => c.id === 'month_clash').result, 'fail');
assert.ok(monthSha.citations.some(c => c.rule_id === 'BZ-RULE-000008'));
assert.equal(monthSha.checks.find(c => c.id === 'rescue').result, 'unknown');
const bothHour = read({ ...base, birth_datetime: '2024-08-18T12:00:00' }).find(r => r.id === 'qisha-shishang');
assert.equal(bothHour.checks.find(c => c.id === 'uniqueness').result, 'pass');
assert.equal(bothHour.checks.find(c => c.id === 'control_presence').result, 'pass');

// 庚子 乙酉 甲戌 庚午 (2020-09-28T12:00): hour QiSha but year stem repeats it.
const repeated = read({ ...base, birth_datetime: '2020-09-28T12:00:00' }).find(r => r.id === 'qisha-shishang');
assert.equal(repeated.checks.find(c => c.id === 'uniqueness').result, 'fail');
assert.ok(!read({ ...base, birth_datetime: '2020-09-28T12:00:00' }).some(r => r.id === 'qisha-yueshang'), 'You month is the officer bureau, not the kill');

// No QiSha on the base chart (hour stem is ZhengCai for a Ding master); school isolation.
assert.ok(!read(base).some(r => r.id.startsWith('qisha-')), 'no QiSha chain without the pattern');
for (const school of ['朱鹊桥', '沈氏子平真诠', '梁湘润']) {
  assert.ok(!read(req('2024-08-18T12:00:00', school)).some(r => r.id.startsWith('qisha-')), 'school isolation: ' + school);
}
console.log('QiSha pattern: two paths, uniqueness, control and school isolation PASS');

// CaiGe and ShiShen: card-scoped triggers with recorded breaking factors.
const chai = read({ ...base, birth_datetime: '1972-01-14T12:00:00' }).find(r => r.id === 'caige');
assert.equal(chai.pattern, '财格');
assert.equal(chai.checks.find(c => c.id === 'peer_seizure').result, 'pass');
assert.equal(chai.checks.find(c => c.id === 'officer_presence').result, 'pass');
assert.equal(chai.checks.find(c => c.id === 'verified_strength').result, 'unknown');
const chaiSeized = read({ ...base, birth_datetime: '1972-01-14T02:00:00' }).find(r => r.id === 'caige');
assert.equal(chaiSeized.checks.find(c => c.id === 'peer_seizure').result, 'fail');
assert.ok(chaiSeized.checks.find(c => c.id === 'peer_seizure').reason.includes('pdf:219'));

const daoshi = read({ ...base, birth_datetime: '1972-06-12T02:00:00' }).find(r => r.id === 'shishen');
assert.equal(daoshi.checks.find(c => c.id === 'dao_shi').result, 'fail');
assert.ok(daoshi.checks.find(c => c.id === 'dao_shi').reason.includes('pdf:220'));
const cleanFood = read({ ...base, birth_datetime: '2024-02-10T12:00:00' }).find(r => r.id === 'shishen');
assert.equal(cleanFood.checks.find(c => c.id === 'dao_shi').result, 'pass');
assert.equal(cleanFood.checks.find(c => c.id === 'seal_suppress').result, 'pass');
for (const school of ['朱鹊桥', '沈氏子平真诠', '梁湘润']) {
  assert.ok(!read(req('1972-06-12T02:00:00', school)).some(r => r.id === 'caige' || r.id === 'shishen'), 'school isolation: ' + school);
}
console.log('CaiGe and ShiShen: card triggers, breaking factors and school isolation PASS');

// The normal report consumes the same evidence-backed record exposed in the
// reasoning view. An unsupported seasonal row remains explicitly unknown.
for (const birth of ['2024-02-20T12:00:00', '2024-10-27T12:00:00']) {
  const request = req(birth, '五行大义');
  const chain = read(request).find(record => record.id === 'wang-seasonal');
  const summary = callTool('corplay_report', request);
  assert.deepEqual(summary.observations, [
    {
      id: chain.id, school: chain.school, status: chain.status, text: chain.interpretation,
      facts_paths: chain.facts_paths, rule_ids: ['BZ-RULE-000001'],
    },
  ]);
  const strength = collectReading(request, 'sections').records.find(record => record.id === 'strength');
  assert.ok(strength.text.includes(chain.interpretation));
  assert.deepEqual(strength.reasoning_ids, [chain.id]);
}
assert.deepEqual(callTool('corplay_analyze', req('2024-02-20T12:00:00', '朱鹊桥')).observations, []);

const seal = req('2024-11-16T12:00:00','渊海子平');
const candidateSeal = read({...seal,analysis_mode:'research'}).find(record=>record.id==='yinshou-month-source');
assert.equal(candidateSeal?.status,'research_only');
assert.equal(candidateSeal?.checks.find(item=>item.id==='explicit_month_example').result,'pass');
assert.equal(candidateSeal?.checks.find(item=>item.id==='full_pattern_formation').result,'unknown');
assert.equal(candidateSeal?.candidate_source.version,'Wikisource oldid 2593607');
assert.ok(!read(seal).some(record=>record.id==='yinshou-month-source'));
assert.ok(!read({...req('2024-09-17T12:00:00','渊海子平'),analysis_mode:'research'}).some(record=>record.id==='yinshou-month-source'));
assert.ok(!read({...seal,analysis_school:'沈氏子平真诠',analysis_mode:'research'}).some(record=>record.id==='yinshou-month-source'));

// A 闭环：调候查读链（差分）与整盘综合链（unknown 保全）。
const you = read({ ...base, birth_datetime: '2024-09-27T14:00:00' }).find(r => r.id === 'tiaohou-lookup');
assert.equal(you.lookup_key, '甲酉');
assert.ok(you.yongshen_candidates.length > 0, 'table hit gives candidates');
assert.equal(you.checks.find(c => c.id === 'table_hit').result, 'pass');
assert.equal(you.checks.find(c => c.id === 'application').result, 'unknown');
assert.equal(you.scope, 'lookup_only');
const yin = read({ ...base, birth_datetime: '2024-02-20T12:00:00' }).find(r => r.id === 'tiaohou-lookup');
assert.equal(yin.lookup_key, '甲寅');
assert.notDeepEqual(yin.yongshen_candidates, you.yongshen_candidates, 'differential: different month, different candidates');
assert.ok(!read(req('2024-09-27T14:00:00', '朱鹊桥')).some(r => r.id === 'tiaohou-lookup'), 'school isolation');

const integrated = read({ ...base, birth_datetime: '2024-09-27T14:00:00' }).find(r => r.id === 'bazi-integrated');
assert.deepEqual(integrated.pillars, ['甲辰', '癸酉', '甲午', '辛未']);
assert.ok(integrated.pattern_names.includes('zhenguan-pattern'), 'named pattern carried');
assert.ok(integrated.component_summary.some(s => s.chain === 'tiaohou-lookup'));
assert.ok(integrated.component_summary.reduce((n, s) => n + s.checks_unknown.length, 0) > 0, 'unknowns preserved');
assert.ok(integrated.checks.find(c => c.id === 'conditions_cited').result === 'pass');
const secsA = collectReading({ ...base, birth_datetime: '2024-09-27T14:00:00' }, 'sections').records;
assert.ok(secsA.find(s => s.id === 'useful').text.includes('调候表定候选「'), 'useful section carries the lookup');
console.log('A-loop: tiaohou differential, integrated summary with preserved unknowns, useful-section wiring PASS');

const withYears = read({ ...base, birth_datetime: '2024-09-27T14:00:00' }).find(r => r.id === 'bazi-integrated');
assert.ok(withYears.years_summary.length >= 10, 'yearly-luck summary present');
const y2030 = withYears.years_summary.find(y => y.year === 2030);
assert.ok(typeof y2030.year_controls_day === 'boolean' && Array.isArray(y2030.dayun_overlaps), 'year relations are engine facts');

// A-2：救应候选观察（pdf:263 字面）与喜忌条件式链（两向并列不下定论）。
const brokenChart = read({ ...base, birth_datetime: '2020-09-28T12:00:00' }).find(r => r.id === 'zhenguan-pattern');
assert.ok(brokenChart.rescue_candidates, 'broken pattern carries rescue candidates');
assert.deepEqual(brokenChart.rescue_candidates, [], 'the adjacent seal-and-wealth clause is inapplicable to officer rescue');
assert.equal(brokenChart.rescue_note.includes('印绶见财'), true);
const cleanChart = read({ ...base, birth_datetime: '2024-09-27T14:00:00' }).find(r => r.id === 'zhenguan-pattern');
assert.ok(!cleanChart.rescue_candidates, 'no rescue block without breaking factors');
const xiji = read({ ...base, birth_datetime: '2020-09-28T12:00:00' }).find(r => r.id === 'xiji-conditional');
assert.deepEqual(Object.keys(xiji.conditional_directions).sort(), ['if_body_strong', 'if_body_weak'], 'both directions stated');
assert.equal(xiji.checks.find(c => c.id === 'verified_strength').result, 'unknown');
assert.equal(xiji.checks.find(c => c.id === 'tiaohou_priority').result, 'unknown');
assert.equal(xiji.tiaohou_precedence.school, '梁湘润');
const yuanhaiXiji = read(req('2020-09-28T12:00:00','渊海子平')).find(r=>r.id==='xiji-conditional');
assert.equal(yuanhaiXiji.tiaohou_precedence,null);
assert.ok(!yuanhaiXiji.citations.some(c=>c.rule_id==='BZ-RULE-000048'));
const integrated2 = read({ ...base, birth_datetime: '2020-09-28T12:00:00' }).find(r => r.id === 'bazi-integrated');
assert.ok(integrated2.component_summary.some(s => s.chain === 'xiji-conditional'), 'integrated carries the xiji chain');
console.log('A-loop 2: rescue observations, two-direction xiji and integration PASS');

// 修前修后反例（用户指令 2）：解读数量/位置必须对回工具输出。
const rootsChart = read({ ...base, birth_datetime: '2024-09-27T14:00:00' }).find(r => r.id === 'roots-peers');
const rootList = rootsChart.observations.filter(o => o.kind === 'root');
assert.equal(rootList.length, 2, 'exactly two roots');
assert.deepEqual(rootList.map(o => o.pos + o.zhi + o.stem).sort(), ['年柱辰乙', '时柱未乙'].sort(), 'roots are 辰乙 and 未乙');
assert.ok(!rootList.some(o => o.pos.includes('午') || o.pos.includes('酉')), '午/酉 are not roots for a Jia master');
assert.ok(!rootsChart.interpretation.includes('三处'), 'the wrong three-root claim can never come back');
assert.ok(rootsChart.interpretation.includes('时柱未藏乙'), 'the hour branch IS a root');
const peerList = rootsChart.observations.filter(o => o.kind === 'peer');
const sealList = rootsChart.observations.filter(o => o.kind === 'seal');
assert.ok(peerList.every(o => !rootList.some(r => r.path === o.path)) && sealList.every(o => !rootList.some(r => r.path === o.path)), 'peers and seals are listed separately from roots');
console.log('Interpretation counterexample: two roots (chen-yi, wei-yi), peers/seals separate PASS');

assert.deepEqual(you.edition_check?.priority, ['丁','丙','庚']);
assert.deepEqual(you.yongshen_candidates, ['庚','丁','丙'], 'legacy lookup order is preserved');
assert.equal(you.edition_check.source.pdf_page, 33);
const woodException = you.edition_check.exceptions.find(item => item.id === 'wood_configuration');
assert.equal(woodException.pdf_page, 34);
assert.equal(woodException.checks.find(item => item.id === 'wood_triad_members_present').result, 'fail');
assert.equal(woodException.checks.find(item => item.id === 'peer_stem_visible').result, 'pass');
assert.equal(woodException.checks.find(item => item.id === 'wood_configuration_formed').result, 'unknown');
assert.deepEqual(woodException.priority, ['庚', '丁']);
const metalException = you.edition_check.exceptions.find(item => item.id === 'metal_configuration');
assert.equal(metalException.pdf_page, 34);
assert.deepEqual(metalException.checks.map(({id, result}) => [id, result]), [
  ['metal_triad_members_present', 'fail'],
  ['geng_visible', 'fail'],
  ['bing_or_ding_visible', 'fail'],
  ['metal_configuration_formed', 'unknown'],
  ['fire_controls_metal', 'unknown'],
]);
const structuralMetalExample = {
  input: { analysis_school: '穷通宝鉴' },
  facts: { pillars: [{gan:'庚', zhi:'巳'}, {gan:'乙', zhi:'酉'}, {gan:'甲', zhi:'寅'}, {gan:'丁', zhi:'丑'}] },
};
const [metalReading] = tiaohouLookup(structuralMetalExample, rule_id => ({rule_id}));
const metalChecks = metalReading.edition_check.exceptions.find(item => item.id === 'metal_configuration').checks;
assert.deepEqual(metalChecks.map(check => check.result), ['pass', 'pass', 'pass', 'unknown', 'unknown']);
assert.deepEqual(metalChecks[0].facts_paths, ['/facts/pillars/0/zhi', '/facts/pillars/1/zhi', '/facts/pillars/3/zhi']);
assert.equal(you.edition_check.conditions.find(c=>c.id==='gui_visible').result, 'pass');
assert.equal(you.edition_check.conditions.find(c=>c.id==='ding_visible').result, 'fail');
assert.equal(you.edition_check.conditions.find(c=>c.id==='gui_and_ding_visible').result, 'fail');
assert.equal(yin.edition_check, undefined, '甲酉 source is inapplicable to 甲寅');
assert.equal(read(req('2024-09-27T14:00:00','梁湘润')).find(r=>r.id==='tiaohou-lookup').edition_check, undefined);

const autumnWood = read({...base,birth_datetime:'2024-09-27T14:00:00'}).find(r=>r.id==='wang-seasonal');
assert.equal(autumnWood.day_master_state,'死');
assert.equal(autumnWood.edition_reference.pdf_page,36);
assert.equal(autumnWood.checks.find(c=>c.id==='overall_strength').result,'unknown');
const winterFire = read({...base,birth_datetime:'2005-01-03T08:00:00'}).find(r=>r.id==='wang-seasonal');
assert.equal(winterFire.day_master_state,'死');
assert.equal(winterFire.season,'冬');

const beforeAutumnEquinoxWithMetalTrine = birth_datetime =>
  read({...base,birth_datetime}).find(record=>record.id==='zhenguan-pattern').formation;
assert.equal(beforeAutumnEquinoxWithMetalTrine('2025-09-12T02:00:00').path,'C');
assert.equal(beforeAutumnEquinoxWithMetalTrine('2013-09-15T02:00:00').result,'unknown',
  'a visible Xin stem excludes the hidden-officer path even with Si-You-Chou present');

const jiaXuChart = {
  input: { analysis_school: '穷通宝鉴' },
  facts: { pillars: [
    { gan: '戊', zhi: '午' },
    { gan: '壬', zhi: '戌' },
    { gan: '甲', zhi: '寅' },
    { gan: '丁', zhi: '卯' },
  ] },
};
const [jiaXu] = tiaohouLookup(jiaXuChart, rule_id => ({ rule_id }));
assert.equal(jiaXu.edition_check?.source.pdf_page, 35);
assert.deepEqual(jiaXu.edition_check.source.pdf_pages, [35, 36, 37, 38, 39]);
const jiaXuChecks = Object.fromEntries(jiaXu.edition_check.conditions.map(check => [check.id, check]));
assert.deepEqual(jiaXuChecks.ding_and_ren_or_gui_visible.facts_paths, ['/facts/pillars/3/gan', '/facts/pillars/1/gan']);
assert.equal(jiaXuChecks.ding_and_ren_or_gui_visible.result, 'pass');
assert.equal(jiaXuChecks.wu_or_ji_visible.result, 'pass');
assert.equal(jiaXuChecks.geng_visible.result, 'fail');
const fire = jiaXu.edition_check.exceptions.find(entry => entry.id === 'fire_configuration');
assert.equal(fire.checks.find(check => check.id === 'fire_triad_members_present').result, 'pass');
assert.equal(fire.checks.find(check => check.id === 'fire_configuration_formed').result, 'unknown');
assert.equal(jiaXu.checks.find(check => check.id === 'application').result, 'unknown');

const jiaHaiChart = {
  input: { analysis_school: '穷通宝鉴' },
  facts: { pillars: [
    { gan: '庚', zhi: '申' },
    { gan: '丁', zhi: '亥' },
    { gan: '甲', zhi: '寅' },
    { gan: '壬', zhi: '辰' },
  ] },
};
const [jiaHai] = tiaohouLookup(jiaHaiChart, rule_id => ({ rule_id }));
assert.deepEqual(jiaHai.edition_check?.source.pdf_pages, [40, 41]);
assert.deepEqual(jiaHai.edition_check.priority, ['庚', '丙']);
assert.equal(jiaHai.edition_check.conditions.find(check => check.id === 'geng_and_ding_visible').result, 'pass');
assert.equal(jiaHai.edition_check.conditions.find(check => check.id === 'ren_visible').result, 'pass');
assert.equal(jiaHai.edition_check.conditions.find(check => check.id === 'wu_visible').result, 'fail');
assert.equal(jiaHai.edition_check.exceptions[0].checks.find(check => check.id === 'excess_ren_water').result, 'unknown');

const jiaZiChart = {
  input: { analysis_school: '穷通宝鉴' },
  facts: { pillars: [
    { gan: '庚', zhi: '申' }, { gan: '丁', zhi: '子' }, { gan: '甲', zhi: '寅' }, { gan: '癸', zhi: '辰' },
  ] },
};
const [jiaZi] = tiaohouLookup(jiaZiChart, rule_id => ({ rule_id }));
assert.deepEqual(jiaZi.edition_check?.source.pdf_pages, [41, 42, 43]);
assert.deepEqual(jiaZi.edition_check.priority, ['丁', '庚']);
const jiaZiChecks = Object.fromEntries(jiaZi.edition_check.conditions.map(check => [check.id, check]));
assert.equal(jiaZiChecks.geng_and_ding_visible.result, 'pass');
assert.equal(jiaZiChecks.gui_visible.result, 'pass');
assert.equal(jiaZiChecks.wu_or_ji_visible.result, 'fail');
const waterException = jiaZi.edition_check.exceptions.find(entry => entry.id === 'water_configuration');
assert.equal(waterException.checks.find(check => check.id === 'water_triad_members_present').result, 'pass');
assert.equal(waterException.checks.find(check => check.id === 'water_configuration_formed').result, 'unknown');

const [jiaChou] = tiaohouLookup({
  ...jiaZiChart,
  facts: { pillars: [
    {gan: '庚', zhi: '午'}, {gan: '丁', zhi: '丑'}, {gan: '甲', zhi: '辰'}, {gan: '癸', zhi: '酉'},
  ] },
}, rule_id => ({ rule_id }));
assert.deepEqual(jiaChou.edition_check?.source.pdf_pages, [43, 44, 45]);
assert.deepEqual(jiaChou.edition_check.priority, ['庚', '丁']);
assert.deepEqual(jiaChou.edition_check.conditions.map(check => check.result), ['pass', 'pass', 'pass']);
assert.equal(jiaChou.edition_check.exceptions[0].checks.find(check => check.id === 'gui_harms_ding').result, 'unknown');
