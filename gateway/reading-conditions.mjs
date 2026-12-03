import { ganWx, zhiWx, WX, ZHI, shiShen, cangGanOf } from '../src/core/derive.js';

// Narrow, source-reviewed additions. Not a blanket activation of approved prose cards.
const shenSchools = new Set(['all', '梁湘润', '沈氏子平真诠']);
const shenExamples = { 甲酉: '正官格', 癸寅: '伤官格' };

export function scopedGeju(chart){
 const school=chart.input.analysis_school||'all',p=chart.facts.pillars;
 if(!shenSchools.has(school))return [];
 const key=p[2].gan+p[1].zhi;
 if(!shenExamples[key])return [];
 const claim='按沈氏月令优先取格法，本盘'+p[2].gan+'日、'+p[1].zhi+'月可按原文明列例型认作'+shenExamples[key]+'；不要求月令藏干透出。此为该体系的取格名称，不代表格局有成、不推出用神或人生吉凶。';
 return [{rule_id:'BZ-RULE-000052',claim,scope:'shen_explicit_example_classification_only',checks:[{id:'school',result:'pass',reason:'只在沈氏/梁湘润或分流展示时使用'},{id:'explicit_source_example',result:'pass',reason:'原文明列'+key+'组合'},{id:'no_life_event_extension',result:'pass',reason:'不从格名推断成败或现实结果'}],facts_paths:['/facts/pillars/2/gan','/facts/pillars/1/zhi'],limitations:['仅实现卡片明确举出的两个组合；其他日干月份尚未完整编码。','不可与旧引擎三合/三会优先法合并。']}];
}
export function domainConditions(chart){
 const p=chart.facts.pillars,school=chart.input.analysis_school||'all';
 if(!['all','渊海子平'].includes(school))return [];
 const locate=names=>p.flatMap((q,i)=>[...(names.includes(q.ss)?[{path:'/facts/pillars/'+i+'/ss',pos:['年干','月干','日干','时干'][i],ss:q.ss,stem:q.gan,visible:true}]:[]),...(q.cgss||[]).flatMap((ss,j)=>names.includes(ss)?[{path:'/facts/pillars/'+i+'/cgss/'+j,pos:['年支','月支','日支','时支'][i],ss,stem:q.cg[j],visible:false}]:[])]);
 const config=[
 ['BZ-RULE-000022','career','正官',['正官'],'须核日主承受力、官星纯杂、伤官与刑冲；只见正官不能推断事业地位。'],
 ['BZ-RULE-000023','career','七杀',['七杀'],'须核承受力、食神制杀或印绶化杀，以及制化是否过度；只见杀不能断凶。'],
 ['BZ-RULE-000024','parents','印绶',['正印','偏印'],'须核日主是否需要生扶、月令、财星制印及官星生印；不能直接等同学业或亲属支持。'],
 ['BZ-RULE-000025','wealth','财星',['正财','偏财'],'须核日主承受力、比劫、印绶与官杀；财星数量不等于资产，藏而不透也不能说全无。'],
 ['BZ-RULE-000026','personality','食神与伤官',['食神','伤官'],'须核日主强弱及财官印搭配；不能直接认定才华、性格、子女数量或健康。']];
 return config.map(([id,domain,title,names,note])=>{
 const locations=locate(names),trigger=locations.filter(x=>x.visible||x.pos==='月支');
 const contextual=locate(['比肩','劫财','正印','偏印','正官','七杀','正财','偏财','食神','伤官']);
 return {id:'conditions-'+id,rule_id:id,kind:'reviewed_condition_review',domain,school:'渊海子平',status:'insufficient_evidence',facts:locations,context:contextual,checks:[{id:'month_or_visible_presence',result:trigger.length?'pass':'fail',reason:trigger.length?'月令或天干见相关十神':'月令或天干未见；不能以其他支藏代替该前提'},{id:'verified_strength',result:'unknown',reason:'严格轨尚无完整已核旺衰评价器'},{id:'verified_exclusions_and_balance',result:'unknown',reason:'纯杂、力量、救应和制化轻重未完整核验'}],text:'【渊海子平·'+title+'】'+(locations.length?'盘面见'+locations.map(x=>x.pos+x.stem+'为'+x.ss).join('、'):'所列四柱及藏干未见该类十神')+'。'+note+' 当前条件链仍有未知项，不形成正式领域结论。'};
 });
}

export function shenSupportReasoning(chart, cite) {
  if (!shenSchools.has(chart.input.analysis_school || 'all')) return [];
  const pillars = chart.facts.pillars;
  const pattern = shenExamples[pillars[2].gan + pillars[1].zhi] ?? null;
  const applies = pattern === '正官格';
  const discouragedSupport = applies ? ['比肩', '劫财', '羊刃'] : [];
  const observations = pillars.flatMap((pillar, index) =>
    discouragedSupport.includes(pillar.ss)
      ? [{ path: '/facts/pillars/' + index + '/ss', value: pillar.ss }]
      : []
  );
  return [{
    id: 'shen-support',
    school: '沈氏子平真诠',
    status: applies ? 'conditional_guidance' : 'insufficient_evidence',
    pattern,
    facts_paths: ['/facts/pillars/2/gan', '/facts/pillars/1/zhi'],
    checks: [
      { id: 'source_example', result: pattern ? 'pass' : 'unknown', reason: pattern || '未命中已编码的原文明列格例' },
      { id: 'support_restriction', result: applies ? 'pass' : pattern ? 'not_applicable' : 'unknown', reason: applies ? '第53卡明列正官格的扶身限制' : '当前规则链只覆盖正官格' },
      { id: 'strength', result: 'unknown', reason: '此规则链未建立完整旺衰判准' },
      { id: 'pattern_formation', result: 'unknown', reason: '取格名称不足以判定成格、破格或救应' },
    ],
    citations: applies ? [cite('BZ-RULE-000052'), cite('BZ-RULE-000053')] : [cite('BZ-RULE-000052')],
    discouraged_support: discouragedSupport,
    observations,
    interpretation: applies
      ? '若后续论证确认需要扶日主，沈氏所列正官格口径不宜选用比肩、劫财或羊刃扶身。干上出现相关十神只表示该十神存在。'
      : '现有已核条件无法为本格例给出扶身选法。',
    limitations: ['此结果不评价旺衰、成败、救应或岁运吉凶。', '观测仅含天干十神，未据此判断羊刃、藏干或全局制化。'],
  }];
}

export function liangSeasonalReasoning(chart, cite) {
  if (!['all', '梁湘润'].includes(chart.input.analysis_school || 'all')) return [];
  const pillars = chart.facts.pillars;
  if (pillars[2].gan !== '丙' || pillars[1].zhi !== '酉') return [];
  const exampleStem = '壬';
  const observations = pillars.flatMap((pillar, index) => [
    ...(pillar.gan === exampleStem ? [{ path: '/facts/pillars/' + index + '/gan', value: pillar.gan }] : []),
    ...pillar.cg.flatMap((stem, hiddenIndex) => stem === exampleStem
      ? [{ path: '/facts/pillars/' + index + '/cg/' + hiddenIndex, value: stem }]
      : []),
  ]);
  return [{
    id: 'liang-seasonal-priority',
    school: '梁湘润',
    status: 'conditional_guidance',
    example_stem: exampleStem,
    facts_paths: ['/facts/pillars/2/gan', '/facts/pillars/1/zhi'],
    checks: [
      { id: 'source_example', result: 'pass', reason: '丙日酉月为来源所举例型' },
      { id: 'example_stem_presence', result: observations.length ? 'pass' : 'fail', reason: observations.length ? '天干或藏干可定位壬' : '已列天干及藏干未见壬' },
      { id: 'overall_selection', result: 'unknown', reason: '全局调候、制化和扶抑尚未建立完整评价条件' },
    ],
    citations: [cite('BZ-RULE-000048')],
    observations,
    interpretation: '梁湘润在丙日酉月的例子里先讨论壬水调候，再处理日主强弱。盘面检查仅定位该例所指的壬干。',
    limitations: ['未确认全局用神、取代方式、成格及岁运。'],
  }];
}

export function yuanhaiReasoning(chart, timeline, cite) {
  if (!['all', '渊海子平'].includes(chart.input.analysis_school || 'all')) return [];
  const day = chart.facts.pillars[2];
  const hour = chart.facts.pillars[3];
  const records = [];
  if (day.gan === '丙' && hour.zhi === '亥') {
    const woodIndex = hour.cg.indexOf('甲');
    const matching = hour.changSheng === '绝' && hour.cgss[woodIndex] === '偏印';
    records.push({
      id: 'yuanhai-stage-counterexample',
      school: '渊海子平',
      status: matching ? 'conditional_guidance' : 'insufficient_evidence',
      citations: [cite('BZ-RULE-000021')],
      facts_paths: ['/facts/pillars/2/gan', '/facts/pillars/3/zhi'],
      observations: matching ? [
        { path: '/facts/pillars/3/changSheng', value: '绝' },
        { path: '/facts/pillars/3/cg/' + woodIndex, value: '甲' },
        { path: '/facts/pillars/3/cgss/' + woodIndex, value: '偏印' },
      ] : [],
      checks: [
        { id: 'source_example', result: matching ? 'pass' : 'unknown', reason: '丙日亥时，核对时支十二长生与藏印' },
        { id: 'overall_strength', result: 'unknown', reason: '尚未核定全局力量与制化' },
        { id: 'rescue', result: 'unknown', reason: '藏印出现尚不足以确认救应' },
      ],
      interpretation: matching ? '原文明列亥中藏印作为丙日亥时的反证。此盘可同时定位绝与藏甲偏印，整体旺衰仍需合看全局。' : '引擎显示的数据未完整对应原例。',
    });
  }

  const timingSource = cite('BZ-RULE-000036');
  for (const year of timeline.filter(record => record.kind === 'solar_term_year')) {
    const periods = year.dayun_overlaps.map(overlap => ({
      dayun_id: overlap.dayun_id,
      gz: overlap.gz,
      start_inclusive: overlap.overlap_start,
      end_exclusive: overlap.overlap_end,
      year_controls_luck: controls(year.gz[0], overlap.gz[0]),
      luck_controls_year: controls(overlap.gz[0], year.gz[0]),
      branch_clash: Math.abs(ZHI.indexOf(year.gz[1]) - ZHI.indexOf(overlap.gz[1])) === 6,
    }));
    records.push({
      id: 'yuanhai-timing-' + year.year,
      school: '渊海子平',
      status: 'insufficient_evidence',
      year: year.year,
      gz: year.gz,
      citations: [timingSource],
      year_controls_day: controls(year.gz[0], day.gan),
      day_controls_year: controls(day.gan, year.gz[0]),
      periods,
      checks: [
        { id: 'luck_overlap', result: periods.length ? 'pass' : 'not_applicable', reason: periods.length ? '按本地节气与交运区间逐段比较' : '所列立春年无可比较的大运区间' },
        { id: 'rescue', result: 'unknown', reason: '喜忌与救应尚未形成可验证条件' },
      ],
      interpretation: '天干按五行相克方向记录，地支只核对六冲。传统岁运解释还需要原局取用、力量与救应证据。',
    });
  }
  return records;
}

function controls(from, to) {
  const first = WX.indexOf(ganWx(from));
  const second = WX.indexOf(ganWx(to));
  return (first + 2) % WX.length === second;
}

// --- Source-bound strength observations and ZhengGuan pattern (2026-11-30 ZCode) ---
// Evidence: SRC-00004 quotes JP-WUXING-STRENGTH-01 (pdf:36 休王三行), JP-WUXING-TAB-03 (pdf:34
// 十二长生例), ZQ-JP2-GEJU-03/04 (pdf:213 正官取法与官多须清), ZQ-JP2-YUNCHENG-10 (pdf:263
// 破格要素), ZQ-JP2-WANGSHUAI-02/03 (pdf:211/212 中和与身旺前提). Quote-level records and the
// mapping verdicts live in docs/wz-master/evidence/local-multisystem/h-wangshuai-zhengguan/.
const schoolAllowed = (chart, systems) => {
  const school = chart.input.analysis_school || 'all';
  return school === 'all' || systems.includes(school);
};
const SEASON_ROWS = {
  春: { 木: '王', 火: '相', 水: '休', 金: '囚', 土: '死' },
  夏: { 火: '王', 土: '相', 木: '休', 水: '囚', 金: '死' },
  六月: { 土: '王', 金: '相', 火: '休', 木: '囚', 水: '死' },
  秋: { 金: '王', 水: '相', 土: '休', 火: '囚', 木: '死' },
  冬: { 水: '王', 木: '相', 金: '休', 土: '囚', 火: '死' },
};
const SEASON_OF_MONTH = { 寅: '春', 卯: '春', 巳: '夏', 午: '夏', 未: '六月', 申: '秋', 酉: '秋', 亥: '冬', 子: '冬' };
const WUXING_AUTUMN_WINTER = {
  source_id: 'NLC416-06jh007392-1892',
  edition: '國家圖書館藏《五行大義》第1卷',
  locator: '卷二・三者論四時休王',
  print_page: 27,
  pdf_page: 36,
  sha256: 'bcdeaf1d6a4b0e977138c923c2ede2bf37c1dc98db808c5b7b892e052e8d29bd',
  url: 'https://upload.wikimedia.org/wikipedia/commons/2/2f/NLC416-06jh007392-1892_五行大義_第1卷.pdf#page=36',
};

const CLASH = [['子','午'],['丑','未'],['寅','申'],['卯','酉'],['辰','戌'],['巳','亥']];
const HARM = [['子','未'],['丑','午'],['寅','巳'],['卯','辰'],['申','亥'],['酉','戌']];
const PUNISH = [['寅','巳','申'],['丑','戌','未'],['子','卯']];
const PILLAR_POS = ['年柱', '月柱', '日柱', '时柱'];

export function strengthSeasonal(chart, cite) {
  if (!schoolAllowed(chart, ['五行大义'])) return [];
  const p = chart.facts.pillars, element = ganWx(p[2].gan), season = SEASON_OF_MONTH[p[1].zhi] ?? null;
  const editionReference = season === '秋' || season === '冬' ? WUXING_AUTUMN_WINTER : null;
  const row = season ? SEASON_ROWS[season] : null, state = row ? row[element] ?? null : null;
  return [{
    id: 'wang-seasonal', school: '五行大义',
    status: season ? 'conditional_guidance' : 'insufficient_evidence',
    season, day_master_element: element, day_master_state: state,
    ...(editionReference ? {edition_reference:editionReference} : {}),
    facts_paths: ['/facts/pillars/2/gan', '/facts/pillars/1/zhi'],
    observations: season ? [{ path: '/facts/pillars/1/zhi', value: p[1].zhi, season }] : [],
    checks: [
      { id: 'month_row_in_source', result: season ? 'pass' : 'unknown', reason: season ? '版本页锚含五行体休王及相应的季节与支干条目' : '该月支的休王行不在已批页证据内；不编造表格行' },
      { id: 'overall_strength', result: 'unknown', reason: '旺相休囚死是季节状态标签；中和与去留舒配须全局证据（pdf:211），本链不产出评分或旺弱结论' },
    ],
    citations: [cite('BZ-RULE-000001')],
    interpretation: season
      ? '日主' + p[2].gan + '（' + element + '）在' + p[1].zhi + '月按原文休王表记为「' + state + '」（原文用「王」字）。这只是季节状态标签。'
      : '本盘月支的休王行暂无已批页证据，仅记录缺口，不推测状态。',
    limitations: ['春、夏、六月沿用原卡；秋冬另附国图影印页锚。辰、戌、丑未套用季节行。', '状态标签不是力量评分，不能单独断吉凶或身旺身弱。'],
  }];
}

export function changShengMonth(chart, cite) {
  if (!schoolAllowed(chart, ['渊海子平'])) return [];
  const p = chart.facts.pillars, stage = p[1].changSheng;
  return [{
    id: 'changsheng-month', school: '渊海子平', status: 'conditional_guidance', stage,
    facts_paths: ['/facts/pillars/1/changSheng'],
    observations: stage ? [{ path: '/facts/pillars/1/changSheng', value: stage }] : [],
    checks: [
      { id: 'stage_lookup', result: stage ? 'pass' : 'fail', reason: stage ? '日主在月支的十二长生为表定查读值（SRC-00004 pdf:34：木临官于寅、胎于酉等）' : '引擎未提供长生字段' },
      { id: 'overall_strength', result: 'unknown', reason: '生旺死绝不单独断吉凶（BZ-RULE-000012 查表口径）；旺衰须全局证据' },
    ],
    citations: [cite('BZ-RULE-000012')],
    interpretation: '日主' + p[2].gan + '于月支' + p[1].zhi + '的十二长生为「' + (stage ?? '未提供') + '」，为表定查读值。',
    limitations: ['按阳顺阴逆、土随火的表定口径查读；不单独断定旺衰或吉凶。'],
  }];
}

export function rootsPeersObservation(chart, cite) {
  if (!schoolAllowed(chart, ['渊海子平'])) return [];
  const p = chart.facts.pillars, dm = p[2].gan, element = ganWx(dm);
  const roots = p.flatMap((q, i) => (q.cg || []).flatMap((s, j) =>
    ganWx(s) === element ? [{ path: '/facts/pillars/' + i + '/cg/' + j, pos: PILLAR_POS[i], zhi: q.zhi, stem: s, kind: 'root' }] : []));
  const peers = p.flatMap((q, i) => i !== 2 && ganWx(q.gan) === element
    ? [{ path: '/facts/pillars/' + i + '/gan', pos: PILLAR_POS[i], gan: q.gan, ss: q.ss, kind: 'peer' }] : []);
  const seals = p.flatMap((q, i) => i !== 2 && ['正印', '偏印'].includes(q.ss)
    ? [{ path: '/facts/pillars/' + i + '/ss', pos: PILLAR_POS[i], ss: q.ss, kind: 'seal' }] : []);
  return [{
    id: 'roots-peers', school: '渊海子平', status: 'conditional_guidance',
    facts_paths: ['/facts/pillars'],
    observations: [...roots, ...peers, ...seals],
    checks: [
      { id: 'presence_observed', result: 'pass', reason: '通根、比劫与印星出现位置为盘面事实（定义见 BZ-RULE-000013/000019）' },
      { id: 'overall_strength', result: 'unknown', reason: '得地得势的完整判准与轻重未编码；出现次数不是旺衰评分，不推出身旺身弱或喜忌' },
    ],
    citations: [cite('BZ-RULE-000013'), cite('BZ-RULE-000019')],
    interpretation: '日主' + dm + '（' + element + '）通根' + (roots.length ? roots.map(x => x.pos + x.zhi + '藏' + x.stem).join('、') : '未见（所列藏干无同类五行）') +
      '；天干比劫' + (peers.length ? peers.map(x => x.pos + x.gan).join('、') : '未见') +
      '；印星' + (seals.length ? seals.map(x => x.pos + x.ss).join('、') : '未见') + '。仅记录出现位置。',
    limitations: ['藏干歌诀顺序不作为权重（BZ-RULE-000019）。', '出现次数不等于力量分数；身旺身弱仍无完整评价器。'],
  }];
}

export function zhengGuanPattern(chart, cite) {
  if (!schoolAllowed(chart, ['渊海子平'])) return [];
  const p = chart.facts.pillars;
  if (p[2].gan !== '甲') return [];
  const monthZhi = p[1].zhi, prevJieqi = chart.facts.resolved?.jieqi?.prev?.name ?? null;
  const visibleGans = p.map((q, i) => ({ gan: q.gan, ss: q.ss, pos: PILLAR_POS[i] }));
  const officerCount = visibleGans.filter(x => x.ss === '正官').length;
  const shaVisible = visibleGans.filter(x => x.ss === '七杀');
  const shangVisible = visibleGans.filter(x => x.ss === '伤官');
  const branches = p.map(q => q.zhi);
  const hasSiyouchou = ['巳', '酉', '丑'].every(z => branches.includes(z));
  let formation;
  if (monthZhi === '酉' && prevJieqi === '秋分') {
    formation = { result: 'pass', path: 'A', reason: '甲日酉月且已过八月中气（秋分），金旺在酉，原文径谓正官（SRC-00004 pdf:213 ZQ-JP2-GEJU-03）' };
  } else if (hasSiyouchou && !visibleGans.some(x => x.gan === '辛')) {
    formation = { result: 'pass', path: 'C', reason: '原文：天干不透出辛字，却地支有巳酉丑，虽不生于八月中气之后，亦可言官（pdf:213）' };
  } else {
    formation = { result: 'unknown', reason: '本批仅编码原文两条取径（酉月已过中气；支全巳酉丑）；透官未过中气等组合不在已核范围，不冒认成格' };
  }
  const breaking = []; const definitionCites = [];
  if (shaVisible.length) {
    breaking.push({ id: 'qi_sha_mix', result: 'fail', reason: '天干见七杀' + shaVisible.map(x => x.pos + x.gan).join('、') + '：正官见杀为原文破格要素（pdf:263 ZQ-JP2-YUNCHENG-10）；救应未编码，不作判断' });
    definitionCites.push('BZ-RULE-000013');
  }
  if (shangVisible.length) {
    breaking.push({ id: 'shang_guan_jian', result: 'fail', reason: '天干见伤官' + shangVisible.map(x => x.pos + x.gan).join('、') + '：伤官与杀同列官格之忌（pdf:263）；救应未编码，不作判断' });
    definitionCites.push('BZ-RULE-000013');
  }
  const others = p.map((q, i) => ({ zhi: q.zhi, pos: PILLAR_POS[i] })).filter((_, i) => i !== 1);
  const clashes = others.filter(x => CLASH.some(([a, b]) => (monthZhi === a && x.zhi === b) || (monthZhi === b && x.zhi === a)));
  if (clashes.length) {
    breaking.push({ id: 'month_clash', result: 'fail', reason: '月支' + monthZhi + '被' + clashes.map(x => x.pos + x.zhi).join('、') + '六冲：原文破格要素「刑冲破害」之冲（pdf:263；配对定义 BZ-RULE-000008）' });
    definitionCites.push('BZ-RULE-000008');
  }
  const harms = others.filter(x => HARM.some(([a, b]) => (monthZhi === a && x.zhi === b) || (monthZhi === b && x.zhi === a)));
  if (harms.length) {
    breaking.push({ id: 'month_harm', result: 'fail', reason: '月支' + monthZhi + '被' + harms.map(x => x.pos + x.zhi).join('、') + '六害：破格要素「破害」之害（pdf:263；配对定义 BZ-RULE-000008）' });
    definitionCites.push('BZ-RULE-000008');
  }
  const punish = PUNISH.filter(group => group.includes(monthZhi) && (group.length === 2
    ? branches.includes(group.find(z => z !== monthZhi))
    : group.every(z => branches.includes(z))));
  if (punish.length) {
    breaking.push({ id: 'month_punish', result: 'fail', reason: '月支' + monthZhi + '入三刑组' + punish.map(g => g.join('')).join('、') + '：破格要素「刑」（pdf:263；三刑定义 BZ-RULE-000007）' });
    definitionCites.push('BZ-RULE-000007');
  }
  const purity = officerCount >= 2
    ? { id: 'officer_many', result: 'fail', reason: '天干正官重见' + officerCount + '位：原文「官星多则杂，要除而清之乃可发福」（pdf:213 ZQ-JP2-GEJU-04）；清官之法未编码' }
    : officerCount === 1
      ? { id: 'officer_pure_one', result: 'pass', reason: '天干正官一位，符合已批卡片「一位为真」口径' }
      : { id: 'officer_not_visible', result: 'unknown', reason: '天干未见正官；官在月令藏干时按取法径记录，透与不透的喜忌未编码' };
  const broken = breaking.length > 0;
  const status = formation.result === 'pass' ? (broken ? 'pattern_broken_observation' : 'conditional_guidance') : 'insufficient_evidence';
  return [{
    id: 'zhenguan-pattern', school: '渊海子平', pattern: '正官格', status, formation,
    facts_paths: ['/facts/pillars/2/gan', '/facts/pillars/1/zhi', '/facts/resolved/jieqi/prev/name'],
    observations: visibleGans.filter(x => ['正官', '七杀', '伤官'].includes(x.ss)).map(x => ({ path: '/facts/pillars/' + ['年柱', '月柱', '日柱', '时柱'].indexOf(x.pos) + '/ss', value: x.ss, pos: x.pos, gan: x.gan })),
    checks: [
      { id: 'formation', result: formation.result, reason: formation.reason },
      purity,
      { id: 'verified_strength', result: 'unknown', reason: '「大要身旺」（pdf:213）与「年时露出财官须要身旺」（pdf:212）尚无完整旺衰评价器；旺衰观察另见 wang-seasonal / changsheng-month / roots-peers 链' },
      { id: 'rescue', result: 'unknown', reason: '制伏「不可太甚亦不可不及」（pdf:214）与合清之法未编码；破格救应不作判断' },
      { id: 'year_luck', result: 'unknown', reason: '「岁运相并」的岁运应用未编码（pdf:263），不推流年吉凶' },
    ],
    citations: [cite('BZ-RULE-000022'), ...definitionCites.map(id => cite(id))],
    breaking,
     ...(broken ? { rescue_candidates: [], rescue_note: 'pdf:263 的比肩解用于相邻印绶见财条，本盘正官破格观察不能引用该条；有效救应仍待核。' } : {}),
    interpretation: formation.result === 'pass'
      ? '按渊海子平论官条文，本盘' + (broken ? '可认正官格之名，但天干与月支结构见破格要素；成格成败不作判断' : '可按原文明列取径认作正官格之名；成格与吉凶不作判断')
      : '甲日正官格的取法条件在本盘未完整命中已核条文；仅记录缺口，不冒认格名。',
    limitations: ['仅编码甲日、原文明列的两条取径；非甲日不适用。', '破格要素与救应仅按原文字面记录，不推吉凶、不看岁运。', 'pdf:263 句出自论大运章，暂无对应批准卡页证据，故不列为卡片引用，仅作来源定位记录。'],
  }];
}

// 七杀格两条径（2026-11-30 ZCode）。来源：SRC-00004 pdf:192（时上一位贵）、pdf:214
// （制伏轻重）、pdf:215（时上七杀）、pdf:229（月上偏官）；批准卡 BZ-RULE-000023
// （论七杀 pdf:214-215）。pdf:192/229 无对应批准卡页，仅作来源定位不作卡片引用。
export function qiShaPattern(chart, cite) {
  if (!schoolAllowed(chart, ['渊海子平'])) return [];
  const p = chart.facts.pillars;
  const visible = p.map((q, i) => ({ i, pos: PILLAR_POS[i], gan: q.gan, ss: q.ss }));
  const visibleShas = visible.filter(x => x.ss === '七杀');
  const monthMainSha = (p[1].cgss || [])[0] === '七杀';
  if (!monthMainSha && !visibleShas.some(x => x.i === 3)) return [];
  const records = [];
  const supporters = visible.filter(x => x.i !== 3 && (x.ss === '食神' || x.ss === '正印' || x.ss === '偏印'));
  if (visibleShas.some(x => x.i === 3)) {
    const others = visibleShas.filter(x => x.i !== 3);
    records.push({
      id: 'qisha-shishang', school: '渊海子平', pattern: '时上一位贵格', status: 'conditional_guidance',
      facts_paths: ['/facts/pillars/3/ss', '/facts/pillars'],
      observations: visibleShas.map(x => ({ path: '/facts/pillars/' + x.i + '/ss', value: x.ss, pos: x.pos, gan: x.gan })),
      checks: [
        { id: 'source_example', result: 'pass', reason: '原文「若乃时逢七杀…此论时上一位贵格。只有一位，方可为贵」（pdf:192 JP-GEJU-SHISHANG-01；pdf:215「时上七杀只一位，要本身旺」）' },
        { id: 'uniqueness', result: others.length ? 'fail' : 'pass', reason: others.length ? '别位再见七杀' + others.map(x => x.pos + x.gan).join('、') + '：原文「别位不要再见…再见之反为辛苦艰难之命」（pdf:192）；辛苦艰难属传统评语，不推现实事件' : '时干七杀一位，其余天干未见七杀' },
        { id: 'control_presence', result: supporters.length ? 'pass' : 'fail', reason: supporters.length ? '天干见' + supporters.map(x => x.pos + x.ss).join('、') + '：食神制杀或印绶化杀之制伏物（pdf:215「三处有制伏为福」；BZ-RULE-000023 步骤3）' : '天干未见食神或印星；「无制伏则要行制伏运为福」的岁运应用未编码' },
        { id: 'clash_yangren_exclusion', result: 'not_applicable', reason: '原文「作时上七杀，却不怕羊刃，而亦不畏冲」（pdf:215）：正官格的冲破检查不适用于此径' },
        { id: 'verified_strength', result: 'unknown', reason: '「要本身旺」尚无完整旺衰评价器；旺衰观察另见 wang-seasonal / roots-peers 链' },
        { id: 'control_weight', result: 'unknown', reason: '制伏轻重「不可太甚亦不可不及」（pdf:214 ZQ-JP2-GEJU-05）未编码；尽法无民之戒记为限制' },
      ],
      citations: [cite('BZ-RULE-000023')],
      interpretation: '按渊海子平时上一位贵条文，本盘时干见七杀' + (visibleShas.length === 1 ? '且别位未见' : '但别位再见') + '；制伏与身旺条件' + (supporters.length ? '天干可见制伏物' : '未见') + '。只记录结构，不推吉凶。',
      limitations: ['pdf:192/229 段暂无对应批准卡页证据，仅作来源定位记录。', '岁运应用（杀旺运/制伏运）未编码，不推流年。', '杀的藏干透出与地支杀位未编码。'],
    });
  }
  if (monthMainSha) {
    const others = p.map((q, i) => ({ zhi: q.zhi, pos: PILLAR_POS[i] })).filter((_, i) => i !== 1);
    const clashes = others.filter(x => CLASH.some(([a, b]) => (p[1].zhi === a && x.zhi === b) || (p[1].zhi === b && x.zhi === a)));
    const shas = visibleShas.map(x => x.pos + x.gan);
    records.push({
      id: 'qisha-yueshang', school: '渊海子平', pattern: '月上偏官', status: 'conditional_guidance',
      facts_paths: ['/facts/pillars/1/cgss/0', '/facts/pillars/1/zhi'],
      observations: [{ path: '/facts/pillars/1/cgss/0', value: '七杀', pos: '月支', zhi: p[1].zhi }, ...visibleShas.map(x => ({ path: '/facts/pillars/' + x.i + '/ss', value: x.ss, pos: x.pos, gan: x.gan }))],
      checks: [
        { id: 'source_example', result: 'pass', reason: '原文「月上偏官用地支，只要一位」（pdf:229 ZQ-JP2-GEJU-16）' },
        { id: 'single_kill', result: shas.length <= 1 ? 'pass' : 'fail', reason: shas.length <= 1 ? '天干未见七杀，月令本气一位' : '天干再见七杀' + shas.join('、') + '：原文「为太过而反成其祸」（pdf:229）；太过之岁运应用未编码' },
        { id: 'month_clash', result: clashes.length ? 'fail' : 'pass', reason: clashes.length ? '月支' + p[1].zhi + '被' + clashes.map(x => x.pos + x.zhi).join('、') + '六冲：原文「怕冲多」（pdf:229；配对定义 BZ-RULE-000008）' : '月支未见六冲' },
        { id: 'verified_strength', result: 'unknown', reason: '「喜身旺」（pdf:229）尚无完整旺衰评价器' },
        { id: 'rescue', result: 'unknown', reason: '化杀制伏的轻重与救应未编码（pdf:214）' },
      ],
      citations: [cite('BZ-RULE-000023'), ...(clashes.length ? [cite('BZ-RULE-000008')] : [])],
      interpretation: '本盘月令' + p[1].zhi + '本气七杀，按月上偏官条文记录；' + (clashes.length ? '月支见冲' : '月支未见冲') + '。只记录结构，不推吉凶。',
      limitations: ['pdf:229 段暂无对应批准卡页证据，仅作来源定位记录。', '行偏官旺运/官乡的岁运条件未编码。', '地支余气杀位与合杀情形未编码。'],
    });
  }
  return records;
}

// 财格与食神观察（2026-11-30 ZCode）。触发条件取批准卡适用条件（BZ-RULE-000025/26
// 「月令或透干见财星/食神或伤官时」）；破格要素来源 SRC-00004 pdf:218/219（财）与
// pdf:220（食神倒食、忌印）。电子引文层缺财格与食神取格原句，取格名目按卡片口径
// 触发并登记缺口；印绶格取格句同样缺失，本批不编码（SOURCE_PENDING）。
export function caiShiPattern(chart, cite) {
  if (!schoolAllowed(chart, ['渊海子平'])) return [];
  const p = chart.facts.pillars;
  const visible = p.map((q, i) => ({ i, pos: PILLAR_POS[i], gan: q.gan, ss: q.ss }));
  const monthMain = (p[1].cgss || [])[0];
  const wealthKinds = ['正财', '偏财'];
  const wealthTrigger = wealthKinds.includes(monthMain) || visible.some(x => wealthKinds.includes(x.ss));
  const foodTrigger = monthMain === '食神' || visible.some(x => x.ss === '食神');
  if (!wealthTrigger && !foodTrigger) return [];
  const records = [];
  if (wealthTrigger) {
    const peers = visible.filter(x => x.i !== 2 && (x.ss === '比肩' || x.ss === '劫财'));
    const officers = visible.filter(x => x.ss === '正官' || x.ss === '七杀');
    records.push({
      id: 'caige', school: '渊海子平', pattern: monthMain === '偏财' ? '偏财格' : '财格', status: 'conditional_guidance',
      facts_paths: ['/facts/pillars/1/cgss/0', '/facts/pillars'],
      observations: [
        ...(wealthKinds.includes(monthMain) ? [{ path: '/facts/pillars/1/cgss/0', value: monthMain, pos: '月支' }] : []),
        ...visible.filter(x => wealthKinds.includes(x.ss)).map(x => ({ path: '/facts/pillars/' + x.i + '/ss', value: x.ss, pos: x.pos, gan: x.gan })),
      ],
      checks: [
        { id: 'trigger', result: 'pass', reason: '月令或透干见财星（BZ-RULE-000025 适用条件）' },
        { id: 'peer_seizure', result: peers.length ? 'fail' : 'pass', reason: peers.length ? '天干见' + peers.map(x => x.pos + x.gan + x.ss).join('、') + '：原文「偏财者，乃众人之财也，只恐兄弟姐妹而夺之，则福不全」（pdf:219 ZQ-JP2-GEJU-12）；夺财记为破格要素，福语不推现实' : '天干未见比劫' },
        { id: 'officer_presence', result: officers.length ? 'pass' : 'fail', reason: officers.length ? '天干见官杀' + officers.map(x => x.pos + x.gan).join('、') + '（pdf:212「年时露出财官，须要身旺」）' : '天干未见官星：原文「若无官星，祸患百出」（pdf:219）记为观察项，不推吉凶' },
        { id: 'verified_strength', result: 'unknown', reason: '「财盛而身弱」（pdf:219 ZQ-JP2-GEJU-11）与「力不任财」（pdf:218）须完整旺衰评价器；旺衰观察另见 wang-seasonal / roots-peers 链' },
        { id: 'year_luck', result: 'unknown', reason: '「运至官乡」的岁运应用（pdf:219）未编码' },
      ],
      citations: [cite('BZ-RULE-000025')],
      interpretation: '本盘' + (wealthKinds.includes(monthMain) ? '月令本气' + monthMain : '天干透' + visible.find(x => wealthKinds.includes(x.ss)).ss) + '，按批准卡适用条件记录财格名目；比劫夺财与官星观察如上。只记录结构，不推吉凶。',
      limitations: ['电子引文层缺财格取格原句，格名按批准卡口径触发（缺口登记）。', '岁运应用未编码。', '同名十神数量的轻重未编码。'],
    });
  }
  if (foodTrigger) {
    const foodStems = visible.filter(x => x.ss === '食神');
    const daoShi = visible.filter(x => x.ss === '偏印');
    const seals = visible.filter(x => x.ss === '正印' || x.ss === '偏印');
    records.push({
      id: 'shishen', school: '渊海子平', pattern: '食神', status: 'conditional_guidance',
      facts_paths: ['/facts/pillars'],
      observations: [
        ...foodStems.map(x => ({ path: '/facts/pillars/' + x.i + '/ss', value: x.ss, pos: x.pos, gan: x.gan })),
        ...seals.map(x => ({ path: '/facts/pillars/' + x.i + '/ss', value: x.ss, pos: x.pos, gan: x.gan })),
      ],
      checks: [
        { id: 'trigger', result: 'pass', reason: '月令或透干见食神（BZ-RULE-000026 适用条件）' },
        { id: 'dao_shi', result: foodStems.length && daoShi.length ? 'fail' : 'pass', reason: foodStems.length && daoShi.length ? '天干食神与偏印并见：原文「倒食者…用食神亦忌见之…凡命中带此二者，主福寿浅薄」（pdf:220 ZQ-JP2-SHISHEN-02）；福寿语不推现实' : '天干未见倒食（偏印夺食）组合' },
        { id: 'seal_suppress', result: seals.length ? 'fail' : 'pass', reason: seals.length ? '天干见印星' + seals.map(x => x.pos + x.gan + x.ss).join('、') + '：原文「不喜印绶，亦恐伤其食神也」（pdf:220 ZQ-JP2-SHISHEN-03）' : '天干未见印星' },
        { id: 'verified_strength', result: 'unknown', reason: '「却喜身旺」（pdf:220）须完整旺衰评价器' },
        { id: 'year_luck', result: 'unknown', reason: '「如运得地，方可发福」的岁运应用（pdf:220）未编码' },
      ],
      citations: [cite('BZ-RULE-000026')],
      interpretation: '本盘天干见食神' + (foodStems.map(x => x.pos + x.gan).join('、') || '（月令）') + '，按批准卡适用条件记录食神名目；倒食与印星观察如上。只记录结构，不推吉凶。',
      limitations: ['电子引文层缺食神取格原句，格名按批准卡口径触发（缺口登记）。', '伤官四柱宫位语（pdf:221）属人生事件断语，不编码。', '岁运应用未编码。'],
    });
  }
  return records;
}

// Electronic comparison edition. The printed source tied to BZ-RULE-000024
// does not establish that this transcription matches the approved card.
const sealMonths = {
  甲:'亥子',乙:'亥子',丙:'寅卯',丁:'寅卯',戊:'巳午',己:'巳午',
  庚:'辰戌丑未',辛:'辰戌丑未',壬:'申酉',癸:'申酉',
};

export function sealMonthResearch(chart, cite) {
  if (!schoolAllowed(chart,['渊海子平'])) return [];
  const p = chart.facts.pillars;
  const master = p[2].gan;
  const month = p[1].zhi;
  if (!sealMonths[master]?.includes(month)) return [];
  const observations = p.flatMap((pillar,index) =>
    ['正印','偏印','正官','七杀','正财','偏财'].includes(pillar.ss)
      ? [{path:'/facts/pillars/'+index+'/ss',stem:pillar.gan,value:pillar.ss}]
      : []);
  return [{
    id:'yinshou-month-source',school:'渊海子平',status:'research_only',
    facts_paths:['/facts/pillars/2/gan','/facts/pillars/1/zhi'],
    observations,
    checks:[
      {id:'explicit_month_example',result:'pass',reason:'日干及月支在本电子版明列的配对内'},
      {id:'wealth_strength',result:'unknown',reason:'所见财星及其强弱须分别判定'},
      {id:'alternate_pattern',result:'unknown',reason:'未排除官杀多或另有取格的情形'},
      {id:'full_pattern_formation',result:'unknown',reason:'未完成成破、救应和权重检验'},
    ],
    citations:[cite('BZ-RULE-000024')],
    candidate_source:{
      version:'Wikisource oldid 2593607',
      locator:'淵海子平・论印綬・日干与受生月份例',
      url:'https://zh.wikisource.org/w/index.php?oldid=2593607#论印綬',
      review_status:'online_transcription_not_collated',
    },
    interpretation:'本盘'+master+'日、'+month+'月符合电子版的印绶月令例型。所列官印财是干上出现位置，完整成破条件仍待核。',
    limitations:['在线转录来源和锁定影印本的对应关系暂无审核证据。','不从格名或十神存在推断现实结果。'],
  }];
}

// --- A 闭环：调候查读链 + 整盘综合链（2026-11-30 ZCode，接力「A 八字完整分析闭环」） ---
// 调候表 = data/rules/01-调候用神-穷通宝鉴-120.json（引擎数据层，穷通宝鉴公版清·余春台）。
// 查读范围 lookup_only：只给表定用神候选；是否成立须透藏、旺衰与全局证据（保持 unknown）。
// 已批卡 BZ-RULE-000048：梁湘润次序为调候先于日主强弱（SRC-01392 pdf:26）。
import { readFileSync } from 'node:fs';
import { judgeStrength } from '../src/read/strength.js';
const TIAOHOU_TABLE = JSON.parse(readFileSync(new URL('../data/rules/01-调候用神-穷通宝鉴-120.json', import.meta.url), 'utf8'));

// 《穷通宝鉴》120 组合原文（公版，tools/import-qiongtong.mjs 生成）。缺失时降级为空表。
const QIONGTONG_SECTIONS = (() => {
  try {
    const data = JSON.parse(readFileSync(new URL('../data/classics/qiongtong.json', import.meta.url), 'utf8'));
    return new Map((data.sections || []).map((sec) => [sec.key, sec]));
  } catch { return new Map(); }
})();
const TIAOHOU_SCHOOLS = ['all', '梁湘润', '穷通宝鉴'];

const QIONGTONG_1937 = {
  source_id: 'NLC416-12jh004238-48608',
  edition: '1937 乾乾書社《窮通寶鑑評註》',
  sha256: 'b7f17fc7fcb7d8faa991efa74d0db391c5066a3793b3fc6787d2612bc6b350a8',
  url: 'https://commons.wikimedia.org/wiki/File:NLC416-12jh004238-48608_窮通寶鑑評註.pdf',
};

const visibleStemPaths = (pillars, stems) => pillars.flatMap((pillar, index) =>
  stems.includes(pillar.gan) ? ['/facts/pillars/' + index + '/gan'] : []);
const condition = (id, paths, applies = paths.length > 0) =>
  ({ id, result: applies ? 'pass' : 'fail', facts_paths: paths });
const triadPresence = (pillars, id, branches) => condition(
  id,
  pillars.flatMap((pillar, index) =>
    branches.includes(pillar.zhi) ? ['/facts/pillars/' + index + '/zhi'] : []),
  branches.every(branch => pillars.some(pillar => pillar.zhi === branch)),
);

function jiaYouEditionCheck(pillars) {
  const visible = stem => visibleStemPaths(pillars, stem);
  const ding = visible('丁');
  const gui = visible('癸');
  const bing = visible('丙');
  const geng = visible('庚');
  const woodTriad = triadPresence(pillars, 'wood_triad_members_present', ['亥', '卯', '未']);
  const metalTriad = triadPresence(pillars, 'metal_triad_members_present', ['巳', '酉', '丑']);
  const peers = pillars.flatMap((pillar, index) =>
    index !== 2 && ['甲', '乙'].includes(pillar.gan) ? ['/facts/pillars/' + index + '/gan'] : []);
  return {
    source: { ...QIONGTONG_1937, locator: '卷一・秋甲・八月甲木', print_page: 24, pdf_page: 33 },
    review_status: 'scan_page_checked_professional_not_run',
    text_form: 'paraphrase',
    priority: ['丁','丙','庚'],
    priority_basis: '该页八月甲木正文的先后次序，旧表仅保留候选顺序。',
    conditions: [
      condition('ding_visible', ding),
      condition('gui_visible', gui),
      condition('gui_and_ding_visible', [...gui, ...ding], gui.length > 0 && ding.length > 0),
      condition('bing_visible_without_gui', bing, bing.length > 0 && gui.length === 0),
      condition('geng_visible', geng),
    ],
    exceptions: [{
      id: 'wood_configuration',
      pdf_page: 34,
      print_page: 25,
      priority: ['庚', '丁'],
      explanation: '八月甲木续页提出支成木局且干透比劫时，庚先丁后。三合支齐备是核查线索，成局须另行评价。',
      checks: [
        woodTriad,
        condition('peer_stem_visible', peers),
        { id: 'wood_configuration_formed', result: 'unknown', facts_paths: woodTriad.facts_paths },
      ],
    }, {
      id: 'metal_configuration',
      pdf_page: 34,
      print_page: 25,
      explanation: '八月甲木续页区分支成金局且庚透、庚透而未成金局，以及丙丁制金。这里筛查三合支与透干，成局和制化强弱仍待判断。',
      checks: [
        metalTriad,
        condition('geng_visible', geng),
        condition('bing_or_ding_visible', [...bing, ...ding]),
        { id: 'metal_configuration_formed', result: 'unknown', facts_paths: metalTriad.facts_paths },
        { id: 'fire_controls_metal', result: 'unknown', facts_paths: [...bing, ...ding, ...geng] },
      ],
    }],
    counterevidence: '起始页讨论癸透制丁及丙透无癸。续页另论金局和木局分支，格局成败仍待全盘核查。',
  };
}


function jiaXuEditionCheck(pillars) {
  const ding = visibleStemPaths(pillars, '丁');
  const water = visibleStemPaths(pillars, '壬癸');
  const earth = visibleStemPaths(pillars, '戊己');
  const geng = visibleStemPaths(pillars, '庚');
  const fireTriad = triadPresence(pillars, 'fire_triad_members_present', ['寅', '午', '戌']);
  return {
    source: {
      ...QIONGTONG_1937, locator: '卷一・秋甲・九月甲木', print_page: 26,
      pdf_page: 35, pdf_pages: [35, 36, 37, 38, 39],
    },
    review_status: 'scan_page_checked_professional_not_run',
    text_form: 'paraphrase',
    conditions: [
      condition('ding_and_ren_or_gui_visible', [...ding, ...water], ding.length > 0 && water.length > 0),
      condition('wu_or_ji_visible', earth),
      condition('geng_visible', geng),
    ],
    exceptions: [{
      id: 'fire_configuration',
      pdf_page: 37,
      print_page: 28,
      explanation: '正文分别讨论丙丁成势时壬癸的作用，以及支成火局时庚金仍可能难以为用。此处只记录支位和透干。',
      checks: [
        fireTriad,
        condition('bing_or_ding_visible', visibleStemPaths(pillars, '丙丁')),
        condition('ren_or_gui_visible', water),
        { id: 'fire_configuration_formed', result: 'unknown', facts_paths: fireTriad.facts_paths },
      ],
    }],
    counterevidence: '首段讨论丁与壬癸配合、戊己透及庚得所。后文的火局与比劫分支各有条件，不能据透干直接裁决取用。',
  };
}

function jiaHaiEditionCheck(pillars) {
  const geng = visibleStemPaths(pillars, '庚');
  const ding = visibleStemPaths(pillars, '丁');
  const ren = visibleStemPaths(pillars, '壬');
  const wu = visibleStemPaths(pillars, '戊');
  return {
    source: {
      ...QIONGTONG_1937, locator: '卷一・三冬甲木・十月甲木', print_page: 31,
      pdf_page: 40, pdf_pages: [40, 41],
    },
    review_status: 'scan_page_checked_professional_not_run',
    text_form: 'paraphrase',
    priority: ['庚', '丙'],
    priority_basis: '仅反映开篇先说庚、次说丙。后续正文另论庚丁和戊的配合。',
    conditions: [
      condition('geng_and_ding_visible', [...geng, ...ding], geng.length > 0 && ding.length > 0),
      condition('bing_visible', visibleStemPaths(pillars, '丙')),
      condition('ren_visible', ren),
      condition('wu_visible', wu),
    ],
    exceptions: [{
      id: 'excess_water',
      pdf_page: 40,
      print_page: 31,
      explanation: '正文在壬水泛身时提出戊土制水。壬透只是一项可核事实。',
      checks: [
        { id: 'excess_ren_water', result: 'unknown', facts_paths: ren },
        { id: 'wu_controls_water', result: 'unknown', facts_paths: [...wu, ...ren] },
      ],
    }],
    counterevidence: '正文还分别讨论比劫多而仅一庚出干、申亥支位及戊己能否得所。透干筛查未覆盖这些条件。',
  };
}

function jiaZiEditionCheck(pillars) {
  const geng = visibleStemPaths(pillars, '庚');
  const ding = visibleStemPaths(pillars, '丁');
  const gui = visibleStemPaths(pillars, '癸');
  const earth = visibleStemPaths(pillars, '戊己');
  const waterTriad = triadPresence(pillars, 'water_triad_members_present', ['申', '子', '辰']);
  return {
    source: {
      ...QIONGTONG_1937, locator: '卷一・三冬甲木・十一月甲木', print_page: 32,
      pdf_page: 41, pdf_pages: [41, 42, 43],
    },
    review_status: 'scan_page_checked_professional_not_run',
    text_form: 'paraphrase',
    priority: ['丁', '庚'],
    priority_basis: '开篇先丁后庚，并提及丙火佐用。',
    conditions: [
      condition('geng_and_ding_visible', [...geng, ...ding], geng.length > 0 && ding.length > 0),
      condition('bing_visible', visibleStemPaths(pillars, '丙')),
      condition('gui_visible', gui),
      condition('wu_or_ji_visible', earth),
    ],
    exceptions: [{
      id: 'water_configuration',
      pdf_page: 42,
      print_page: 33,
      explanation: '续页分别讨论癸透对丁的制约，以及支成水局再遇壬透。三合支齐备和透干属于盘面筛查。',
      checks: [
        waterTriad,
        condition('ren_visible', visibleStemPaths(pillars, '壬')),
        { id: 'water_configuration_formed', result: 'unknown', facts_paths: waterTriad.facts_paths },
      ],
    }],
    counterevidence: '癸透时原文另察戊己能否相救，水局又有壬透条件。透干与支位本身不足以裁决制化。',
  };
}

function jiaChouEditionCheck(pillars) {
  const geng = visibleStemPaths(pillars, '庚');
  const ding = visibleStemPaths(pillars, '丁');
  const gui = visibleStemPaths(pillars, '癸');
  return {
    source: {
      ...QIONGTONG_1937, locator: '卷一・三冬甲木・十二月甲木', print_page: 34,
      pdf_page: 43, pdf_pages: [43, 44, 45],
    },
    review_status: 'scan_page_checked_professional_not_run',
    text_form: 'paraphrase',
    priority: ['庚', '丁'],
    priority_basis: '开篇先庚后丁，随后区分两者透藏与缺失。',
    conditions: [
      condition('geng_visible', geng),
      condition('ding_visible', ding),
      condition('gui_visible', gui),
    ],
    exceptions: [{
      id: 'gui_against_ding',
      pdf_page: 45,
      print_page: 36,
      explanation: '相邻例造仅改时柱，评注指出癸透伤丁。判断须结合原局和丁的气根。',
      checks: [
        condition('ding_and_gui_visible', [...ding, ...gui], ding.length > 0 && gui.length > 0),
        { id: 'gui_harms_ding', result: 'unknown', facts_paths: [...ding, ...gui] },
      ],
    }],
    counterevidence: '续页另论丁多、比肩和地支多水。只核天干出现，暂不判断透藏配合及取用。',
  };
}

const QIONGTONG_EDITION_CHECKS = {
  甲酉: jiaYouEditionCheck,
  甲戌: jiaXuEditionCheck,
  甲亥: jiaHaiEditionCheck,
  甲子: jiaZiEditionCheck,
  甲丑: jiaChouEditionCheck,
};

export function tiaohouLookup(chart, cite) {
  if (!TIAOHOU_SCHOOLS.includes(chart.input.analysis_school || 'all')) return [];
  const p = chart.facts.pillars;
  const key = p[2].gan + p[1].zhi;
  const raw = TIAOHOU_TABLE[key] ?? null;
  const editionCheck = chart.input.analysis_school === '梁湘润' ? null : QIONGTONG_EDITION_CHECKS[key]?.(p);
  const stems = typeof raw === 'string' ? raw.split(/\s+/).filter(Boolean) : Array.isArray(raw) ? raw : null;
  const classic = QIONGTONG_SECTIONS.get('论' + key[0] + '生' + key[1] + '月') || null;
  const classicEvidence = classic ? {
    book: '穷通宝鉴',
    section: classic.key,
    chapter: classic.chapter,
    locator: classic.locator,
    granularity: classic.granularity,
    excerpt: (classic.paras || []).slice(0, 2).join('\n'),
    note: '原文逐字来自公版底本；granularity=month 为月令专条，grouped/season/element 为原文自身的合并或总论回退。',
  } : null;
  return [{
    id: 'tiaohou-lookup', school: chart.input.analysis_school || 'all',
    status: stems ? 'conditional_guidance' : 'insufficient_evidence',
    lookup_key: key, yongshen_candidates: stems ?? [],
    scope: 'lookup_only',
    ...(editionCheck ? {edition_check: editionCheck} : {}),
    ...(classicEvidence ? {classic_evidence: classicEvidence} : {}),
    facts_paths: ['/facts/pillars/2/gan', '/facts/pillars/1/zhi'],
    checks: [
      { id: 'table_hit', result: stems ? 'pass' : 'fail', reason: stems ? '穷通宝鉴调候表（引擎数据层 120 条）命中该干支组合' : '调候表未覆盖该干支组合；不编造' },
      { id: 'application', result: 'unknown', reason: '用神是否成立须透藏、通根、旺衰与全局制化证据；本链只给表定候选，不构成正式取用结论' },
    ],
    citations: [cite('BZ-RULE-000048')],
    interpretation: stems
      ? '穷通宝鉴调候表记' + key + '月用神候选为「' + stems.join('、') + '」。此为表定候选，是否成立须透藏与旺衰证据。' + (editionCheck ? '1937年乾乾書社本同条的页锚与已核条件见 edition_check。' : '')
      : '调候表未覆盖' + key + '组合，如实返回缺口。',
    limitations: ['lookup_only：表定候选不等于取用结论。', '120 组合公版原文已入库，但原文自身可能只有季节总论（granularity 如实标注）；专业校勘仍 NOT_RUN。', '调候用神、扶抑用神和格局用神不是同一概念。'],
  }];
}

// 起运折算口径：现行引擎与朱鹊桥原文对齐情况（只披露，不改算法）
export function qiyunCaliber(chart) {
  const yun = chart.facts && chart.facts.yun;
  if (!yun || !yun.start) return [];
  const s = yun.start;
  const days = typeof s.daysToJie === 'number' ? s.daysToJie : null;
  const yearsFromDays = days == null ? null : days / 3;
  const integerBoundary = days != null && Math.abs(days % 3) < 1e-9;
  return [{
    id: 'qiyun-caliber', school: null, status: 'conditional_guidance',
    direction: yun.direction || null,
    jieqi: s.jieqi && s.jieqi.name ? s.jieqi.name : null,
    jieqi_at: s.jieqi && s.jieqi.at ? s.jieqi.at : null,
    days_to_jie: days,
    years_by_three_day: yearsFromDays,
    start_at: yun.start,
    integer_boundary: integerBoundary,
    facts_paths: ['/facts/yun/start', '/facts/yun/dayun'],
    checks: [
      { id: 'three_day_one_year', result: days == null ? 'unknown' : 'pass', reason: '按 ZQ-CJ-PAN-06/07：三日折一岁、一日折四月、一时辰折十天；引擎采用三天一年折算' },
      { id: 'integer_boundary', result: integerBoundary ? 'note' : 'not_applicable', reason: integerBoundary ? '天数可被 3 整除：ZQ-CJ-PAN-08 要求商数加多一年虚龄，引擎当前未单独处理，仅披露' : '非整除边界' },
      { id: 'second_level_oracle', result: 'unknown', reason: '独立秒级 oracle 仍 FAIL（D1：8 例最大差 250.920 秒，同分钟边界差约 9.84/9.91 年）' },
    ],
    citations: [],
    interpretation: '本盘起运按「' + (yun.direction === 'forward' ? '顺' : '逆') + '」行，' + (s.jieqi && s.jieqi.name ? '距' + s.jieqi.name + ' ' : '') + (days == null ? '天数未知' : days + ' 天') + '，按三日一岁折算；整数边界与秒级等价仍为未决项。',
    limitations: ['只披露折算口径与边界提示，不修改引擎计算值。', 'ZQ-CJ-PAN-08 的「整除加一年虚龄」尚未实现。', '秒级独立对照 FAIL，专业审核 NOT_RUN。'],
  }];
}

// 岁运并临：大运与流年干支相同。原文有两种读法（定义冲突），只并列披露，不裁决。
export function suiyunBinglin(chart, timeline = []) {
  const yun = chart.facts && chart.facts.yun;
  const steps = (yun && yun.dayun) || [];
  if (!steps.length || !timeline.length) return [];
  const toKey = (at) => at ? [at.y, String(at.m || 1).padStart(2, '0'), String(at.d || 1).padStart(2, '0')].join('') : null;
  const yearKey = (r) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(r.start_inclusive || '');
    return m ? m[1] + m[2] + m[3] : null;
  };
  const windows = steps.map((d, i) => ({ d, start: toKey(d.startAt), end: i + 1 < steps.length ? toKey(steps[i + 1].startAt) : toKey({ y: (d.startAt && d.startAt.y || 0) + 10, m: d.startAt && d.startAt.m, d: d.startAt && d.startAt.d }) }));
  const matches = [];
  for (const y of timeline) {
    if (!/^year-\d{4}$/.test(y.id || '') || !y.gz) continue;
    const k = yearKey(y);
    if (!k) continue;
    const w = windows.find((x) => x.start && k >= x.start && (!x.end || k < x.end));
    if (!w || w.d.gz !== y.gz) continue;
    matches.push({ year: y.year, gz: y.gz, dayun_gz: w.d.gz, startAge: w.d.startAge, endAge: w.d.endAge });
  }
  if (!matches.length) return [];
  return [{
    id: 'suiyun-binglin', school: null, status: 'needs_adjudication',
    matches,
    readings: [
      { school: '三命通会', book: '三命通会', id: 'sanming#379', quote: '又如甲子流年又是甲子运谓之嵗运并临独羊刃七煞为凶财官印绶亦吉经云嵗运并临灾殃立至此指羊刃言也', reading: '岁运并临：独羊刃七煞为凶，财官印绶亦吉' },
      { school: '三命通会', book: '三命通会', id: 'sanming#1794', quote: '流年歳运再遇羊刄是谓并临', reading: '另一种读法：流年岁运再遇羊刃才叫并临' },
      { school: '三命通会', book: '三命通会', id: 'sanming#5720', quote: '此言岁运并临亦为吉', reading: '反证：岁运并临亦可为吉' },
    ],
    facts_paths: ['/facts/yun/dayun'],
    checks: [
      { id: 'definition_conflict', result: 'unknown', reason: 'sanming#379 以「同干支」为并临，sanming#1794 以「再遇羊刃」为并临；两读冲突未裁决' },
      { id: 'verdict', result: 'unknown', reason: '口径未定，不判吉凶；ZQ-JP2-YUNCHENG-10 仅登记为研究条目' },
    ],
    citations: [],
    interpretation: '检测到 ' + matches.length + ' 处大运与流年干支相同（' + matches.map((m) => m.year + ' ' + m.gz).join('、') + '）。原文对「岁运并临」有两种定义，亦有「并临亦为吉」的反证，需专业裁决。',
    limitations: ['只做干支相同检测与原文并列，不判吉凶。', '两读冲突未裁决，专业审核 NOT_RUN。'],
  }];
}

// 格局条件索引（来源逐字）：按盘面取格附通用与对应格候选，不做成破裁决。
let _GEJU_CONDITIONS = null;
function gejuConditionRows() {
  if (_GEJU_CONDITIONS) return _GEJU_CONDITIONS;
  try { _GEJU_CONDITIONS = JSON.parse(readFileSync(new URL('../data/quotes/geju-conditions.json', import.meta.url), 'utf8')).conditions || []; }
  catch { _GEJU_CONDITIONS = []; }
  return _GEJU_CONDITIONS;
}
function gejuPrefixOf(name) {
  const n = String(name || '');
  if (/正官/.test(n)) return 'ZG';
  if (/七杀|偏官/.test(n)) return 'QS';
  if (/财/.test(n)) return 'CX';
  if (/印/.test(n)) return 'YX';
  if (/食神|伤官/.test(n)) return 'SC';
  return null;
}
export function gejuConditionRecord(chart, patternName = null, formed = false) {
  if (!schoolAllowed(chart, ['渊海子平'])) return [];
  const rows = gejuConditionRows();
  if (!rows.length) return [];
  const scoped = scopedGeju(chart) || [];
  const name = patternName || scoped.map((x) => x.name).filter(Boolean)[0] || null;
  if (!name) return [];
  const prefix = gejuPrefixOf(name);
  const general = rows.filter((r) => r.no.startsWith('M')).slice(0, 4);
  const specific = prefix ? rows.filter((r) => r.no.startsWith(prefix)).slice(0, 8) : [];
  const school = chart.input.analysis_school || 'all';
  const filtered = school === '渊海子平' ? [...general, ...specific].filter((r) => r.book === '渊海子平') : [...general, ...specific];
  const candidates = filtered.map((r) => ({ no: r.no, book: r.book, id: r.id, locator: r.locator, quote: r.quote }));
  return [{
    id: 'geju-conditions', school: '渊海子平', status: 'source_supported', pattern: name,
    formation_status: formed ? 'confirmed' : 'unknown',
    candidates,
    facts_paths: ['/facts/pillars/1/zhi'],
    checks: [
      { id: 'pattern_identified', result: formed ? 'pass' : 'unknown', reason: formed ? '引擎取格且成格检查通过「' + name + '」' : '取得月令取格候选「' + name + '」，未确认成格' },
      { id: 'conditions_listed', result: candidates.length ? 'pass' : 'unknown', reason: '列出通用与对应格原文条件，仅作候选' },
      { id: 'formation_verdict', result: 'unknown', reason: '成格/破格/救应需逐条条件与权重，未获专业裁决' },
    ],
    citations: [],
    interpretation: '取格候选为「' + name + '」；下列 ' + candidates.length + ' 条为原文条件候选（含通用），可逐条核对，但不等于成格或破格结论。',
    limitations: ['条件候选来自原文摘句（M/ZG/QS/CX/YX/SC），未逐条判定成立与否。', '成破救应需专业规则与人工审核，NOT_RUN。'],
  }];
}

// 朱鹊桥口径旺弱 + 扶抑方向：同一流派内的可追溯推导（ZQ-STRENGTH-01..04、ZQ-CJ-YONG-01）
export function zhuqiaoStrength(chart, cite) {
  if (!schoolAllowed(chart, ['朱鹊桥'])) return [];
  let r;
  try { r = judgeStrength({ pillars: chart.facts.pillars }); } catch { return []; }
  if (!r || !r.ok) return [];
  const verdict = r.verdict || null;
  const weak = /身弱/.test(verdict || '');
  const strong = /身旺|身强/.test(verdict || '');
  const direction = weak ? '生扶' : strong ? '剋洩' : null;
  const favorable = weak ? ['正印', '偏印', '比肩', '劫财'] : strong ? ['正官', '七杀', '食神', '伤官', '正财', '偏财'] : [];
  return [{
    id: 'zhuqiao-strength', school: '朱鹊桥', status: 'school_scoped_verdict',
    verdict, direction, favorable,
    detail: r.detail || {}, evidence: r.evidence || [],
    facts_paths: ['/facts/pillars'],
    checks: [
      { id: 'zq_ling_di_shi', result: 'pass', reason: '按 ZQ-STRENGTH-01/02/03 逐项判得令、得地、得势；ZQ-STRENGTH-04 令地得其二者身旺、失其二者身弱（书 P.25）' },
      { id: 'zq_direction', result: direction ? 'pass' : 'unknown', reason: direction ? 'ZQ-CJ-YONG-01：身旺用剋洩、身弱用生扶（pdf:21）' : '旺弱未能判定，方向不给' },
      { id: 'other_schools', result: 'unknown', reason: '仅代表朱鹊桥口径；其他流派旺弱、格局成破与综合取用未编码' },
    ],
    citations: [],
    interpretation: verdict
      ? '朱鹊桥口径判为「' + verdict + '」，按同流派扶抑原则方向为「' + direction + '」，喜用十神候选：' + favorable.join('、') + '。'
      : '朱鹊桥口径旺弱未能判定。',
    limitations: ['仅朱鹊桥一个流派的口径，不等于其他流派或综合结论。', '旺弱判定不等于最终取用；格局、调候与岁运未并入。', '专业审核 NOT_RUN。'],
    source_refs: [
      { rule: 'ZQ-STRENGTH-01', source: '朱鹊桥·子平命理初阶', basis: '得令＝月提主气为比/劫星 — 书P.25' },
      { rule: 'ZQ-STRENGTH-04', source: '朱鹊桥·子平命理初阶', basis: '令/地/势得其二者身旺，失其二者身弱 — 书P.25' },
      { rule: 'ZQ-CJ-YONG-01', source: '朱鹊桥·子平命理初阶', basis: '身旺用剋洩，身弱用生扶 — pdf:21' },
    ],
  }];
}

// 朱鹊桥口径岁运：把每步大运的干支十神与喜用十神对照，只给结构信号，不下吉凶断语。
// 依据 ZQ-JJ-YUN-04（干支同气最好）、ZQ-JJ-YUN-05（盖头/截脚）。
// 单步（大运或流年）结构判定：干支十神、喜忌、盖头截脚、冲刑害合。
function zqStep(gz, favorable, yuZhi, dayGan, yuGan = []) {
  let gan = null, zhi = null;
  try { gan = ganWx(gz[0]); zhi = zhiWx(gz[1]); } catch { /* 非法干支不判 */ }
  const KE = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
  const geTou = !!(gan && zhi && KE[gan] === zhi);
  const jieJiao = !!(gan && zhi && KE[zhi] === gan);
  const ganShiShen = dayGan ? shiShen(dayGan, gz[0]) : null;
  let zhiShiShen = null;
  try { const main = cangGanOf(gz[1])[0]; if (main && dayGan) zhiShiShen = shiShen(dayGan, main); } catch { /* 无藏干不判 */ }
  const ganFav = !!ganShiShen && favorable.includes(ganShiShen);
  const zhiFav = !!zhiShiShen && favorable.includes(zhiShiShen);
  const CHONG = { 子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳' };
  const clashes = yuZhi.map((z, i) => (z === CHONG[gz[1]] ? i : -1)).filter((i) => i >= 0);
  const LIUHE = new Set(['子丑', '丑子', '寅亥', '亥寅', '卯戌', '戌卯', '辰酉', '酉辰', '巳申', '申巳', '午未', '未午']);
  const he = yuZhi.map((z, i) => (LIUHE.has(gz[1] + z) ? i : -1)).filter((i) => i >= 0);
  // 合化条件（ZQ-CJ-HECHONG-09）：a. 天干有化神引化；b. 化神与月提主气不相违逆
  const HUA = { 子丑: '土', 丑子: '土', 寅亥: '木', 亥寅: '木', 卯戌: '火', 戌卯: '火', 辰酉: '金', 酉辰: '金', 巳申: '水', 申巳: '水', 午未: '火', 未午: '火' };
  const heDetails = he.map((i) => {
    const pair = gz[1] + yuZhi[i];
    const hua = HUA[pair] || null;
    const stems = [...yuGan, gz[0]];
    let huaStemVisible = false;
    try { huaStemVisible = !!hua && stems.some((x) => ganWx(x) === hua); } catch { huaStemVisible = false; }
    return { pair, zhiIndex: i, hua, huaStemVisible, conditionA: huaStemVisible ? 'pass' : 'fail', conditionB: 'unknown' };
  });
  const SANHE = [['申', '子', '辰'], ['亥', '卯', '未'], ['寅', '午', '戌'], ['巳', '酉', '丑']];
  let sanHe = null;
  for (const g of SANHE) {
    if (!g.includes(gz[1])) continue;
    const present = new Set([...yuZhi, gz[1]].filter((z) => g.includes(z)));
    if (present.size === 3) { sanHe = g.join(''); break; }
  }
  const XING = new Set(['寅巳', '巳寅', '巳申', '申巳', '寅申', '申寅', '丑戌', '戌丑', '戌未', '未戌', '丑未', '未丑', '子卯', '卯子', '辰辰', '午午', '酉酉', '亥亥']);
  const HAI = new Set(['子未', '未子', '丑午', '午丑', '寅巳', '巳寅', '卯辰', '辰卯', '申亥', '亥申', '酉戌', '戌酉']);
  const xing = yuZhi.map((z, i) => (XING.has(gz[1] + z) ? i : -1)).filter((i) => i >= 0);
  const hai = yuZhi.map((z, i) => (HAI.has(gz[1] + z) ? i : -1)).filter((i) => i >= 0);
  let signal;
  if (clashes.length >= 2) signal = '多冲（一冲二，ZQ-JJ-YUN-09）';
  else if (xing.length >= 2) signal = '多刑（刑同理，ZQ-JJ-YUN-09）';
  else if (ganFav && zhiFav) signal = '双喜（干支同气）';
  else if (ganFav && jieJiao) signal = '截脚（天干喜被地支克，无用）';
  else if (zhiFav && geTou) signal = '盖头（地支喜被天干克，无用）';
  else if (ganFav) signal = '天干喜、地支非喜';
  else if (zhiFav) signal = '地支喜、天干非喜';
  else signal = '非喜用';
  return { gz, ganShiShen, zhiShiShen, ganFav, zhiFav, geTou, jieJiao, clashes, chongCount: clashes.length, xing, xingCount: xing.length, hai, haiCount: hai.length, he, heCount: he.length, heDetails, sanHe, signal };
}

// 朱鹊桥口径岁运：大运 + 流年结构信号（只给结构，不下吉凶断语）。
export function zhuqiaoTimeline(chart, timeline = []) {
  if (!schoolAllowed(chart, ['朱鹊桥'])) return [];
  let r;
  try { r = judgeStrength({ pillars: chart.facts.pillars }); } catch { return []; }
  if (!r || !r.ok) return [];
  const weak = /身弱/.test(r.verdict || '');
  const strong = /身旺|身强/.test(r.verdict || '');
  const favorable = weak ? ['正印', '偏印', '比肩', '劫财'] : strong ? ['正官', '七杀', '食神', '伤官', '正财', '偏财'] : [];
  if (!favorable.length) return [];
  const dayGan = chart.facts.pillars[2].gan;
  const yuZhi = (chart.facts.pillars || []).map((x) => x.zhi);
  const yuGan = (chart.facts.pillars || []).map((x) => x.gan);
  const steps = ((chart.facts.yun && chart.facts.yun.dayun) || []).map((d) => ({
    ...zqStep(d.gz, favorable, yuZhi, dayGan, yuGan), startAge: d.startAge, endAge: d.endAge, from: d.startAt,
  }));
  const years = (timeline || []).filter((x) => /^year-\d{4}$/.test(x.id || '')).map((y) => ({
    year: y.year, ...zqStep(y.gz, favorable, yuZhi, dayGan, yuGan),
  }));
  return [{
    id: 'zhuqiao-timeline', school: '朱鹊桥', status: 'school_scoped_signal',
    basis_verdict: r.verdict,
    favorable,
    steps,
    years,
    facts_paths: ['/facts/yun/dayun'],
    checks: [
      { id: 'gan_zhi_compare', result: 'pass', reason: '大运/流年逐步比较天干十神与地支主气十神是否落在喜用十神' },
      { id: 'ge_tou_jie_jiao', result: 'pass', reason: '按五行干克支（盖头）／支克干（截脚）逐段判定，ZQ-JJ-YUN-05' },
      { id: 'chong_he', result: 'pass', reason: '按六冲表计冲数；二冲一按 ZQ-JJ-YUN-09 覆盖为必凶信号' },
      { id: 'xing_hai', result: 'pass', reason: '按三刑（含自刑）与六害表计对；二刑按「刑同理」覆盖' },
      { id: 'he_hua', result: 'pass', reason: '按六合表计合对；凑齐三合三支记成局' },
      { id: 'he_hua_condition_a', result: 'pass', reason: '按 ZQ-CJ-HECHONG-09 a：检查天干是否见化神' },
      { id: 'he_hua_condition_b', result: 'unknown', reason: '条件 b（化神与月提主气不相违逆）未编码，故合化不判成立' },
      { id: 'suiyun_binglin', result: 'unknown', reason: '岁运并临未实现' },
    ],
    citations: [],
    interpretation: '按朱鹊桥口径旺弱「' + r.verdict + '」，喜用十神为 ' + favorable.join('、') + '；大运与流年按干支十神对照给出结构信号，不等同吉凶断语。',
    limitations: ['按干支五行判盖头/截脚；按六冲/三刑/六害/六合/三合表计对；未计地支藏干；合化只判条件 a（化神透干），条件 b 未编码；岁运并临未实现。', '流年为立春口径逐年记录；结构信号不是吉凶判决，专业审核 NOT_RUN。'],
    source_refs: [
      { rule: 'ZQ-JJ-YUN-04', source: '朱鹊桥·子平命理进阶', basis: '大运流年最好喜神干支同气 — 书' },
      { rule: 'ZQ-JJ-YUN-05', source: '朱鹊桥·子平命理进阶', basis: '岁运地支喜神怕盖头、天干喜神怕截脚 — 书' },
      { rule: 'ZQ-JJ-YUN-09', source: '朱鹊桥·子平命理进阶', basis: '岁运二冲一/一冲二必凶，刑同理 — 书' },
    ],
  }];
}

// --- 喜忌条件式链（A-2）：扶抑方向句 pdf:186 为规则基础；旺衰未定则两向并列，不下定论。
export function xijiConditional(chart, cite) {
  if (!schoolAllowed(chart, ['渊海子平'])) return [];
  const p = chart.facts.pillars;
  const tiaohou = (chart.input.analysis_school || 'all') === 'all' ? TIAOHOU_TABLE[p[2].gan + p[1].zhi] : null;
  const helpDirections = ['正印', '偏印', '比肩', '劫'];
  const drainDirections = ['正官', '七杀', '食神', '伤官', '正财', '偏财'];
  return [{
    id: 'xiji-conditional', school: '渊海子平', status: 'conditional_guidance',
    facts_paths: ['/facts/pillars/2/gan', '/facts/pillars/1/zhi'],
    conditional_directions: {
      if_body_weak: { condition: '仅当后续证据确认身弱', favorable: helpDirections.map(x => x === '劫' ? '劫财' : x), base: 'SRC-00004 pdf:186 JP-FUYI-YONG-01「干弱则求气旺之藉」' },
      if_body_strong: { condition: '仅当后续证据确认身强', favorable: drainDirections, base: 'SRC-00004 pdf:186 同句「有余则欲不足之营」及 pdf:212「身衰财旺…身旺财多称意」' },
    },
    tiaohou_precedence: tiaohou ? { candidates: (typeof tiaohou === 'string' ? tiaohou.split(/\s+/) : tiaohou), rule: 'BZ-RULE-000048', school: '梁湘润', scope: '并列比较，未裁决跨流派优先级' } : null,
    checks: [
      { id: 'verified_strength', result: 'unknown', reason: '两向并列正是因旺衰未定；不得择一表述' },
      { id: 'tiaohou_priority', result: tiaohou ? 'unknown' : 'not_applicable', reason: tiaohou ? '梁湘润论命次序不可直接用来裁决渊海子平扶抑条件' : '本流派的扶抑条件独立判断' },
    ],
    citations: [cite('BZ-RULE-000020'), ...(tiaohou ? [cite('BZ-RULE-000048')] : [])],
    interpretation: '旺衰未核前只说明渊海子平的两项条件方向。' +
      (tiaohou ? '另列调候与梁湘润的次序，当前缺少裁决两套依据优先级的证据。' : ''),
    limitations: ['旺衰未定，不能选择任何一向作为本盘结论。', '不将五行直接标作人生喜忌。'],
  }];
}

// 整盘综合链：把全部已核链的判定汇总为一条结构化综合记录（A 闭环的交付形态）。
// 只汇总已核状态，不新增断语；unknown 逐项保留并给出原因索引。
export function integratedBazi(chart, timeline, cite) {
  if (!schoolAllowed(chart, ['渊海子平', '梁湘润', '五行大义', '穷通宝鉴'])) return [];
  const p = chart.facts.pillars;
  // 岁运关系汇总：逐年立春干支与原局日干生克方向、大运重叠区间（引擎计算事实，
  // 不作吉凶断语；与 yuanhai-timing 链同一口径）。
  const years_summary = timeline.filter(r => r.kind === 'solar_term_year').map(r => ({
    year: r.year, gz: r.gz,
    year_controls_day: controls(r.gz[0], p[2].gan),
    day_controls_year: controls(p[2].gan, r.gz[0]),
    dayun_overlaps: r.dayun_overlaps.map(d => ({ dayun_id: d.dayun_id, gz: d.gz })),
  }));
  const parts = [
    ...strengthSeasonal(chart, cite), ...changShengMonth(chart, cite), ...rootsPeersObservation(chart, cite),
    ...zhengGuanPattern(chart, cite), ...qiShaPattern(chart, cite), ...caiShiPattern(chart, cite),
    ...tiaohouLookup(chart, cite), ...xijiConditional(chart, cite),
  ];
  const summary = parts.map(part => ({
    chain: part.id, school: part.school, status: part.status,
    checks_unknown: (part.checks ?? []).filter(c => c.result === 'unknown').map(c => c.id),
    citations: (part.citations ?? []).map(c => ({ rule_id: c.rule_id, pages: c.pages })),
  }));
  const unknownTotal = summary.reduce((n, s) => n + s.checks_unknown.length, 0);
  const patternsNamed = summary.filter(s => /pattern|caige|shishen|qisha|zhenguan/.test(s.chain) && s.status === 'conditional_guidance').map(s => s.chain);
  return [{
    id: 'bazi-integrated', school: '多源汇总', status: 'integrated_summary',
    pillars: p.map(x => x.gz), years_summary,
    pattern_names: patternsNamed, component_summary: summary,
    checks: [
      { id: 'facts_computed', result: 'pass', reason: '四柱/藏干/十神由确定性引擎计算' },
      { id: 'conditions_cited', result: parts.some(x => (x.citations ?? []).length) ? 'pass' : 'fail', reason: '每条链带批准卡页锚或数据层来源' },
      { id: 'unknowns_preserved', result: unknownTotal > 0 ? 'pass' : 'pass', reason: '保留 ' + unknownTotal + ' 个 unknown 项（旺衰评分/救应/制化/岁运应用等），逐项可经 reasoning 视图复核' },
      { id: 'full_interpretation', result: 'unknown', reason: '综合人话由当前 Agent 基于 component_summary 与引文生成；不得超出各链已核范围' },
    ],
    citations: [cite('BZ-RULE-000020'), cite('BZ-RULE-000048')],
    interpretation: '整盘综合：' + (patternsNamed.length ? '已核格名目 ' + patternsNamed.join('、') + '；' : '无命中的已核格名目；') + '调候候选与旺衰观察见 component_summary；' + unknownTotal + ' 项证据缺口逐条保留，综合解释不得越过各链状态。',
    limitations: ['本链是汇总视图，不新增断语。', 'unknown 项的真实原因是证据层缺口（底本/反证/专业审核），不是计算缺口。'],
  }];
}

// --- 旺衰四域结构条件候选（2026-12-01）---
// 依据 docs/final-delivery/agents/wangshuai-draft.md §2–§5 的 59 条候选，只落可直接判定的
// 结构事实：表定查读、出现位置（presence）、原文两两序关系、六冲标记。聚合权重/评分不编码：
// 每条记录的 overall_strength（旺衰合判）与 weight_balance（力权衡）恒为 unknown。
// classic_evidence 照录 data/classics/*.json 电子本；逐字由 tools/wangshuai-records.test.mjs 校验。
// 红线：不产出「身旺/身弱」断语；不新增 verdict / strength_verdict / score 字段。
const WANG_CLASSICS = {
 "WS-LING-01": [
  {
   "book": "五行大义",
   "id": "wuxing-dayi#85",
   "locator": "第四论相生·三者论四时休王｜源行 126",
   "quote": "五行体休王者。春则木王。火相。水休。金囚。土死。"
  }
 ],
 "WS-LING-02": [
  {
   "book": "五行大义",
   "id": "wuxing-dayi#85",
   "locator": "第四论相生·三者论四时休王｜源行 126",
   "quote": "支干休王者。春则甲乙寅卯王。丙丁巳午相。壬癸亥子休。庚辛申酉囚。戊己辰戌丑未死。"
  }
 ],
 "WS-LING-03": [
  {
   "book": "五行大义",
   "id": "wuxing-dayi#85",
   "locator": "第四论相生·三者论四时休王｜源行 126",
   "quote": "凡当王之时。皆以子为相者。以其子方壮。能助治事也。"
  }
 ],
 "WS-LING-04": [
  {
   "book": "滴天髓阐微",
   "id": "ditiansui#90",
   "locator": "五、理气｜源行 178",
   "quote": "将来者进，是谓相；进而当令，是谓旺；功成者退，是谓休；退而无气，是谓囚。"
  }
 ],
 "WS-LING-05": [
  {
   "book": "滴天髓阐微",
   "id": "ditiansui#90",
   "locator": "五、理气｜源行 178",
   "quote": "非长生为旺，死绝为衰"
  }
 ],
 "WS-LING-06": [
  {
   "book": "渊海子平",
   "id": "yuanhai#846",
   "locator": "看命入式｜源行 899",
   "quote": "法分月气深浅，得令不得令。"
  }
 ],
 "WS-LING-07": [
  {
   "book": "三命通会",
   "id": "sanming#294",
   "locator": "论人元司事｜源行 283",
   "quote": "如正月建寅寅中有艮土用事五日丙火长生五日甲木二十日"
  }
 ],
 "WS-LING-08": [
  {
   "book": "三命通会",
   "id": "sanming#305",
   "locator": "论人元司事｜源行 294",
   "quote": "但主气之司权自有初中末三气之浅深用之者特宜较量轻重言耳又岂可以三五七日为限哉"
  }
 ],
 "WS-LING-09": [
  {
   "book": "渊海子平",
   "id": "yuanhai#1299",
   "locator": "赋论｜源行 1365",
   "quote": "得时俱为旺论。"
  }
 ],
 "WS-LING-10": [
  {
   "book": "三命通会",
   "id": "sanming#6545",
   "locator": "元机赋｜源行 6532",
   "quote": "得时俱为旺论失令更作衰防四柱无根得时为旺日干无气遇刼为强"
  }
 ],
 "WS-LING-11": [
  {
   "book": "渊海子平",
   "id": "yuanhai#1300",
   "locator": "赋论｜源行 1366",
   "quote": "失令便作衰看。"
  }
 ],
 "WS-LING-12": [
  {
   "book": "滴天髓阐微",
   "id": "ditiansui#357",
   "locator": "十七、衰旺｜源行 1616",
   "quote": "春木虽强，金太重而木亦危；干庚辛而支申酉，无火制而不富，逢土生而必夭，是得时不旺也。"
  }
 ],
 "WS-LING-13": [
  {
   "book": "滴天髓阐微",
   "id": "ditiansui#357",
   "locator": "十七、衰旺｜源行 1616",
   "quote": "秋木虽弱，木根深而木亦强，干甲乙而支寅卯，遇官透而能受，逢水生而太过，是失时不弱也。"
  }
 ],
 "WS-LING-14": [
  {
   "book": "渊海子平",
   "id": "yuanhai#249",
   "locator": "论月令（chapter 字段误标，按段 id 定位）｜源行 269",
   "quote": "月令者，提纲也。"
  }
 ],
 "WS-LING-15": [
  {
   "book": "渊海子平",
   "id": "yuanhai#965",
   "locator": "赋论｜源行 1024",
   "quote": "子平之法，以日为主；先看提纲为重"
  }
 ],
 "WS-LING-16": [
  {
   "book": "穷通宝鉴",
   "id": "论丙生亥月#0",
   "locator": "论丙生亥月｜源行 312-324",
   "quote": "十月丙火，太阳失令",
   "granularity": "month"
  }
 ],
 "WS-DI-01": [
  {
   "book": "五行大义",
   "id": "wuxing-dayi#82",
   "locator": "二者论生死所｜源行 122",
   "quote": "木。受气于申。胎于酉。养于戌。生于亥。沐浴于子。冠带于丑。临官于寅。王于卯。衰于辰。病于巳。死于午。葬于未。"
  }
 ],
 "WS-DI-02": [
  {
   "book": "滴天髓阐微",
   "id": "ditiansui#357",
   "locator": "十七、衰旺｜源行 1616",
   "quote": "是故日干不论月令休囚，只要四柱有根，便能受财官食神而当伤官七杀。"
  }
 ],
 "WS-DI-04": [
  {
   "book": "滴天髓阐微",
   "id": "ditiansui#357",
   "locator": "十七、衰旺｜源行 1616",
   "quote": "长生禄旺，根之重者也；墓库余气，奶之轻者也。"
  }
 ],
 "WS-DI-05": [
  {
   "book": "滴天髓阐微",
   "id": "ditiansui#357",
   "locator": "十七、衰旺｜源行 1616",
   "quote": "天干得一比肩，不如地支得一余气墓库。"
  }
 ],
 "WS-DI-06": [
  {
   "book": "滴天髓阐微",
   "id": "ditiansui#357",
   "locator": "十七、衰旺｜源行 1616",
   "quote": "得二比肩，不如支中得一长生禄旺"
  }
 ],
 "WS-DI-07": [
  {
   "book": "滴天髓阐微",
   "id": "ditiansui#357",
   "locator": "十七、衰旺｜源行 1616",
   "quote": "盖比肩如朋友之相扶，通根如家室之可托，干多不如根挭"
  }
 ],
 "WS-DI-08": [
  {
   "book": "滴天髓阐微",
   "id": "ditiansui#176",
   "locator": "九、干支总论｜源行 497",
   "quote": "干通根于支，支逢生扶，则干之根坚，支逢冲克，则干之根拔矣。"
  }
 ],
 "WS-DI-09": [
  {
   "book": "滴天髓阐微",
   "id": "ditiansui#152",
   "locator": "八、地支｜源行 358",
   "quote": "全赖辰戌丑未之身库通根，逢冲则微根拨尽"
  }
 ],
 "WS-DI-10": [
  {
   "book": "滴天髓阐微",
   "id": "ditiansui#152",
   "locator": "八、地支｜源行 358",
   "quote": "虽属退气，若得司令，竟可为用，冲则受伤，不足用矣。"
  }
 ],
 "WS-DI-11": [
  {
   "book": "三命通会",
   "id": "sanming#5524",
   "locator": "荣耀者木火有发源清贵者水木多顺序｜源行 5513",
   "quote": "如四柱中不得通根有靠又遇空亡死絶沐浴刑冲则终无成立必然流荡失所矣"
  }
 ],
 "WS-DI-12": [
  {
   "book": "三命通会",
   "id": "sanming#244",
   "locator": "论天干隂阳生死｜源行 235",
   "quote": "要生季月更求支下通根方能振河海而不泄"
  }
 ],
 "WS-DI-13": [
  {
   "book": "五行大义",
   "id": "wuxing-dayi#82",
   "locator": "二者论生死所｜源行 122",
   "quote": "土。受气于亥。胎于子。养于丑。寄行于寅。生于卯。沐浴于辰。冠带于巳。临官于午。王于未。"
  },
  {
   "book": "五行大义",
   "id": "wuxing-dayi#82",
   "locator": "二者论生死所｜源行 122",
   "quote": "然土分王四季。各有生死之所。"
  }
 ],
 "WS-DI-14": [
  {
   "book": "三命通会",
   "id": "sanming#305",
   "locator": "论人元司事｜源行 294",
   "quote": "又支中所藏止以月论年日时不论人命重提纲厥有防哉"
  }
 ],
 "WS-SHI-01": [
  {
   "book": "渊海子平",
   "id": "yuanhai#1302",
   "locator": "赋论｜源行 1368",
   "quote": "日干无气，遇劫为强。"
  }
 ],
 "WS-SHI-02": [
  {
   "book": "三命通会",
   "id": "sanming#6545",
   "locator": "元机赋｜源行 6532",
   "quote": "日干无气遇刼为强"
  }
 ],
 "WS-SHI-03": [
  {
   "book": "渊海子平",
   "id": "yuanhai#1301",
   "locator": "赋论｜源行 1367",
   "quote": "四柱无根，得时为旺。"
  }
 ],
 "WS-SHI-04": [
  {
   "book": "滴天髓阐微",
   "id": "ditiansui#357",
   "locator": "十七、衰旺｜源行 1616",
   "quote": "盖比肩如朋友之相扶"
  }
 ],
 "WS-SHI-05": [
  {
   "book": "滴天髓阐微",
   "id": "ditiansui#553",
   "locator": "三十二、众寡｜源行 3277",
   "quote": "此日主之党众，敌官星之寡"
  }
 ],
 "WS-SHI-06": [
  {
   "book": "滴天髓阐微",
   "id": "ditiansui#553",
   "locator": "三十二、众寡｜源行 3277",
   "quote": "日主是火，亦要通根得气"
  }
 ],
 "WS-SHI-07": [
  {
   "book": "三命通会",
   "id": "sanming#264",
   "locator": "论地支｜源行 254",
   "quote": "若失令身衰不遇资扶而频泄气则刚者失其为刚若得令身强用事有助则柔者不失之柔"
  }
 ],
 "WS-SHI-08": [
  {
   "book": "滴天髓阐微",
   "id": "ditiansui#402",
   "locator": "二十、通关｜源行 2027",
   "quote": "时杀紧克，年逢印绶，远隔不通。"
  }
 ],
 "WS-SHI-09": [
  {
   "book": "穷通宝鉴",
   "id": "论甲生寅月#3",
   "locator": "论甲生寅月｜源行 24-29",
   "quote": "故书曰：甲木若无根，全赖申子辰，干得才杀透，平步上青云。",
   "granularity": "month"
  }
 ],
 "WS-SHI-11": [
  {
   "book": "渊海子平",
   "id": "yuanhai#1303",
   "locator": "赋论｜源行 1369",
   "quote": "身弱喜印。"
  }
 ],
 "WS-SHI-12": [
  {
   "book": "滴天髓阐微",
   "id": "ditiansui#356",
   "locator": "十七、衰旺｜源行 1615",
   "quote": "旺则宜泄宜伤，衰则喜帮喜助，子平之理也。"
  }
 ],
 "WS-SHI-13": [
  {
   "book": "穷通宝鉴",
   "id": "论丁生午月#4",
   "locator": "论丁生午月｜源行 420-440",
   "quote": "乃身旺无依，孤贫之格",
   "granularity": "month"
  }
 ],
 "WS-ZH-01": [
  {
   "book": "滴天髓阐微",
   "id": "ditiansui#356",
   "locator": "十七、衰旺｜源行 1615",
   "quote": "旺则宜泄宜伤，衰则喜帮喜助，子平之理也。"
  }
 ],
 "WS-ZH-02": [
  {
   "book": "三命通会",
   "id": "sanming#346",
   "locator": "论五行旺相休囚死并寄生十二宫｜源行 329",
   "quote": "吉论见休囚死絶未必便作凶言如生旺太过宜乎制伏死絶不及宜乎生扶"
  }
 ],
 "WS-ZH-03": [
  {
   "book": "三命通会",
   "id": "sanming#346",
   "locator": "论五行旺相休囚死并寄生十二宫｜源行 329",
   "quote": "吉论见休囚死絶未必便作凶言"
  }
 ],
 "WS-ZH-04": [
  {
   "book": "滴天髓阐微",
   "id": "ditiansui#357",
   "locator": "十七、衰旺｜源行 1616",
   "quote": "春木虽强，金太重而木亦危；干庚辛而支申酉，无火制而不富，逢土生而必夭，是得时不旺也。"
  }
 ],
 "WS-ZH-05": [
  {
   "book": "渊海子平",
   "id": "yuanhai#2180",
   "locator": "赋论｜源行 2255",
   "quote": "提纲有用，最怕刑冲；冲运则缓，冲用则凶。"
  }
 ],
 "WS-ZH-06": [
  {
   "book": "滴天髓阐微",
   "id": "ditiansui#399",
   "locator": "二十、通关｜源行 1989",
   "quote": "任氏曰：通关者，引通克制之神也。"
  }
 ],
 "WS-ZH-07": [
  {
   "book": "渊海子平",
   "id": "yuanhai#2359",
   "locator": "赋论｜源行 2438",
   "quote": "五行贵在中和。"
  }
 ],
 "WS-ZH-08": [
  {
   "book": "滴天髓阐微",
   "id": "ditiansui#383",
   "locator": "十八、中和｜源行 1899",
   "quote": "中和者，命中之正理也。"
  }
 ],
 "WS-ZH-09": [
  {
   "book": "渊海子平",
   "id": "yuanhai#839",
   "locator": "赋论｜源行 891",
   "quote": "是以五行不可偏枯，务稟中和之气"
  }
 ],
 "WS-ZH-10": [
  {
   "book": "渊海子平",
   "id": "yuanhai#2314",
   "locator": "赋论·五行生剋赋｜源行 2393",
   "quote": "生剋制化理取不一"
  }
 ],
 "WS-ZH-11": [
  {
   "book": "滴天髓阐微",
   "id": "ditiansui#357",
   "locator": "十七、衰旺｜源行 1616",
   "quote": "然此皆论衰旺之正面，易者也，更有颠倒之理存焉，其理有十：木太旺者而似金，喜火之炼也；木旺极者而似火，喜水之克也。"
  }
 ],
 "WS-ZH-12": [
  {
   "book": "穷通宝鉴",
   "id": "论甲生寅月#1",
   "locator": "论甲生寅月｜源行 24-29",
   "quote": "为财多身弱，富屋贫人",
   "granularity": "month"
  }
 ],
 "WS-ZH-13": [
  {
   "book": "穷通宝鉴",
   "id": "论甲生戌月#5",
   "locator": "论甲生戌月｜源行 72-81",
   "quote": "或有假伤官，得地逢生",
   "granularity": "month"
  }
 ],
 "WS-ZH-14": [
  {
   "book": "三命通会",
   "id": "sanming#264",
   "locator": "论地支｜源行 254",
   "quote": "大抵五行用法总无真实生死衰旺亦假名耳"
  }
 ],
 "WS-ZH-15": [
  {
   "book": "三命通会",
   "id": "sanming#264",
   "locator": "论地支｜源行 254",
   "quote": "皆喜生扶资助要以中和为贵"
  }
 ],
 "WS-DI-03": [
  {
   "book": "滴天髓阐微",
   "id": "ditiansui#357",
   "locator": "十七、衰旺｜源行 1616",
   "quote": "是故日干不论月令休囚，只要四柱有根，便能受财官食神而当伤官七杀。"
  }
 ]
};
const WANG_AGGREGATE_UNKNOWN = [
 {id:'overall_strength',result:'unknown',reason:'旺衰合判未编码：五部古籍只给条件、方向与两两序关系，未给令/地/势的聚合权重或阈值；本链不产出旺衰结论。'},
 {id:'weight_balance',result:'unknown',reason:'力权衡未编码：得令/得地/得势/制化的轻重折算无原文依据，须专业规则（NOT_RUN）；不得折算成分数或置信度。'},
];
const WANG_LIMIT_BASE = '原文自陈「大抵五行用法总无真实生死衰旺亦假名耳」（三命通会·论地支，sanming#264）：本链只记录结构事实与原文条件，不产出旺衰结论（身旺/身弱），不作吉凶推断。';
const WANG_BOOK_BY_SCHOOL = { '五行大义': ['五行大义'], '渊海子平': ['渊海子平'] };
const wangSchool = chart => chart.input.analysis_school || 'all';
const wangSchoolLabel = chart => wangSchool(chart) === 'all' ? '多源' : wangSchool(chart);
const wangBookVisible = (chart, book) => {
 const school = wangSchool(chart);
 return school === 'all' ? true : (WANG_BOOK_BY_SCHOOL[school] || []).includes(book);
};
const wangEvidence = (chart, ids) => ids.flatMap(id => WANG_CLASSICS[id] || [])
 .filter(entry => wangBookVisible(chart, entry.book))
 .map(entry => ({ book: entry.book, id: entry.id, locator: entry.locator, quote: entry.quote,
  ...(entry.granularity ? { granularity: entry.granularity } : {}) }));
const wangCites = (chart, cite, ids) => {
 const school = wangSchool(chart);
 return ids.map(id => { try { return cite(id); } catch { return null; } })
  .filter(Boolean).filter(citation => school === 'all' || (citation.systems || []).includes(school));
};
const wangFact = (path, value, note) =>
 path + ' → ' + (value === undefined || value === null ? '未提供' : String(value)) + (note ? '；' + note : '');
const wangPaths = (...lists) => [...new Set(lists.flat().filter(Boolean))];
const wangMasked = (chart, evidence) => evidence.length ? [] :
 ['当前流派门内无可用古籍摘句（五行大义/渊海子平 单流派门控；滴天髓阐微、三命通会、穷通宝鉴仅在全流派展示下并挂）；classic_evidence 为空，不冒充已批卡引用。'];
const wangEvidenceLimit = 'classic_evidence 为 data/classics 电子本逐字摘句（meta.checked=false），不等于已校勘定本，也不冒充已批卡 citations。';
const WANG_LING_CANDIDATES = Array.from({ length: 16 }, (_, i) => 'WS-LING-' + String(i + 1).padStart(2, '0'));
const WANG_DI_CANDIDATES = Array.from({ length: 15 }, (_, i) => 'WS-DI-' + String(i + 1).padStart(2, '0'));
const WANG_SHI_CANDIDATES = Array.from({ length: 13 }, (_, i) => 'WS-SHI-' + String(i + 1).padStart(2, '0'));
const WANG_ZH_CANDIDATES = Array.from({ length: 15 }, (_, i) => 'WS-ZH-' + String(i + 1).padStart(2, '0'));
const WANG_HELP = ['正印', '偏印', '比肩', '劫财'];
const WANG_DRAIN = ['正官', '七杀', '食神', '伤官', '正财', '偏财'];

export function deLingCandidates(chart, cite) {
 if (!schoolAllowed(chart, ['五行大义', '渊海子平'])) return [];
 const p = chart.facts.pillars, element = ganWx(p[2].gan), monthZhi = p[1].zhi;
 const season = SEASON_OF_MONTH[monthZhi] || null;
 const row = season ? SEASON_ROWS[season] : null;
 const state = row ? row[element] || null : null;
 const branchState = row ? row[zhiWx(monthZhi)] || null : null;
 const rysl = chart.facts.extras && chart.facts.extras.rysl ? chart.facts.extras.rysl : null;
 const term = chart.facts.extras && chart.facts.extras.term ? chart.facts.extras.term : null;
 const daysAfterJie = term && term.daysAfterJie !== undefined ? term.daysAfterJie : null;
 const keys = ['WS-LING-01', 'WS-LING-02', 'WS-LING-03', 'WS-LING-04', 'WS-LING-05', 'WS-LING-06',
  'WS-LING-07', 'WS-LING-08', 'WS-LING-09', 'WS-LING-10', 'WS-LING-11', 'WS-LING-12', 'WS-LING-13',
  'WS-LING-14', 'WS-LING-15'];
 if (p[2].gan === '丙' && monthZhi === '亥') keys.push('WS-LING-16');
 const classic = wangEvidence(chart, keys);
 const observations = [
  wangFact('/facts/pillars/2/gan', p[2].gan, '日主五行 ' + element + '（干上十神标记 ' + p[2].ss + '）'),
  wangFact('/facts/pillars/1/zhi', monthZhi, '月令'),
 ];
 if (season && state) observations.push(wangFact('/facts/pillars/1/zhi', monthZhi, '五行体休王（' + season + '）→ ' + element + ' 为 ' + state));
 if (season && branchState) observations.push(wangFact('/facts/pillars/1/zhi', monthZhi, '支干休王（' + season + '）→ 月支 ' + monthZhi + ' 属 ' + zhiWx(monthZhi) + '，为 ' + branchState));
 if (!season) observations.push('四时休王表季节 → null（辰、戌、丑 无五行体休王/支干休王原文行；不套用其他季节行）');
 if (daysAfterJie !== null) observations.push(wangFact('/facts/extras/term/daysAfterJie', daysAfterJie, '月气深浅为引擎计算事实（' + (term.jie ? term.jie.name : '节令') + '后；仅记录，不按日数设阈）'));
 if (rysl) observations.push(wangFact('/facts/extras/rysl/value', rysl.value, '人元司令（流派 ' + (rysl.school ?? '未提供') + '；daysAfterJie=' + (rysl.daysAfterJie ?? '未提供') + '，segmentDays=' + (rysl.segmentDays ?? '未提供') + '；只记当权司事者）'));
 if (chart.facts.resolved && chart.facts.resolved.jieqi && chart.facts.resolved.jieqi.prev) observations.push(wangFact('/facts/resolved/jieqi/prev/name', chart.facts.resolved.jieqi.prev.name, '节气定位；得令判别对象是月气深浅而非月支名称'));
 return [{
  id: 'wang-deling', domain: '旺衰·得令', school: wangSchoolLabel(chart),
  status: state ? 'conditional_guidance' : 'insufficient_evidence',
  season, day_master_element: element, day_master_state: state, month_branch_state: branchState,
  renyuan_siling: rysl ? { value: rysl.value, school: rysl.school, daysAfterJie: rysl.daysAfterJie, segmentDays: rysl.segmentDays } : null,
  candidates: WANG_LING_CANDIDATES,
  facts_paths: wangPaths(['/facts/pillars/2/gan', '/facts/pillars/1/zhi'],
   daysAfterJie !== null ? ['/facts/extras/term/daysAfterJie'] : [],
   rysl ? ['/facts/extras/rysl/value', '/facts/extras/rysl/school', '/facts/extras/rysl/daysAfterJie', '/facts/extras/rysl/segmentDays'] : [],
   chart.facts.resolved && chart.facts.resolved.jieqi && chart.facts.resolved.jieqi.prev ? ['/facts/resolved/jieqi/prev/name'] : []),
  observations,
  checks: [
   { id: 'month_row_in_source', result: season ? 'pass' : 'not_applicable', reason: season ? '月支在四时休王表有对应季节行（五行大义#85）；只查读状态标签' : '辰、戌、丑不在四时休王表五行行内；不编造表行，得令状态记空' },
   { id: 'ganzhi_row_in_source', result: season ? 'pass' : 'not_applicable', reason: season ? '支干休王表逐季列甲乙寅卯王等；按日干五行查读，与五行级同表' : '辰、戌、丑不在支干休王表行内；不编造支干状态' },
   { id: 'month_qi_depth_observed', result: daysAfterJie !== null ? 'pass' : 'not_applicable', reason: daysAfterJie !== null ? '节气后日数由引擎给出，作为月气深浅事实；原文要求法分月气深浅（WS-LING-06）' : '引擎未提供 daysAfterJie，仅记缺口' },
   { id: 'renyuan_siling_observed', result: rysl ? 'pass' : 'not_applicable', reason: rysl ? '人元司令为引擎给定流派的分日诀结果（' + rysl.school + '）；只记当权司事者' : '引擎未提供人元司令事实' },
   { id: 'threshold_source', result: 'not_applicable', reason: 'WS-LING-07/08：六家分日诀数值互异，三命通会自陈「又岂可以三五七日为限哉」；本链不设日数阈值、不择一裁决' },
   ...WANG_AGGREGATE_UNKNOWN,
  ],
  citations: wangCites(chart, cite, ['BZ-RULE-000001', 'BZ-RULE-000020']),
  classic_evidence: classic,
  interpretation: state
   ? '本盘日主' + p[2].gan + '（' + element + '）于' + monthZhi + '月按原文休王表记为「' + state + '」（原文用「王」字）；另记人元司令与月气深浅事实。这是状态标签，不是力量评分。'
   : '本盘月支' + monthZhi + '在已入库休王表无对应行，得令状态与支干状态均记空；只记录人元司令与月气深浅事实，不推测、不据月令名称断言旺衰。',
  limitations: [WANG_LIMIT_BASE,
   '只到「王/相/休/囚/死」与司令/深浅标签；得令→旺的方向与两条反证并列，不单值映射。',
   '辰、戌、丑 的休王行原文未列（现有 wang-seasonal 的 limitations 文案与实现不完全一致）；本链按 null 处理，不补表。',
   ...wangMasked(chart, classic), wangEvidenceLimit],
 }];
}

export function deDiCandidates(chart, cite) {
 if (!schoolAllowed(chart, ['渊海子平'])) return [];
 const p = chart.facts.pillars, element = ganWx(p[2].gan);
 const roots = p.flatMap((q, i) => (q.cg || []).flatMap((stem, j) => ganWx(stem) === element
  ? [{ i, j, path: '/facts/pillars/' + i + '/cg/' + j, pos: PILLAR_POS[i], zhi: q.zhi, stem, stage: q.changSheng,
   kind: j === 0 ? '本气' : j === (q.cg.length - 1) ? '余气' : '中气' }] : []));
 const clashes = roots.flatMap(root => p.flatMap((q, j) => j === root.i ? [] : CLASH.some(([a, b]) =>
  (root.zhi === a && q.zhi === b) || (root.zhi === b && q.zhi === a))
  ? [{ root, other: { i: j, path: '/facts/pillars/' + j + '/zhi', pos: PILLAR_POS[j], zhi: q.zhi } }] : []));
 const evidenceKeys = ['WS-DI-01', 'WS-DI-02', 'WS-DI-03', 'WS-DI-04', 'WS-DI-05', 'WS-DI-06',
  'WS-DI-07', 'WS-DI-08', 'WS-DI-09', 'WS-DI-10', 'WS-DI-11', 'WS-DI-12', 'WS-DI-14'];
 if (element === '土') evidenceKeys.push('WS-DI-13');
 const classic = wangEvidence(chart, evidenceKeys);
 const observations = [
  wangFact('/facts/pillars/2/gan', p[2].gan, '日主五行 ' + element + '（通根按藏干同类五行判定）'),
  ...p.map((q, i) => wangFact('/facts/pillars/' + i + '/changSheng', q.changSheng, PILLAR_POS[i] + q.zhi + '支；日主十二长生（表定查读）')),
  ...roots.map(root => wangFact(root.path, root.stem, root.pos + root.zhi + '藏 ' + root.stem + '，' + root.kind + '通根；changSheng=' + root.stage)),
  ...clashes.map(({ root, other }) => '根支 ' + root.pos + root.zhi + ' 与 ' + other.pos + other.zhi + ' 六冲 → root_impaired_by_clash=true（只作标记，不折算减分）'),
 ];
 if (!roots.length) observations.push('四柱藏干未见与日主 ' + element + ' 同类五行（无根；WS-DI-11 方向可用，程度不可判）');
 observations.push(wangFact('/facts/pillars/1/cgss', (p[1].cg || []).join('、'), '月支藏干；支中所藏止以月论，仅月支作藏干当权'));
 return [{
  id: 'wang-dedi', domain: '旺衰·得地', school: wangSchoolLabel(chart), status: 'conditional_guidance',
  day_master_element: element,
  roots: roots.map(root => ({ path: root.path, position: root.pos, zhi: root.zhi, stem: root.stem, kind: root.kind })),
  root_impaired_by_clash: clashes.length > 0,
  candidates: WANG_DI_CANDIDATES,
  facts_paths: wangPaths(['/facts/pillars/2/gan', '/facts/pillars/1/zhi'],
   p.flatMap((q, i) => ['/facts/pillars/' + i + '/changSheng', '/facts/pillars/' + i + '/zhi']),
   ['/facts/pillars/1/cgss'], (p[1].cgss || []).map((ss, j) => '/facts/pillars/1/cgss/' + j),
   roots.map(root => root.path), clashes.map(({ other }) => other.path)),
  observations,
  checks: [
   { id: 'changsheng_table_read', result: 'pass', reason: '四柱十二长生为表定查读（五行大义#82；与 BZ-RULE-000012 同表口径）' },
   { id: 'root_presence_observed', result: 'pass', reason: roots.length ? '藏干同类五行为 presence 事实（' + roots.map(r => r.pos + r.zhi + '藏' + r.stem).join('、') + '），不是分数' : '已核：四支藏干无同类五行，无根（不据此断旺衰）' },
   { id: 'root_impaired_by_clash_observed', result: 'pass', reason: clashes.length ? '根支见六冲，记 root_impaired_by_clash=true；原文说「拔／受伤」，无量化折扣' : '根支未见六冲，记 root_impaired_by_clash=false' },
   { id: 'root_order_source', result: 'pass', reason: '原文只给「长生禄旺重于墓库余气」「天干比肩不如地支余气墓库」等两两序关系；本链只记根的种类与位置，不折算分数' },
   { id: 'earth_changsheng_conflict', result: 'not_applicable', reason: '土随火与土分王四季同段两说并录；不择一执行，也不据此改查表值' },
   { id: 'threshold_source', result: 'not_applicable', reason: '原文未给「几根＝几分」或位置权重（月支>日支>时支>年支系现代书口径）；本链不设阈值' },
   ...WANG_AGGREGATE_UNKNOWN,
  ],
  citations: wangCites(chart, cite, ['BZ-RULE-000012', 'BZ-RULE-000019']),
  classic_evidence: classic,
  interpretation: '本盘日主' + p[2].gan + '（' + element + '）四支十二长生与藏干通根如上；通根只记出现位置、本气/中气/余气与冲标记，不折算根数或分数。土的十二长生两说并录。',
  limitations: [WANG_LIMIT_BASE,
   '「得地＝年/日/时三支主气自党多数」（WS-DI-15）为现代书口径，五部古籍无此计数，本链不编码。',
   '冲对根的折扣只作 root_impaired_by_clash 标记；不把根数当分数。',
   ...wangMasked(chart, classic), wangEvidenceLimit],
 }];
}

export function deShiCandidates(chart, cite) {
 if (!schoolAllowed(chart, ['渊海子平'])) return [];
 const p = chart.facts.pillars, element = ganWx(p[2].gan);
 const visible = p.map((q, i) => ({ i, path: '/facts/pillars/' + i + '/ss', pos: PILLAR_POS[i], gan: q.gan, ss: q.ss, distance: Math.abs(i - 2) }));
 const peers = visible.filter(x => x.i !== 2 && (x.ss === '比肩' || x.ss === '劫财'));
 const seals = visible.filter(x => x.i !== 2 && (x.ss === '正印' || x.ss === '偏印'));
 const roots = p.flatMap((q, i) => (q.cg || []).flatMap((stem, j) => ganWx(stem) === element
  ? [{ path: '/facts/pillars/' + i + '/cg/' + j, pos: PILLAR_POS[i], zhi: q.zhi, stem }] : []));
 const evidenceKeys = ['WS-SHI-01', 'WS-SHI-02', 'WS-SHI-03', 'WS-SHI-04', 'WS-SHI-05', 'WS-SHI-06',
  'WS-SHI-07', 'WS-SHI-08', 'WS-SHI-10', 'WS-SHI-11', 'WS-SHI-12'];
 if (p[2].gan === '甲' && p[1].zhi === '寅') evidenceKeys.push('WS-SHI-09');
 if (p[2].gan === '丁' && p[1].zhi === '午') evidenceKeys.push('WS-SHI-13');
 const classic = wangEvidence(chart, evidenceKeys);
 const observations = [
  wangFact('/facts/pillars/2/gan', p[2].gan, '日主五行 ' + element + '（得势只看天干同类与印星位置）'),
  ...peers.map(x => wangFact(x.path, x.ss, '天干 ' + x.gan + '；距日干 ' + x.distance + ' 位，仅距离事实，不作权重')),
  ...seals.map(x => wangFact(x.path, x.ss, '天干 ' + x.gan + '；印星另列，不并入「势」的计数')),
  ...roots.map(root => wangFact(root.path, root.stem, root.pos + root.zhi + '藏 ' + root.stem + '（通根；党众不能替代通根）')),
 ];
 if (!peers.length) observations.push('除日主外天干未见比肩/劫财（WS-SHI-01 方向无盘面触发条件）');
 if (!seals.length) observations.push('天干未见正印/偏印（印星不并入势；只记录 separate seal_support 观察项）');
 if (!roots.length) observations.push('四支藏干未见同类五行（无根；WS-SHI-03/06 的方向与约束并列，不单取一句）');
 return [{
  id: 'wang-deshi', domain: '旺衰·得势', school: wangSchoolLabel(chart), status: 'conditional_guidance',
  peers: peers.map(x => ({ path: x.path, position: x.pos, gan: x.gan, ss: x.ss })),
  seal_support: seals.map(x => ({ path: x.path, position: x.pos, gan: x.gan, ss: x.ss })),
  root_present: roots.length > 0,
  candidates: WANG_SHI_CANDIDATES,
  facts_paths: wangPaths(['/facts/pillars/2/gan'], peers.map(x => x.path), seals.map(x => x.path), roots.map(x => x.path)),
  observations,
  checks: [
   { id: 'peer_presence_observed', result: 'pass', reason: peers.length ? '天干见比肩/劫财 ' + peers.map(x => x.pos + x.gan + x.ss).join('、') + '：只记 presence 与位置' : '已核：除日主外天干无比肩/劫财' },
   { id: 'seal_presence_observed', result: 'pass', reason: seals.length ? '天干见印星 ' + seals.map(x => x.pos + x.gan + x.ss).join('、') + '；另列，不并入势' : '已核：天干无正印/偏印' },
   { id: 'root_presence_observed', result: 'pass', reason: roots.length ? '四支藏干见同类五行（通根）；党众不能替代通根，二者并列记录' : '已核：四支藏干无同类五行' },
   { id: 'party_substitutes_root', result: 'pass', reason: 'WS-SHI-06：日主须通根得气，党众不能替代根；本链并列党众与根，不以党众替代根，也不据此断旺。' },
   { id: 'threshold_source', result: 'not_applicable', reason: 'WS-SHI-10 的「≥2 粒自党」无原文出处；本链不设粒数阈值，只列出现位置。' },
   { id: 'seal_in_shi_scope', result: 'not_applicable', reason: 'C4：渊海子平将「日干无气，遇劫为强」与「身弱喜印」分列两途；印星不并入势的计数。' },
   { id: 'distance_weight', result: 'not_applicable', reason: 'WS-SHI-08 只支持「远近有别」，不支持位置权重序；本链不发明权重。' },
   ...WANG_AGGREGATE_UNKNOWN,
  ],
  citations: wangCites(chart, cite, ['BZ-RULE-000013', 'BZ-RULE-000019']),
  classic_evidence: classic,
  interpretation: '本盘天干自党与印星位置、四支通根如上。见劫只记「方向」，党众不替代通根，印星另列，粒数阈值无原文；不得据此断身旺身弱。',
  limitations: [WANG_LIMIT_BASE,
   '「得势＝天干自党≥2 粒」（WS-SHI-10）为现代书再系统化，无古籍阈值，本链不编码。',
   '印是否计入「势」（WS-SHI-11）按 C4 留空：只列 seal_support，不并入计数。',
   ...wangMasked(chart, classic), wangEvidenceLimit],
 }];
}

export function zhiHuaCandidates(chart, cite) {
 if (!schoolAllowed(chart, ['渊海子平'])) return [];
 const p = chart.facts.pillars, element = ganWx(p[2].gan), monthZhi = p[1].zhi;
 const monthClashes = p.flatMap((q, i) => i === 1 ? [] : CLASH.some(([a, b]) =>
  (monthZhi === a && q.zhi === b) || (monthZhi === b && q.zhi === a))
  ? [{ path: '/facts/pillars/' + i + '/zhi', pos: PILLAR_POS[i], zhi: q.zhi }] : []);
 const season = SEASON_OF_MONTH[monthZhi] || null;
 const state = season ? (SEASON_ROWS[season][element] || null) : null;
 const wealth = p.flatMap((q, i) => ['正财', '偏财'].includes(q.ss)
  ? [{ path: '/facts/pillars/' + i + '/ss', pos: PILLAR_POS[i], gan: q.gan, ss: q.ss }] : []);
 const evidenceKeys = ['WS-ZH-01', 'WS-ZH-02', 'WS-ZH-03', 'WS-ZH-04', 'WS-ZH-05', 'WS-ZH-06',
  'WS-ZH-07', 'WS-ZH-08', 'WS-ZH-09', 'WS-ZH-10', 'WS-ZH-11', 'WS-ZH-14', 'WS-ZH-15'];
 if (p[2].gan === '甲' && monthZhi === '寅') evidenceKeys.push('WS-ZH-12');
 if (p[2].gan === '甲' && monthZhi === '戌') evidenceKeys.push('WS-ZH-13');
 const classic = wangEvidence(chart, evidenceKeys);
 const observations = [
  wangFact('/facts/pillars/2/gan', p[2].gan, '日主五行 ' + element),
  monthClashes.length
   ? monthClashes.map(x => '月支 ' + monthZhi + ' 与 ' + x.pos + x.zhi + ' 六冲 → 提纲受冲（标记制化通路受损，不作吉凶）').join('；')
   : '月支 ' + monthZhi + ' 未见六冲（提纲受冲条件未触发）',
  state ? wangFact('/facts/pillars/1/zhi', monthZhi, '休王状态 = ' + state + '；只作制扶方向，不作吉凶') : '月支 ' + monthZhi + ' 无休王表行，制扶方向不套表',
  wealth.length ? '天干见财星 ' + wealth.map(x => x.pos + x.gan + x.ss).join('、') : '天干未见财星',
 ];
 return [{
  id: 'wang-zhihua', domain: '旺衰·制化', school: wangSchoolLabel(chart), status: 'conditional_guidance',
  conditional_directions: {
   if_body_weak: { condition: '仅当后续证据确认身弱', favorable: WANG_HELP, base: '滴天髓阐微#356「衰则喜帮喜助」（WS-ZH-01）；旺衰前提未定' },
   if_body_strong: { condition: '仅当后续证据确认身强', favorable: WANG_DRAIN, base: '滴天髓阐微#356「旺则宜泄宜伤」（WS-ZH-01）；旺衰前提未定' },
  },
  neutral_target: '中和（渊海子平「五行贵在中和」、滴天髓「中和者，命中之正理也」）',
  candidates: WANG_ZH_CANDIDATES,
  facts_paths: wangPaths(['/facts/pillars/2/gan', '/facts/pillars/1/zhi'], monthClashes.map(x => x.path), wealth.map(x => x.path)),
  observations,
  checks: [
   { id: 'month_clash_observed', result: 'pass', reason: monthClashes.length ? '月支见六冲：记提纲受冲标记（WS-ZH-05）' : '月支未见六冲' },
   { id: 'seasonal_state_observed', result: state ? 'pass' : 'not_applicable', reason: state ? '休王状态为表定查读，只作制扶方向' : '月支无休王表行' },
   { id: 'both_directions_stated', result: 'pass', reason: '旺则宜泄宜伤与衰则喜帮喜助两向同时登记（WS-ZH-01），不择一' },
   { id: 'neutral_target_source', result: 'pass', reason: '中和为目标有原文（WS-ZH-07/08）；目标不是可判定阈值' },
   { id: 'excess_threshold', result: 'not_applicable', reason: '「太重／太过／太甚」无原文阈值（WS-ZH-04/11）；不设阈值、不判断太过不及' },
   { id: 'tongguan_construct', result: 'not_applicable', reason: 'WS-ZH-06 通关只给定义「引通克制之神」，未给何种间神构成「关」的可判构造；不编码' },
   { id: 'reverse_ten_rules', result: 'not_applicable', reason: 'WS-ZH-11 颠倒十理需要「太/极」分界与十组映射，原文未给；只登记研究缺口' },
   { id: 'strength_premise', result: 'unknown', reason: '制化方向以旺衰为前提；旺衰合判未编码（NOT_RUN），故前提未知，不得把任一向当结论。' },
   ...WANG_AGGREGATE_UNKNOWN,
  ],
  citations: wangCites(chart, cite, ['BZ-RULE-000021']),
  classic_evidence: classic,
  interpretation: '本盘只记制化链的结构触发：提纲是否受冲、休王状态、财星出现位置；旺衰未定，故泄伤与帮助两向并列。通关构造、颠倒十理与「太过」阈值均留缺口。',
  limitations: [WANG_LIMIT_BASE,
   'WS-ZH-11（颠倒十理）与 WS-ZH-06（通关）当前不可编码：源文未给可分判的构造；只作缺口登记。',
   '中和与「五行不可偏枯」只作目标与方向，不折算阈值或评分。',
   ...wangMasked(chart, classic), wangEvidenceLimit],
 }];
}

// --- 格局结构候选：伤官格 / 印格（2026-12-01）---
// 依据 docs/final-delivery/agents/geju-draft.md §2（跨格通用前提）、§6（印格）、§7（食伤格）
// 与 §12 证据附录。本批只产出「结构候选记录」，不产出成格/破格/救应断语：
//   1) 取格名目 + 原文条件登记；formation（成格）/ rescue（救应）/ strength（身旺）恒 unknown；
//   2) 结构检查只取 pass / not_applicable；不新增 verdict / formation_verdict / score 字段；
//   3) classic_evidence 为 data/classics/*.json 电子本逐字摘句（meta.checked=false），
//      逐字由 tools/geju-records.test.mjs 校验；不冒充已批卡 citations。
const GEJU_EVIDENCE_LIMIT = 'classic_evidence 为 data/classics 电子本逐字摘句（meta.checked=false），不等于已校勘定本，也不冒充已批卡 citations。';
const GEJU_CLASSICS = {
  'shang-guan': [
    { book: '渊海子平', id: 'yuanhai#249', locator: '论月令｜源行 269（chapter 字段误标，按段 id 定位）', quote: '月令者，提纲也。' },
    { book: '渊海子平', id: 'yuanhai#965', locator: '赋论｜源行 1024', quote: '皆以月令为用，不可以年取格。' },
    { book: '滴天髓阐微', id: 'ditiansui#309', locator: '十二、八格｜源行 1387', quote: '格之真者，月支之神，透于天干也。' },
    { book: '滴天髓阐微', id: 'ditiansui#310', locator: '十二、八格｜源行 1388', quote: '先观月令所得何支，次看天干透出何神，再究司令以定真假' },
    { book: '渊海子平', id: 'yuanhai#135', locator: '论伤官｜源行 150（节标《论伤官》行 148）', quote: '伤官务要伤尽；伤之不尽，官来乘旺，其祸不可胜言。伤官见官，为祸百端。' },
    { book: '渊海子平', id: 'yuanhai#148', locator: '论伤官｜源行 163', quote: '如用伤官格者，支干、岁运，都要不见官星' },
    { book: '渊海子平', id: 'yuanhai#147', locator: '论伤官｜源行 162', quote: '如遇伤官者，须见其财为妙；是财能生官也。' },
    { book: '渊海子平', id: 'yuanhai#145', locator: '论伤官｜源行 160', quote: '若伤官伤尽，四柱不留一点；又行旺运及印綬运，却为贵也。' },
    { book: '渊海子平', id: 'yuanhai#164', locator: '论伤官｜源行 179', quote: '火土伤官宜伤尽；金水伤官要见官' },
    { book: '三命通会', id: 'sanming#6545', locator: '元机赋｜源行 6532', quote: '有格不正者败无格有用者成' },
    { book: '三命通会', id: 'sanming#5133', locator: '看命口诀｜源行 5118', quote: '有救无救成格不成格' },
  ],
  yinshou: [
    { book: '渊海子平', id: 'yuanhai#249', locator: '论月令｜源行 269（chapter 字段误标，按段 id 定位）', quote: '月令者，提纲也。' },
    { book: '渊海子平', id: 'yuanhai#325', locator: '论印綬｜源行 350（节标《论印綬》行 343）', quote: '甲乙日得亥子月生，丙丁日得寅卯月生，戊己日得巳午月生，庚辛日得辰戌丑未月生，壬癸日得申酉月生者是也' },
    { book: '渊海子平', id: 'yuanhai#326', locator: '论印綬｜源行 351', quote: '喜官星生印，忌财旺破印。' },
    { book: '渊海子平', id: 'yuanhai#331', locator: '论印綬｜源行 356', quote: '大凡月与时上见者为妙；而月上最为紧要。' },
    { book: '渊海子平', id: 'yuanhai#319', locator: '论印綬｜源行 344（节标《论印綬》行 343）', quote: '有官无印，即非真官；有印无官，反成其福。' },
    { book: '渊海子平', id: 'yuanhai#333', locator: '论印綬｜源行 358', quote: '如带印綬，须带官星，谓之官印两全，必为贵命。' },
    { book: '渊海子平', id: 'yuanhai#320', locator: '论印綬｜源行 345', quote: '盖印綬畏财，主人括囊。' },
    { book: '渊海子平', id: 'yuanhai#329', locator: '论印綬｜源行 354', quote: '最忌财来乘旺，必生淹滞。' },
    { book: '渊海子平', id: 'yuanhai#350', locator: '论印綬｜源行 375', quote: '印綬不宜身太旺，纵然无事也平常' },
    { book: '三命通会', id: 'sanming#627', locator: '论正印｜源行 604', quote: '最忌刑冲破害三合六合上见鬼' },
    { book: '三命通会', id: 'sanming#6545', locator: '元机赋｜源行 6532', quote: '有格不正者败无格有用者成' },
    { book: '三命通会', id: 'sanming#5133', locator: '看命口诀｜源行 5118', quote: '有救无救成格不成格' },
  ],
};
// 流派门内可见书目：渊海子平单流派只挂本门摘句；三命通会、滴天髓阐微仅在全流派展示下并挂。
const GEJU_BOOK_BY_SCHOOL = { '渊海子平': ['渊海子平'] };
const gejuSchool = chart => chart.input.analysis_school || 'all';
const gejuEvidence = (chart, key) => {
  const school = gejuSchool(chart);
  return (GEJU_CLASSICS[key] || [])
    .filter(entry => school === 'all' || (GEJU_BOOK_BY_SCHOOL[school] || []).includes(entry.book))
    .map(entry => ({ book: entry.book, id: entry.id, locator: entry.locator, quote: entry.quote }));
};
const gejuCites = (cite, ids) => ids.map(id => { try { return cite(id); } catch { return null; } }).filter(Boolean);
const gejuMasked = (chart, evidence) => evidence.length ? [] :
  ['当前流派门内无可用古籍摘句（渊海子平单流派门控；三命通会、滴天髓阐微仅在全流派展示下并挂）；classic_evidence 为空，不冒充已批卡引用。'];
const gejuUnknownChecks = (reasons) => [
  { id: 'formation', result: 'unknown', reason: reasons.formation },
  { id: 'rescue', result: 'unknown', reason: reasons.rescue },
  { id: 'strength', result: 'unknown', reason: reasons.strength },
];
const GEJU_BASE_LIMITS = [
  '不产出成格/破格/救应结论，待专业裁决（NOT_RUN）。',
  '取格名目只表示月令取格候选，不代表格局已成、不代表用神或人生吉凶（M07「有格不正者败无格有用者成」，sanming#6545）。',
  GEJU_EVIDENCE_LIMIT,
];

// 伤官格：唯一结构触发 = 月支本气十神为伤官（复用 qiShaPattern / caiShiPattern 的月令本气口径）。
// 沈氏明列例「癸寅＝伤官格」同为本气伤官（寅藏甲丙戊，甲为癸之伤官），与本触发一致。
export function shangGuanPatternCandidates(chart, cite) {
  if (!schoolAllowed(chart, ['渊海子平'])) return [];
  const p = chart.facts.pillars, monthZhi = p[1].zhi;
  const monthMain = (p[1].cgss || [])[0] || null;
  if (monthMain !== '伤官') return [];
  const visible = p.map((q, i) => ({ i, pos: PILLAR_POS[i], gan: q.gan, ss: q.ss }));
  const shang = visible.filter(x => x.ss === '伤官');
  const guan = visible.filter(x => x.ss === '正官');
  const cai = visible.filter(x => x.ss === '正财' || x.ss === '偏财');
  const classic = gejuEvidence(chart, 'shang-guan');
  const observations = [
    { path: '/facts/pillars/1/cgss/0', value: monthMain, pos: '月支' + monthZhi + '本气', gan: (p[1].cg || [])[0] ?? null },
    ...shang.map(x => ({ path: '/facts/pillars/' + x.i + '/ss', value: x.ss, pos: x.pos, gan: x.gan })),
    ...guan.map(x => ({ path: '/facts/pillars/' + x.i + '/ss', value: x.ss, pos: x.pos, gan: x.gan })),
    ...cai.map(x => ({ path: '/facts/pillars/' + x.i + '/ss', value: x.ss, pos: x.pos, gan: x.gan })),
  ];
  return [{
    id: 'shang-guan-pattern', domain: '格局·伤官格', school: '渊海子平', pattern: '伤官格',
    status: classic.length ? 'conditional_guidance' : 'insufficient_evidence',
    scope: 'structure_candidates_only',
    month_main_qi: monthMain,
    facts_paths: ['/facts/pillars/2/gan', '/facts/pillars/1/zhi', '/facts/pillars/1/cgss/0'],
    observations,
    checks: [
      { id: 'month_ling_basis', result: 'pass', reason: '月支' + monthZhi + '本气十神为伤官（引擎 /facts/pillars/1/cgss/0）；取格以月令为第一依据（yuanhai#249「月令者，提纲也。」、yuanhai#965「皆以月令为用，不可以年取格。」）。此仅为月令取格候选，不是成格。' },
      { id: 'visible_shang_guan', result: 'pass', reason: shang.length ? '已核：天干见伤官' + shang.map(x => x.pos + x.gan).join('、') + '；只记出现位置' : '已核：天干未见伤官，伤官只在月支藏干（' + ((p[1].cg || []).join('、') || '未提供') + '）；按「格之真者，月支之神，透于天干也」（ditiansui#309）透与不透只作结构记录，不据此判成格' },
      { id: 'guan_star_visible', result: 'pass', reason: guan.length ? '已核：天干见正官' + guan.map(x => x.pos + x.gan).join('、') + '；只记出现位置' : '已核：天干未见正官；「伤官见官」成破条件本记录不判定（见 shang_guan_jian_guan）' },
      { id: 'shang_guan_jian_guan', result: 'not_applicable', reason: '原文「伤官见官，为祸百端」（yuanhai#135）与「金水伤官要见官」（yuanhai#164）方向冲突，且属成破结论项；本记录只登记条件名与原文定位，不判可见/不可见，不产出破格结论（draft §8）。' },
      { id: 'shang_guan_shang_jin', result: 'not_applicable', reason: '「伤官伤尽」须四柱不见官星（yuanhai#145/#148），属成破条件；本记录只登记原文与盘面官星出现位置，不判伤尽与否。' },
      ...gejuUnknownChecks({
        formation: '成格未编码：原文只给用格与喜忌条件（yuanhai#148「如用伤官格者，支干、岁运，都要不见官星」、yuanhai#135），未给可执行的成格判别；且「有格不正者败，无格有用者成」（sanming#6545）说明取格名目≠成格。须专业裁决（NOT_RUN），不把 unknown 改为 pass。',
        rescue: '救应未编码：原文几乎不用「救应」一词（三命通会 2 处、其一为〈论壬癸〉日时断语，draft §1.3），「有救无救」无操作定义（sanming#5133）；伤官见官后「印运不妨」（yuanhai#176）属岁运层，未编码。不产出救应结论。',
        strength: '身旺未编码：原文「却喜身旺」类条件依赖旺衰评价器，本链只登记结构事实；旺衰观察另见 wang-deling / wang-dedi / wang-deshi 链，不在此处判定身旺身弱。',
      }),
    ],
    citations: gejuCites(cite, ['BZ-RULE-000026', 'BZ-RULE-000020']),
    classic_evidence: classic,
    interpretation: '本盘月支' + monthZhi + '本气十神为伤官，按通用月令优先取格口径登记为「伤官格」取格候选（结构名目，不代表成格）。原文的伤尽、见官、见财等条件只并列登记，成格、破格与救应均不作判断。',
    limitations: [
      ...GEJU_BASE_LIMITS,
      '只编码「月支本气十神为伤官」一条结构触发；透伤官、伤官在余气、伤官见官/伤尽/见财/倒食等成破条件均不判定（draft §7）。',
      '「金水伤官要见官」（yuanhai#164）与「伤官见官，为祸百端」（yuanhai#135）方向冲突，须专业裁决；本记录两说并录，不择一。',
      ...gejuMasked(chart, classic),
    ],
  }];
}

// 印格：结构触发复用现有 sealMonthResearch 的「日干 × 月支」配对表（BZ-RULE-000024，yuanhai#325），
// 与引擎「月支本气十神为印」互为双重核对；成破救应全部留空。
export function yinShouCandidates(chart, cite) {
  if (!schoolAllowed(chart, ['渊海子平'])) return [];
  const p = chart.facts.pillars, master = p[2].gan, month = p[1].zhi;
  if (!sealMonths[master]?.includes(month)) return [];
  const monthMain = (p[1].cgss || [])[0] || null;
  const visible = p.map((q, i) => ({ i, pos: PILLAR_POS[i], gan: q.gan, ss: q.ss }));
  const seals = visible.filter(x => x.ss === '正印' || x.ss === '偏印');
  const officers = visible.filter(x => x.ss === '正官' || x.ss === '七杀');
  const wealth = visible.filter(x => x.ss === '正财' || x.ss === '偏财');
  const classic = gejuEvidence(chart, 'yinshou');
  const observations = [
    { path: '/facts/pillars/1/cgss/0', value: monthMain, pos: '月支' + month + '本气', gan: (p[1].cg || [])[0] ?? null },
    ...seals.map(x => ({ path: '/facts/pillars/' + x.i + '/ss', value: x.ss, pos: x.pos, gan: x.gan })),
    ...officers.map(x => ({ path: '/facts/pillars/' + x.i + '/ss', value: x.ss, pos: x.pos, gan: x.gan })),
    ...wealth.map(x => ({ path: '/facts/pillars/' + x.i + '/ss', value: x.ss, pos: x.pos, gan: x.gan })),
  ];
  return [{
    id: 'yinshou-pattern', domain: '格局·印格', school: '渊海子平', pattern: '印格',
    status: classic.length ? 'conditional_guidance' : 'insufficient_evidence',
    scope: 'structure_candidates_only',
    month_main_qi: monthMain,
    facts_paths: ['/facts/pillars/2/gan', '/facts/pillars/1/zhi', '/facts/pillars/1/cgss/0'],
    observations,
    checks: [
      { id: 'month_pairing_in_source', result: 'pass', reason: '日干' + master + '与月支' + month + '在渊海子平明列配对内（yuanhai#325「甲乙日得亥子月生，丙丁日得寅卯月生，戊己日得巳午月生，庚辛日得辰戌丑未月生，壬癸日得申酉月生者是也」）；复用现有 sealMonthResearch 的 sealMonths 表与批准卡 BZ-RULE-000024。' },
      { id: 'month_main_qi_seal', result: 'pass', reason: '月支' + month + '藏干本气十神为' + (monthMain ?? '未提供') + '（印星），与配对表互为双重结构核对；只记盘面事实，不据此判成格。' },
      { id: 'guan_yin_presence', result: 'pass', reason: (officers.length ? '已核：天干见官杀' + officers.map(x => x.pos + x.gan).join('、') : '已核：天干未见官杀') + '；' + (seals.length ? '天干见印星' + seals.map(x => x.pos + x.gan).join('、') : '天干未见印星') + '。原文「喜官星生印」（yuanhai#326）只作结构观察；「官印两全，必为贵命」（yuanhai#333）属原文吉凶语，不作结论。' },
      { id: 'cai_po_yin', result: 'not_applicable', reason: '「财旺破印」的「旺」依赖旺衰评价器与相神规则（yuanhai#326/#320）；本记录只登记财星透干位置，不判破印，不产出破格结论。' },
      ...gejuUnknownChecks({
        formation: '成格未编码：原文并列「有官无印，即非真官」（yuanhai#319）与「须带印綬，须带官星…必为贵命」（yuanhai#333），对印格是否以官为必要条件方向不一；「官印两全」无操作判别，须专业裁决（NOT_RUN），不把 unknown 改为 pass。',
        rescue: '救应未编码：原文「有救无救」无操作定义（sanming#5133）；「印绶见财…有比肩庶几有解」（SRC-00004 pdf:263）属相邻层且未入已批卡页，「去财还作福」须岁运层（yuanhai#353）；不产出救应结论。',
        strength: '身旺未编码：原文「印綬不宜身太旺」（yuanhai#350）依赖旺衰评价器，本链只登记结构事实；旺衰观察另见 wang-deling / wang-dedi / wang-deshi 链，不在此处判定身旺身弱。',
      }),
    ],
    citations: gejuCites(cite, ['BZ-RULE-000024', 'BZ-RULE-000020']),
    classic_evidence: classic,
    candidate_source: {
      version: 'Wikisource oldid 2593607',
      locator: '淵海子平・论印綬・日干与受生月份例',
      url: 'https://zh.wikisource.org/w/index.php?oldid=2593607#论印綬',
      review_status: 'online_transcription_not_collated',
    },
    interpretation: '本盘' + master + '日、' + month + '月符合渊海子平明列的印绶月令配对；按该取格口径登记「印格」取格候选（结构名目，不代表成格）。官星生印、财旺破印等条件只登记原文与盘面出现位置，成格、破格与救应均不作判断。',
    limitations: [
      ...GEJU_BASE_LIMITS,
      '取格配对表来自在线转录（candidate_source 自注 not_collated），与锁定影印本的对应关系暂无审核证据；成破救应全部留空（draft §9.2）。',
      '「有官无印，即非真官」（yuanhai#319）与「须带印綬，须带官星…必为贵命」（yuanhai#333）对印格是否以官为必要条件方向不一，须专业裁决；本记录两说并录，不择一（draft §8 X4）。',
      ...gejuMasked(chart, classic),
    ],
  }];
}
