import assert from 'node:assert/strict';
process.env.CORPLAY_ENABLE_RESEARCH_ZIWEI = '1';
const { callTool } = await import('./product.mjs');
const { SYNTHETIC_CASES } = await import('./synthetic-cases.mjs');

const birth = SYNTHETIC_CASES['synthetic-2020-male-001'];
const out = callTool('corplay_compare', { birth, reference_date: '2026-06-15', leap_month_policy: 'split' });

assert.equal(out.api_version, 'corplay.compare.research.v1');
assert.equal(out.comparison.status, 'insufficient_evidence');
assert.equal(out.comparison.domains.length, 6);
assert.deepEqual(out.comparison.domains.map(d => d.domain), ['personality', 'parents', 'career', 'wealth', 'marriage', 'children']);

for (const d of out.comparison.domains) {
  assert.equal(d.status, 'insufficient_evidence');
  assert.equal(d.agreement, null);
  assert.equal(d.ziwei.structure_only, true);
  assert.ok(Array.isArray(d.bazi.observations) && Array.isArray(d.ziwei.major_stars));
  assert.ok(d.checks.every(c => c.result === 'unknown'));
  assert.ok(d.limitations.some(x => x.includes('不投票')));
}

// 宫位实际对上：财帛宫与官禄宫存在且给出来支。
const wealth = out.comparison.domains.find(d => d.domain === 'wealth');
assert.equal(wealth.ziwei.palace, '财帛');
assert.ok(wealth.ziwei.palace_branch, 'palace branch present');

// 术语不互混：八字侧观察不含紫微星名；紫微侧星曜串不含十神名（星曜「七杀」同名异义放行）。
const shenNames = ['紫微', '天机', '太阳', '武曲', '天同', '廉贞', '天府', '太阴', '贪狼', '巨门', '天相', '天梁', '破军'];
const godNames = ['正官', '正印', '偏印', '正财', '偏财', '食神', '伤官', '比肩', '劫财'];
for (const d of out.comparison.domains) {
  for (const obs of d.bazi.observations) {
    assert.ok(!shenNames.some(s => obs.includes(s)), 'bazi observation must not contain ziwei star names: ' + obs);
  }
  for (const star of d.ziwei.major_stars) {
    assert.ok(!godNames.some(g => star.includes(g)), 'ziwei star must not contain ten-god names: ' + star);
  }
}
console.log('Domain comparison: six domains, structure-only, no term mixing and no agreement claims PASS');

const analyze = callTool('corplay_analyze', birth);
assert.deepEqual(out.bazi.analysis_identity, analyze.identity);
const career = out.comparison.domains.find(d => d.domain === 'career');
assert.ok(career.bazi.conditions.length);
assert.ok(career.bazi.conditions.every(item => item.rule_id && item.checks.some(check=>check.result==='unknown')));
assert.ok(Array.isArray(career.ziwei.candidate_rules));
const filtered = callTool('corplay_compare', {birth:{...birth,analysis_school:'朱鹊桥'},
  reference_date:'2026-06-15',leap_month_policy:'split'});
assert.ok(filtered.comparison.domains.every(domain=>domain.bazi.conditions.length===0));
assert.equal(filtered.comparison.status,'insufficient_evidence');

const ziweiBirth={calendar:'solar',date:'1970-03-01',time_index:6,sex:'male',leap_month_policy:'split',reference_date:'2026-06-15'};
const withNeighbors=callTool('corplay_ziwei',ziweiBirth);
const neighborQuote=withNeighbors.classical.quotes.find(quote=>quote.quote_id==='ZW-V3-YANGTUO-01');
assert.ok(withNeighbors.rule_checks.some(rule=>rule.rule_id==='ZW-QS-P0004'));
assert.equal(neighborQuote.document_url,'https://zh.wikisource.org/w/index.php?oldid=2268626');
assert.equal(neighborQuote.document_sha256,withNeighbors.classical.document.document_sha256_3);
const other=callTool('corplay_ziwei',{...ziweiBirth,date:'2024-06-04',time_index:9});
assert.ok(!other.classical.quotes.some(quote=>quote.quote_id==='ZW-V3-YANGTUO-01'));

const careerFocus=callTool('corplay_ziwei',{...ziweiBirth,question:'工作如何'});
const wealthFocus=callTool('corplay_ziwei',{...ziweiBirth,question:'想看财运'});
assert.deepEqual(careerFocus.facts,wealthFocus.facts);
assert.equal(careerFocus.palace.name,'官禄');
assert.equal(wealthFocus.palace.name,'财帛');
assert.equal(callTool('corplay_ziwei',{...ziweiBirth,question:'工作与财运'}).question_scope.status,'ambiguous');
const comparison=callTool('corplay_compare',{birth,reference_date:'2026-06-15',leap_month_policy:'split',question:'工作如何'});
assert.equal(comparison.comparison.question_scope.domain,'career');
assert.equal(comparison.comparison.question_scope.bazi_retrieval.section,'career');
assert.deepEqual(comparison.bazi.pillars,out.bazi.pillars);
assert.equal(comparison.comparison.domains.length,6);
assert.ok(careerFocus.question_scope.classical.quotes.length);
assert.ok(wealthFocus.question_scope.classical.quotes.length);
for (const [prefix,focused] of [['CAREER',careerFocus],['WEALTH',wealthFocus]]) {
  for (const quote of focused.question_scope.classical.quotes) {
    assert.ok(quote.quote_id.startsWith('ZW-PALACE-'+prefix));
    assert.ok(focused.palace.majorStars.some(star=>quote.title.endsWith('·'+star.name)));
    assert.equal(quote.document_sha256,focused.classical.document.document_sha256);
    assert.notEqual(quote.document_sha256,neighborQuote.document_sha256);
  }
}

// 六域双侧（接力 18f03fe 项②）：每域附八字领域条件与紫微宫位引文；性格/父母等新四域可用。
process.env.CORPLAY_ENABLE_RESEARCH_ZIWEI = '1';
const out6 = callTool('corplay_compare', { birth, reference_date: '2026-06-15', leap_month_policy: 'split', question: '想看事业和财运' });
for (const d of out6.comparison.domains) {
  const pp = d.ziwei.palace_passages;
  assert.ok(['research_only', 'no_matching_passage', 'quote_layer_pending', 'integrity_error'].includes(pp.status), 'palace passages status honest: ' + d.domain);
  if (pp.status === 'research_only') {
    assert.ok(pp.quotes.length > 0 && pp.quotes.every(q => q.locator && q.paras[0]), 'quoted passages carry locators');
    assert.ok(pp.quotes.every(q => q.title.startsWith('卷二·')), 'passages cite the pinned volume-two revision');
  }
  assert.ok(Array.isArray(d.bazi.conditions), 'bazi domain conditions attached');
}
const rich = out6.comparison.domains.filter(d => d.ziwei.palace_passages.status === 'research_only');
assert.ok(rich.length >= 4, 'at least four domains retrieve real passages on this chart: ' + rich.map(d => d.domain).join(','));
const set = new Set(rich.map(d => d.domain));
assert.ok(set.has('career') && set.has('wealth') && set.has('marriage') && set.has('children'), 'the four previously-missing domains are covered');
console.log('Six-domain both-side evidence PASS');

const renTransforms = callTool('corplay_ziwei',{
  calendar:'solar',date:'2002-09-13',sex:'male',time_index:5,leap_month_policy:'split',
  reference_date:'2026-12-01',question:'紫微看生年四化，各家有差异吗？',
});
assert.equal(renTransforms.question_scope.domain, 'natal_transformations');
assert.equal(renTransforms.question_scope.comparison.birth_year_stem, '壬');
assert.deepEqual(renTransforms.question_scope.comparison.differences, [{kind:'科',book:'天府',engine:'左辅'}]);
assert.equal(renTransforms.question_scope.comparison.source.quote_id, 'ZW-SIHUA-01');

const mixedCareer = callTool('corplay_compare',{
  birth:{...birth,birth_datetime:'1988-10-17T11:00:00',sex:'female'},
  reference_date:'2026-12-01',leap_month_policy:'split',question:'用八字和紫微一起谈事业',
}).comparison.domains.find(d=>d.domain==='career');
assert.equal(mixedCareer.ziwei.source_conditions.find(c=>c.id==='tianxiang_wuqu_same_palace').result,'pass');
assert.equal(mixedCareer.synthesis.status,'different_conditions');
assert.equal(mixedCareer.synthesis.shared_conclusion,'insufficient_evidence');
assert.ok(!comparison.comparison.domains.find(d=>d.domain==='career').ziwei.source_conditions
  .some(c=>c.id==='tianxiang_wuqu_same_palace' && c.result==='pass'));

const familyScope = callTool('corplay_compare',{
  birth,reference_date:'2026-06-15',leap_month_policy:'split',question:'想看两套命盘的家庭因素',
}).comparison.question_scope;
assert.equal(familyScope.status,'family_domains');
assert.deepEqual(familyScope.domains,['parents','marriage','children']);

// 整改③（2026-12-01）：证据级一致/分歧判定——两侧都有已判定前提时不再固定 null；
// 缺侧时 null 且必须指名缺哪条依据。正例/双方向反例/不足例各一，证明结果随盘面变化。
const mkBirth = (dt, sex) => ({ ...birth, birth_datetime: dt, sex });
const agree = (dt, sex, domain) => callTool('corplay_compare', { birth: mkBirth(dt, sex), reference_date: '2026-06-15', leap_month_policy: 'split' })
  .comparison.domains.find(d => d.domain === domain);

// 正例：C01 盘（1988-10-17 女）事业——八字十神前提 pass + 紫微 天相武曲同宫 pass。
const consistent = agree('1988-10-17T11:00:00', 'female', 'career');
assert.equal(consistent.agreement, null);
assert.equal(consistent.premise_comparison.kind, 'both_premises_hold');
assert.equal(consistent.status, 'insufficient_evidence');
assert.ok(consistent.ziwei.source_conditions.every(c => c.quote_phrase), 'ziwei premises cite verbatim quote phrases');

// 反例 A：2024-06-04 男 事业——八字前提 pass、紫微天相武曲同宫 fail → divergent（八字侧成立）。
const divergentA = agree('2024-06-04T18:00:00', 'male', 'career');
assert.equal(divergentA.agreement, null);
assert.equal(divergentA.premise_comparison.holds_side, 'bazi');
assert.equal(divergentA.premise_comparison.kind, 'premise_applicability_differs');

// 反例 B：1994-10-29 男 财运——八字前提 fail、紫微 天相武曲同宫 pass → divergent（紫微侧成立）。
const divergentB = agree('1994-10-29T08:00:00', 'male', 'wealth');
assert.equal(divergentB.agreement, null);
assert.equal(divergentB.premise_comparison.holds_side, 'ziwei');

// 不足例：2020-01-15 男（上面第一个块断言 agreement=null）——缺侧必须指名缺口。
const insufficient = out.comparison.domains.find(d => d.premise_comparison?.missing);
assert.ok(insufficient.premise_comparison.missing, 'insufficient domain names missing evidence');
assert.ok(Object.values(insufficient.premise_comparison.missing).every(t => typeof t === 'string' && t.length > 10), 'missing entries are explanatory');

// 有可核前提的两侧也须保留观点证据不足。
for (const dt of ['1988-10-17T11:00:00', '2024-06-04T18:00:00', '1994-10-29T08:00:00', '2020-01-15T00:00:00']) {
  const cmp = callTool('corplay_compare', { birth: mkBirth(dt, dt.startsWith('1988')||dt.startsWith('2006')?'female':'male'), reference_date: '2026-06-15', leap_month_policy: 'split' });
  for (const d of cmp.comparison.domains) {
    assert.equal(d.agreement, null);
    assert.equal(d.status, 'insufficient_evidence');
    const hasBoth = !d.premise_comparison?.missing;
    const bp = d.premise_comparison?.bazi?.premises ?? [];
    const zp = d.premise_comparison?.ziwei?.premises ?? [];
    assert.equal(hasBoth, d.premise_comparison?.kind !== undefined, 'agreement/basis coherence for ' + d.domain + '@' + dt);
    if (hasBoth) assert.ok(bp.length > 0 && zp.length > 0, 'non-null agreement requires evaluated premises both sides: ' + d.domain + '@' + dt);
    assert.equal(d.synthesis.shared_conclusion, 'insufficient_evidence', 'no domain conclusion ever asserted: ' + d.domain);
  }
}
console.log('Premise comparison and traditional viewpoint separation PASS');
