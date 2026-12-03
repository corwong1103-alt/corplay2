import { readFileSync } from 'node:fs';
import { volumeOneChecks } from './volume-one.mjs';
import { evaluateRule } from '../../knowledge/rules.mjs';

const rule = JSON.parse(readFileSync(new URL('./rules.json', import.meta.url), 'utf8'));
const source = Object.freeze({
  source_id: rule.source_id,
  version: rule.source_version,
  title: '紫微斗數全書',
  locator: rule.source_locator,
  url: rule.source_url,
  license_status: rule.license,
});

// 石中隐玉格（卷二巨门章：「身命居子午宫为石中隐玉格，更会科权禄，终身福厚，
// 会羊陀火铃化忌，若不夭折，男盗女娼。」oldid 1963110）。candidate：未逐字对摄影本。
// 仅记录格名与成立/破格条件事实；「终身福厚」「男盗女娼」等断语不进入输出。
const shizhongRule = Object.freeze({
  rule_id: 'ZW-QS-P0002',
  system: 'ziwei',
  school: '紫微斗數全書所载格例',
  category: '格局',
  source_id: 'ZW-QS-WIKISOURCE-1963110',
  source_version: 'Wikisource oldid 1963110',
  source_locator: '卷二・巨门章（石中隐玉格）',
  source_url: 'https://zh.wikisource.org/w/index.php?oldid=1963110',
  required_conditions: [
    { id: 'jumen_in_soul', fact: 'jumen_in_soul', operator: 'equals', expected: true },
    { id: 'soul_in_zi_or_wu', fact: 'soul_branch', operator: 'one_of', expected: ['子', '午'] },
  ],
  supporting_conditions: [
    { id: 'ke_quan_lu_meet', fact: 'ke_quan_lu_meet', operator: 'equals', expected: true },
  ],
  breaking_conditions: [
    { id: 'affliction_meet', fact: 'affliction_meet', operator: 'equals', expected: true },
  ],
  exceptions: [],
  rescue_conditions: [],
  dependencies: [],
  priority: 5,
  applicable_domains: ['personality'],
  interpretation: '命宫巨门居子午，会科权禄为石中隐玉格名目；会羊陀火铃或化忌为破格要素。仅记录结构名目与条件事实。',
  limitations: ['电子版未经影印本逐字核验，状态保持 candidate。', '「终身福厚」等断语不进入输出，不推吉凶与现实事件。', '「科权禄」以命宫三方四正内的化禄/化权/化科及禄存计；火铃递进口径未编码，羊陀按起宫记录。'],
  review_status: 'candidate',
  license: '电子版见维基文库授权口径；原书公版待影印本核实',
  test_cases: ['jumen-zi-with-huoxing', 'jumen-wu-clean'],
});

const BRANCHES = [...'子丑寅卯辰巳午未申酉戌亥'];
const TRIAD_OFFSETS = [0, 4, 6, 8]; // 三方四正：本宫、三合、对宫

function palacesAtOffsets(chart, offsets) {
  const soulBranch = BRANCHES.indexOf(chart.earthlyBranchOfSoulPalace);
  return offsets.map(offset => {
    const branch = BRANCHES[(soulBranch + offset) % BRANCHES.length];
    return chart.palaces.find(palace => palace.earthlyBranch === branch);
  });
}

// 卷三格例（oldid 2268626，与 ZW-QS-P0001 同节「论诸星同垣各司所宜」及「羊陀夹忌」）。
// 仅提取成立/破格的结构条件；「终身富贵」「孤贫刑克」等断语不进入输出。
const EXTRA_RULES = [
  {
    rule_id: 'ZW-QS-P0003',
    pattern: '紫府得辅弼',
    citation: '紫微天府全依辅弼之功——紫府得辅弼同垣，及三方拱照嘉会（卷三）',
    required: chart => {
      const soul = chart.palaces.find(p => p.earthlyBranch === chart.earthlyBranchOfSoulPalace);
      const names = soul?.majorStars?.map(s => s.name) ?? [];
      return { soul_names: names, two_stars: names.includes('紫微') && names.includes('天府') };
    },
    supporting: chart => {
      const triad = palacesAtOffsets(chart, TRIAD_OFFSETS);
      const fuBi = triad.flatMap(p => [...(p?.majorStars ?? []), ...(p?.minorStars ?? [])]).filter(s => ['左辅', '右弼'].includes(s.name)).map(s => s.name);
      return { fu_bi: fuBi, met: fuBi.includes('左辅') && fuBi.includes('右弼') };
    },
    breaking: () => ({ met: false, list: [] }),
  },
  {
    rule_id: 'ZW-QS-P0004',
    pattern: '羊陀夹忌',
    citation: '羊陀夹忌为败局——假如安命在申宫，又逢忌星，羊在酉陀在未夹之，余皆仿此（卷三）',
    required: chart => {
      const soul = chart.palaces.find(p => p.earthlyBranch === chart.earthlyBranchOfSoulPalace);
      const ji = (soul?.majorStars ?? []).filter(s => s.mutagen === '忌').map(s => s.name);
      const [previous, next] = palacesAtOffsets(chart, [11, 1]);
      const has = (palace, name) => (palace?.minorStars ?? []).some(star => star.name === name);
      const forward = has(previous, '擎羊') && has(next, '陀罗');
      const reverse = has(previous, '陀罗') && has(next, '擎羊');
      return {
        ji_stars: ji,
        qing_yang_neighbor: has(previous, '擎羊') || has(next, '擎羊'),
        tuo_luo_neighbor: has(previous, '陀罗') || has(next, '陀罗'),
        two_neighbors: forward || reverse,
      };
    },
    supporting: () => ({ met: false, list: [] }),
    breaking: () => ({ met: false, list: [] }),
  },
];

export function ziweiPatternCatalog() {
  return [
    { ...rule, title: '紫微天府同守命宫' },
    { ...shizhongRule, title: '石中隐玉格' },
    ...EXTRA_RULES.map(({rule_id, pattern}) => ({
      ...rule,
      rule_id,
      title: pattern,
      source_locator: '卷三・' + pattern,
      interpretation: '',
    })),
  ].map(({rule_id, title, school, source_id, source_version, source_locator,
          source_url, interpretation, review_status, license}) => ({
    rule_id, title, school, source_id, source_version, source_locator,
    source_url, interpretation, review_status, license,
  }));
}

export function ziweiPatternChecks(chart) {
  const index = chart.palaces.findIndex(palace => palace.earthlyBranch === chart.earthlyBranchOfSoulPalace);
  const palace = chart.palaces[index];
  const names = new Set(palace?.majorStars.map(star => star.name));
  const facts = {
    two_stars_in_soul: palace ? names.has('紫微') && names.has('天府') : undefined,
    soul_branch: palace?.earthlyBranch,
    year_stem: chart.rawDates?.chineseDate?.yearly?.[0],
  };
  const paths = {
    two_stars_in_soul: palace ? ['/chart/palaces/' + index + '/majorStars'] : [],
    soul_branch: ['/chart/earthlyBranchOfSoulPalace'],
    year_stem: ['/chart/rawDates/chineseDate/yearly/0'],
    affliction_excluded: [],
  };
  const decision = evaluateRule(rule, facts, { system: 'ziwei', school: rule.school });
  const first = {
    rule_id: rule.rule_id,
    system: rule.system,
    school: rule.school,
    review_status: rule.review_status,
    applicability: decision.result,
    checks: decision.checks.map(check => ({ ...check, paths: paths[check.fact] })),
    source,
    limitations: rule.limitations,
  };
  const second = shizhongChecks(chart, index);
  const extras = EXTRA_RULES.flatMap(ruleDef => extraChecks(ruleDef, chart, index));
  return [first, ...(second ? [second] : []), ...extras, ...volumeOneChecks(chart)];
}

function supportingGate(ruleDef, chart, soulIndex) {
  return ruleDef.supporting(chart, soulIndex).met;
}

function extraChecks(ruleDef, chart, soulIndex) {
  if (soulIndex < 0) return [];
  const required = ruleDef.required(chart);
  // 取格前提不满足时不出链：P0003 需紫府同垣且辅弼到位；P0004 需化忌坐命且羊陀夹。
  const gate = ruleDef.rule_id === 'ZW-QS-P0003'
    ? required.two_stars && supportingGate(ruleDef, chart, soulIndex)
    : ruleDef.rule_id === 'ZW-QS-P0004'
      ? required.two_neighbors && required.ji_stars.length > 0
      : false;
  if (!gate) return [];
  const supporting = ruleDef.supporting(chart, soulIndex);
  const breaking = ruleDef.breaking(chart, soulIndex);
  const observations = [];
  if (required.soul_names) observations.push({ kind: 'soul_major_stars', stars: required.soul_names, branch: chart.palaces[soulIndex].earthlyBranch });
  if (required.ji_stars) observations.push({ kind: 'jihua_in_soul', stars: required.ji_stars });
  if (supporting.fu_bi) observations.push({ kind: 'fu_bi_in_triad', stars: supporting.fu_bi });
  if (required.qing_yang_neighbor !== undefined) observations.push({ kind: 'yang_tuo_neighbors', qing_yang: required.qing_yang_neighbor, tuo_luo: required.tuo_luo_neighbor });
  const status = 'conditional_guidance';
  return [{
    rule_id: ruleDef.rule_id,
    system: 'ziwei',
    school: '紫微斗數全書所载格例',
    review_status: 'candidate',
    applicability: 'pass',
    status,
    pattern: ruleDef.pattern,
    observations,
    checks: [
      { id: 'source_example', result: 'pass', reason: ruleDef.citation + '（wikisource oldid 2268626）' },
      { id: 'structural_conditions', result: 'pass', reason: '本盘结构命中该格例的成立/破格条件（观察见 observations）' },
      { id: 'outcome', result: 'unknown', reason: '「终身富贵」「孤贫刑克」等断语不进入输出，不推吉凶与现实事件' },
    ],
    source: {
      source_id: 'ZW-QS-WIKISOURCE-2268626',
      version: 'Wikisource oldid 2268626',
      title: '紫微斗數全書',
      locator: '卷三（同垣格例/羊陀夹忌）',
      url: 'https://zh.wikisource.org/w/index.php?oldid=2268626',
      license_status: '电子版见维基文库授权口径；原书公版待影印本核实',
    },
    limitations: ['电子版未经影印本逐字核验，状态保持 candidate。', '断语不进入输出；本链只记录结构名目与条件事实。'],
  }];
}

function shizhongChecks(chart, soulIndex) {
  if (soulIndex < 0) return null;
  const triad = palacesAtOffsets(chart, TRIAD_OFFSETS);
  const soul = chart.palaces[soulIndex];
  const allStars = triad.flatMap(p => [...(p?.majorStars ?? []), ...(p?.minorStars ?? [])]);
  const jumenInSoul = (soul.majorStars ?? []).some(star => star.name === '巨门');
  const auspicious = allStars.filter(star => star.mutagen && ['禄', '权', '科'].includes(star.mutagen) || star.name === '禄存');
  const afflictions = allStars.filter(star => ['擎羊', '陀罗', '火星', '铃星'].includes(star.name) || star.mutagen === '忌');
  const facts = {
    jumen_in_soul: jumenInSoul,
    soul_branch: soul.earthlyBranch,
    ke_quan_lu_meet: auspicious.length > 0,
    affliction_meet: afflictions.length > 0,
  };
  // 取格前提不满足（非巨门坐命或命宫不在子午）时不出链，不冒认格名。
  if (!jumenInSoul || !['子', '午'].includes(soul.earthlyBranch)) return null;
  const decision = evaluateRule(shizhongRule, facts, { system: 'ziwei', school: shizhongRule.school });
  const status = decision.result === 'pass' ? 'conditional_guidance' : decision.result === 'fail' ? 'pattern_broken_observation' : 'insufficient_evidence';
  const pathOf = fact => ({
    jumen_in_soul: ['/chart/palaces/' + soulIndex + '/majorStars'],
    soul_branch: ['/chart/earthlyBranchOfSoulPalace'],
    ke_quan_lu_meet: ['/chart/palaces'],
    affliction_meet: ['/chart/palaces'],
  }[fact] ?? []);
  return {
    rule_id: shizhongRule.rule_id,
    system: shizhongRule.system,
    school: shizhongRule.school,
    review_status: shizhongRule.review_status,
    applicability: decision.result,
    status,
    pattern: '石中隐玉格',
    observations: [
      ...auspicious.map(star => ({ star: star.name, mutagen: star.mutagen ?? null, kind: 'auspicious' })),
      ...afflictions.map(star => ({ star: star.name, mutagen: star.mutagen ?? null, kind: 'affliction' })),
    ],
    checks: decision.checks.map(check => ({ ...check, paths: pathOf(check.fact) })),
    source: {
      source_id: shizhongRule.source_id,
      version: shizhongRule.source_version,
      title: '紫微斗數全書',
      locator: shizhongRule.source_locator,
      url: shizhongRule.source_url,
      license_status: shizhongRule.license,
    },
    limitations: shizhongRule.limitations,
  };
}
