// 双体系领域对照（J 合参第一批，2026-11-30 ZCode）。
// 主任务 §13：两体系分别检索知识、分别执行规则，按分析领域建立对照，输出传统观点
// 相同、观点不同、依据不足三种情况；禁止术语互换、禁止投票或平均吉凶分。
// 两侧按各自证据核对适用条件。证据不足时保持旧结果字段的兼容语义，
// 并为 Agent 提供能比较到哪一步及为何不能合成领域结论的事实。
import { ziweiPalaceText } from './classical-links.mjs';

const POS = ['年干', '月干', '日干', '时干'];
const BRANCH_POS = ['年支', '月支', '日支', '时支'];
const DOMAINS = [
  ['personality', '性格', ['比肩', '劫财', '食神', '伤官'], '命宫'],
  ['parents', '父母', ['正印', '偏印', '正财', '偏财'], '父母'],
  ['career', '事业', ['正官', '七杀', '正印', '偏印', '食神', '伤官'], '官禄'],
  ['wealth', '财运', ['正财', '偏财', '比肩', '劫财'], '财帛'],
  ['marriage', '婚恋', ['正官', '七杀', '正财', '偏财'], '夫妻'],
  ['children', '子女', ['食神', '伤官'], '子女'],
];
export function palaceForDomain(id) {
  return DOMAINS.find(([domain])=>domain===id)?.[3];
}

const SHEN_NAMES = new Set(['紫微', '天机', '太阳', '武曲', '天同', '廉贞', '天府', '太阴', '贪狼', '巨门', '天相', '天梁', '七杀', '破军']);

export function domainComparisons(baziChart, ziweiResult, baziEvidence = []) {
  const p = baziChart.facts.pillars;
  const palaces = ziweiResult.chart?.palaces ?? [];
  return DOMAINS.map(([id, name, gods, palaceName]) => {
    const baziHits = p.flatMap((q, i) => [
      ...(gods.includes(q.ss) ? [{ pos: POS[i], stem: q.gan, ss: q.ss, visible: true }] : []),
      ...(q.cgss || []).flatMap((ss, j) => gods.includes(ss) ? [{ pos: BRANCH_POS[i], stem: q.cg[j], ss, visible: false }] : []),
    ]);
    const palace = palaces.find(x => x.name === palaceName);
    const ziweiStars = palace ? (palace.majorStars ?? []).map(s => s.name + (s.brightness ? '(' + s.brightness + ')' : '')) : [];
    const palacePassages = ziweiPalaceText(id, palace);
    const domainEvidence = baziEvidence.filter(rule=>rule.domain===id);
    const observedBazi = domainEvidence.filter(rule=>rule.checks.some(check=>
      check.id==='month_or_visible_presence' && check.result==='pass'));
    const observedZiwei = palacePassages.source_conditions.filter(check=>check.result==='pass');
    const hasTwoSidedChecks = observedBazi.length > 0 && observedZiwei.length > 0;

    const baziPremises = domainEvidence.map(rule=>({
      rule_id:rule.rule_id,
      result:rule.checks.find(check=>check.id==='month_or_visible_presence')?.result ?? 'unknown',
    })).filter(x=>x.result==='pass'||x.result==='fail');
    const ziweiPremises = palacePassages.source_conditions
      .filter(({result})=>result==='pass'||result==='fail')
      .map(({id,result,quote_id,quote_phrase,required_stars,observed_stars})=>({id,result,quote_id,quote_phrase,required_stars,observed_stars}));
    const baziHolds = baziPremises.some(x=>x.result==='pass');
    const ziweiHolds = ziweiPremises.some(x=>x.result==='pass');
    const bazi = { premises: baziPremises, note: '渊海子平领域十神前提' };
    const ziwei = { premises: ziweiPremises, note: '《全书》卷二主星同宫前提' };
    const premise_comparison = { bazi, ziwei };
    if (!baziPremises.length || !ziweiPremises.length) {
      premise_comparison.missing = {
        ...(!baziPremises.length ? { bazi: '八字侧该域缺少可判定的月令或天干十神条件。' } : {}),
        ...(!ziweiPremises.length ? { ziwei: palace
          ? '紫微侧' + palaceName + '宫缺少可判定的同宫原文条件。'
          : '紫微侧缺少该领域对应的宫位。' } : {}),
      };
    } else if (baziHolds === ziweiHolds) {
      premise_comparison.kind = baziHolds ? 'both_premises_hold' : 'both_premises_absent';
    } else {
      premise_comparison.kind = 'premise_applicability_differs';
      premise_comparison.holds_side = baziHolds ? 'bazi' : 'ziwei';
      premise_comparison.absent_side = baziHolds ? 'ziwei' : 'bazi';
    }

    return {
      id: 'domain-' + id,
      domain: id,
      domain_label: name,
      status: 'insufficient_evidence',
      agreement: null,
      agreement_basis: { reason: '当前缺少两侧各自有来源、适用条件已核且可直接对照的同一领域命题。' },
      premise_comparison,
      synthesis: {
        status:hasTwoSidedChecks ? 'different_conditions' : 'insufficient_evidence',
        shared_conclusion:'insufficient_evidence',
        bazi_observed_rules:observedBazi.map(rule=>rule.rule_id),
        ziwei_observed_conditions:observedZiwei.map(({id})=>id),
        reason:hasTwoSidedChecks
          ? '本盘两侧分别满足月令或天干十神前提、卷二主星同宫前提。领域观点仍缺同一可比较命题。'
          : '当前未在两侧同时核到可对照的来源条件，不能判断观点相同或相异。',
      },
      bazi: {
        school: '渊海子平',
        conditions:domainEvidence.map(({rule_id,checks,facts,citations,status})=>
          ({rule_id,status,checks:checks.map(({id,result})=>({id,result})),
            facts_paths:facts.map(({path})=>path),citations:citations.map(({source_id,pages})=>({source_id,pages}))})),
        observations: baziHits.map(x => x.pos + x.stem + '为' + x.ss + (x.visible ? '' : '(藏)')),
      },
      ziwei: {
        structure_only: true,
        palace: palaceName,
        palace_branch: palace?.earthlyBranch ?? null,
        major_stars: ziweiStars,
        palace_passages: palace ? palacePassages : { status: 'no_matching_passage', quotes: [] },
        source_conditions:palacePassages.source_conditions,
        candidate_rules:(ziweiResult.rule_checks ?? [])
          .filter(rule=>palace && rule.matches?.some(match=>match.palace===palaceName && match.branch===palace.earthlyBranch))
          .map(({rule_id,pattern,review_status,source})=>({rule_id,pattern,review_status,source})),
      },
      checks: [
        { id: 'bazi_domain_rules', result: 'unknown', reason: '八字侧领域条件链尚无完整已批规则（见 reasoning 视图逐链状态）' },
        { id: 'ziwei_domain_rules', result: 'unknown', reason: '已核的同宫前提见 source_conditions；其他条件和全句结论仍待验证' },
      ],
      limitations: [
        '两体系沿用各自术语，不投票或平均分数。agreement 表示传统观点对照，premise_comparison 记录各自的结构前提。',
        '领域观点依据见 agreement_basis，缺少的结构依据见 premise_comparison.missing。',
        '只说明《全书》可核前提，不把古代职类投射为现实岗位。',
        '同名异义：紫微星曜「七杀」与八字十神「七杀」是不同概念，两侧各自口径使用。',
      ],
    };
  });
}

// 自检：两体系观察串不互混术语。同名异义「七杀」（紫微星曜 vs 八字十神）两侧
// 均放行并在 limitations 声明；其余星名不得入八字侧，其余十神名不得入紫微侧。
export function assertNoTermMixing(domains) {
  const godNames = new Set(DOMAINS.flatMap(d => d[2]));
  const starOnly = [...SHEN_NAMES].filter(name => !godNames.has(name));
  const godOnly = [...godNames].filter(name => !SHEN_NAMES.has(name));
  for (const d of domains) {
    for (const text of d.bazi.observations) {
      for (const star of starOnly) if (text.includes(star)) throw new Error('term mixing in bazi observation: ' + text);
    }
    for (const star of d.ziwei.major_stars) {
      for (const god of godOnly) if (star.includes(god)) throw new Error('term mixing in ziwei stars: ' + star);
    }
  }
  return true;
}
