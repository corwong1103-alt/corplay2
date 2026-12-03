import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { readingCall, readingDomainEvidence } from './reading.mjs';
import { domainComparisons, assertNoTermMixing, palaceForDomain } from './compare-domains.mjs';
import { matchReadingDomains } from './reading-retrieval.mjs';
import { oraclePlace } from '../systems/ziwei/oracle.mjs';
import { classicalLinks, ziweiPalaceText } from './classical-links.mjs';

const requireZiwei = createRequire(new URL('../systems/ziwei/ziwei.mjs', import.meta.url));
const enabled = process.env.CORPLAY_ENABLE_RESEARCH_ZIWEI !== '0';
const questionSchema = {type:'string',maxLength:500};
const validQuestion = question => question===undefined || (typeof question==='string' && question.length<=500);

function questionFocus(question, palaces) {
  if (!question?.trim()) return;
  const domains = matchReadingDomains(question).map(([,id])=>id);
  if (!domains.length && /家庭|家[人庭]/.test(question)) {
    return {status:'family_domains',domains:['parents','marriage','children']};
  }
  if (domains.length!==1) return {status:domains.length ? 'ambiguous' : 'no_matching_topic',domains};
  const [domain] = domains;
  const palace = palaces.find(({name})=>name===palaceForDomain(domain));
  return {status:palace ? 'palace_observed' : 'palace_missing',domain,palace_index:palace?.index ?? null};
}

const schemaUrl = new URL('../systems/ziwei/input.schema.json', import.meta.url);

export function ziweiResearchAvailable() {
  if (!enabled) return false;
  try {
    return requireZiwei('iztro/package.json').version === '2.6.5';
  } catch (error) {
    if (error.code === 'MODULE_NOT_FOUND') return false;
    throw error;
  }
}

export function ziweiResearchDefinition() {
  const schema = JSON.parse(readFileSync(schemaUrl, 'utf8'));
  schema.properties.question = questionSchema;
  schema.properties.palace_index = { type: 'integer', minimum: 0, maximum: 11 };
  return {
    name: 'corplay_ziwei',
    description: '研究排盘。默认返回命身宫及宫位索引。传入 palace_index 逐宫读取完整计算结果。',
    inputSchema: schema,
  };
}

export function ziweiResearchCall(args) {
  if (!args || typeof args !== 'object' || Array.isArray(args)) {
    throw Object.assign(new Error('Input object required.'), { code: 'E_ZIWEI_INPUT' });
  }
  const { palace_index: index, question, ...input } = args;
  if (!validQuestion(question)) {
    throw Object.assign(new Error('Invalid question.'), { code:'E_ZIWEI_INPUT' });
  }
  if (index !== undefined && (!Number.isInteger(index) || index < 0 || index > 11)) {
    throw Object.assign(new Error('Invalid palace_index.'), { code: 'E_ZIWEI_INPUT' });
  }
  const { castZiwei } = requireZiwei('./ziwei.mjs');
  const result = castZiwei(input);
  const focus = questionFocus(question,result.chart.palaces);
  const selected = index ?? focus?.palace_index ?? undefined;
  const response = presentZiwei(result,selected);
  const timingScope = timingScopeOf(result, input.reference_date);
  const withTiming = timingScope ? {...response,timing_scope:timingScope} : response;
  if (/四化|[祿禄][權权]科忌/.test(question ?? '')) {
    return {...withTiming,question_scope:transformationFocus(result, input.time_index, response.classical)};
  }
  if (!focus) return withTiming;
  const focusPalace = result.chart.palaces.find(({index})=>index===focus.palace_index);
  return {...withTiming,question_scope:{...focus,...(focusPalace ? {classical:ziweiPalaceText(focus.domain,focusPalace)} : {})}};
}

function transformationFocus(result, timeIndex, classical) {
  const domain = 'natal_transformations';
  const source = classical.quotes?.find(quote=>quote.quote_id==='ZW-SIHUA-01');
  if (classical.integrity !== 'verified' || !source) return {status:'source_unavailable',domain};
  const {lunarDate, chineseDate} = result.chart.rawDates;
  const [birthYearStem,yearBranch] = chineseDate.yearly;
  const {sihua:book} = oraclePlace({
    lunarMonth:lunarDate.lunarMonth, lunarDay:lunarDate.lunarDay,
    lunarYearStem:birthYearStem, yearBranch, isLeapMonth:lunarDate.isLeap, timeIndex,
  });
  const engine = Object.fromEntries(result.chart.palaces.flatMap(palace=>
    [...palace.majorStars, ...palace.minorStars].filter(star=>star.mutagen)
      .map(star=>[star.mutagen, star.name])));
  const differences = Object.entries(book).flatMap(([kind, star])=>
    engine[kind] === star ? [] : [{kind,book:star,engine:engine[kind] ?? null}]);
  return {status:'school_comparison',domain,comparison:{
    birth_year_stem:birthYearStem,book,engine,differences,source,
    limitation:'两种生年四化映射分别保留，安星差异不推导吉凶。',
  }};
}

function loadVerse(key) {
  try {
    const layer = JSON.parse(readFileSync(new URL('../data/quotes/ziwei-verses.json', import.meta.url), 'utf8'));
    const sec = layer.sections.find(s2 => s2.key === key);
    return sec ? { quote_id: sec.key, title: sec.title, paras: sec.paras, locator: sec.locator, license: layer.meta.license, document_url: layer.meta.document_url } : null;
  } catch { return null; }
}

function timingScopeOf(result, referenceDate) {
  const t = result.timing ?? {};
  const dec = t.decadal ?? {}, yr = t.yearly ?? {};
  if (dec.earthlyBranch === undefined && yr.earthlyBranch === undefined) return null;
  // 宫名一律从命盘按宫支取：限运对象自带的 palaceNames 以限运自身宫序索引，按支序混用会错名（Z05 留出集 2026-12-01）。
  const palaceNameOf = (branch) => result.chart.palaces.find(palace => palace.earthlyBranch === branch)?.name ?? null;
  const quotes = ['ZW-YS-01', 'ZW-YS-02', 'ZW-YS-03'].map(loadVerse).filter(Boolean);
  return {
    reference_date: referenceDate ?? null,
    decadal: { branch: dec.earthlyBranch ?? null, heavenly_stem: dec.heavenlyStem ?? null, index: dec.index ?? null },
    yearly: { branch: yr.earthlyBranch ?? null, heavenly_stem: yr.heavenlyStem ?? null, index: yr.index ?? null },
    decadal_palace_name: dec.earthlyBranch ? palaceNameOf(dec.earthlyBranch) : null,
    yearly_palace_name: yr.earthlyBranch ? palaceNameOf(yr.earthlyBranch) : null,
    classical: { status: 'quoted', source_id: 'ZW-QS-WIKISOURCE-2268626', quotes,
      note: '限运口诀逐字摘录；吉凶断语不进入输出' },
    brief: { allowed_claims: ['当前大限/流年所在宫支与宫名（结构事实）', '逐字摘引限运原文并带 locator'], forbidden_claims: ['限运吉凶、寿夭、破败断语', '把口诀示例当本盘结论'], status: 'ready_for_agent_interpretation' },
  };
}

function presentZiwei(result,index) {
  const {chart,...overview} = result;
  const {palaces,...facts} = chart;
  return {
    ...overview,
    facts,
    palaces: palaces.map(({ index, name, earthlyBranch, heavenlyStem }) => ({ index, name, earthlyBranch, heavenlyStem })),
    palace: index === undefined ? null : palaces.find(palace => palace.index === index),
    classical: classicalLinks({input:{system:'ziwei'},rule_checks:overview.rule_checks}),
  };
}

export function compareResearchDefinition(birthSchema) {
  return {
    name: 'corplay_compare',
    description: '对同一公历出生资料分别排八字与紫微；当前返回计算对照及解释缺口。',
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['birth', 'reference_date', 'leap_month_policy'],
      properties: {
        birth: birthSchema,
        question: questionSchema,
        reference_date: { type: 'string', pattern: '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' },
        leap_month_policy: { type: 'string', enum: ['split', 'same_month'] },
      },
    },
  };
}

export function compareResearchCall(args, castBazi) {
  const { birth, reference_date, leap_month_policy, question } = args ?? {};
  if (!birth || !validQuestion(question) || Object.keys(args).some(key => !['birth', 'reference_date', 'leap_month_policy', 'question'].includes(key)) ||
      birth.calendar !== 'solar' || birth.true_solar_time !== 'off' || birth.time_precision === 'unknown' ||
      !Number.isInteger(birth.ref_year) || Number(reference_date?.slice?.(0,4)) !== birth.ref_year) {
    throw Object.assign(new Error('Compare requires a solar civil birth time and a shared reference year.'), { code: 'E_ZIWEI_INPUT' });
  }

  const bazi = castBazi(birth);
  const hour = Number(birth.birth_datetime.slice(11, 13));
  const timeIndex = Math.floor((hour + 1) / 2);
  const { castZiwei } = requireZiwei('./ziwei.mjs');
  const ziwei = castZiwei({
    calendar: 'solar',
    date: birth.birth_datetime.slice(0,10),
    time_index: timeIndex,
    sex: birth.sex,
    reference_date,
    leap_month_policy,
  });
  const baziAnalysis = readingCall('analyze',question===undefined ? birth : {...birth,question});
  const focus = questionFocus(question,ziwei.chart.palaces);
  const retrieval = baziAnalysis.knowledge_retrieval.question_scope;
  const focusPalace = ziwei.chart.palaces.find(({index})=>index===focus?.palace_index);
  const ziweiEvidence = focusPalace ? ziweiPalaceText(focus.domain,focusPalace) : undefined;
  const domains = domainComparisons(bazi,ziwei,readingDomainEvidence(bazi));
  assertNoTermMixing(domains);
  return {
    api_version: 'corplay.compare.research.v1',
    bazi: {
      year_boundary: '立春',
      analysis_identity:baziAnalysis.identity,
      engine: bazi.engine,
      pillars: bazi.facts.pillars.map(({ gz, ss, cg }) => ({ gz, ss, cg })),
      late_zi: birth.late_zi,
    },
    ziwei: { ...presentZiwei(ziwei), year_boundary: '农历年界' },
    comparison: {
      status: 'insufficient_evidence',
      domains,
      ...(focus ? {question_scope:{...focus,bazi_retrieval:retrieval ?? null,ziwei_evidence:ziweiEvidence}} : {}),
      scientific_prediction: false,
      note: '两体系分别计算；领域参考可核条件和独立证据。领域结论不足时如实登记。',
    },
  };
}
