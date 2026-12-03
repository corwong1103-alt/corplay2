// decision-brief.mjs —— 综合决策证据单（不给结论，只把「能核 / 不能核」摆清楚）
//
// 背景：项目宪法 D6 明确不做无出处的力量评分。旺衰综合裁决、格局成破救应、
// 用神最终取用需要专业规则与权重，当前未获专业审核（NOT_RUN）。因此本模块
// 不产出「身强/身弱」「用神=X」的断语，而是把已有证据按决策域聚合成一张单子：
//   · 每个决策域现在有哪些证据（id/status/关键字段）
//   · 哪些检查已经 pass、哪些还是 unknown
//   · 还缺什么才能下结论
// Agent 必须据此逐条引用，缺证据处如实说明，不得自行补断语。
import { readFileSync } from 'node:fs';
import { judgeStrength } from '../src/read/strength.js';

const GEJU_CONDITIONS = (() => {
  try {
    const d = JSON.parse(readFileSync(new URL('../data/quotes/geju-conditions.json', import.meta.url), 'utf8'));
    return d.conditions || [];
  } catch { return []; }
})();
function gejuPrefix(name) {
  const n = String(name || '');
  if (/正官/.test(n)) return 'ZG';
  if (/七杀|偏官/.test(n)) return 'QS';
  if (/财/.test(n)) return 'CX';
  if (/印/.test(n)) return 'YX';
  if (/食神|伤官/.test(n)) return 'SC';
  return null;
}

const QIONGTONG = (() => {
  try {
    const d = JSON.parse(readFileSync(new URL('../data/classics/qiongtong.json', import.meta.url), 'utf8'));
    return { sections: new Map((d.sections || []).map((s) => [s.key, s])), meta: d.meta || {} };
  } catch { return { sections: new Map(), meta: {} }; }
})();

const DOMAINS = [
  { domain: '旺衰', ids: ['wang-seasonal', 'changsheng-month', 'roots-peers', 'shen-support', 'wang-deling', 'wang-dedi', 'wang-deshi', 'wang-zhihua'], needs: ['日主得令/得地/得势的权重口径（须专业规则）', '全局生克制化的量化依据'] },
  { domain: '格局', ids: ['zhenguan-pattern', 'qisha', 'caige', 'shishen', 'shang-guan', 'yinshou'], needs: ['格局成破救应的完整条件表', '相神/忌神冲突时的取舍规则'] },
  { domain: '调候', ids: ['tiaohou-lookup'], needs: ['用神是否成立须结合透藏、通根与旺衰'] },
  { domain: '喜忌', ids: ['xiji-conditional'], needs: ['旺衰未定时扶抑方向只能两向并列'] },
  { domain: '岁运', ids: ['yuanhai-timing', 'bazi-integrated', 'zhuqiao-timeline', 'qiyun-caliber', 'suiyun-binglin'], needs: ['大运/流年与原局的制化关系规则'] },
];

// 精确前缀匹配：id 完全相同或以「id-」开头，避免 caige 吞并未来同前缀记录
const pick = (records, ids) => records.filter((r) => ids.some((id) => r.id === id || r.id.startsWith(id + '-')));

export function decisionBrief(chart, reasoning = [], { timeline = [], gejuName = null } = {}) {
  // 朱鹊桥口径的旺弱是引擎里已实现、带出处的判定（ZQ-STRENGTH-01..04）；
  // 这里只按流派披露，不冒充其他流派或综合裁决。
  const school = chart?.input?.analysis_school || 'all';
  const zqAllowed = school === 'all' || school === '朱鹊桥';
  let zqStrength = null;
  try {
    if (!zqAllowed) throw new Error('school');
    const r = judgeStrength({ pillars: chart?.facts?.pillars || [] });
    if (r && r.ok) {
      zqStrength = { school: '朱鹊桥', scope: 'school_scoped', verdict: r.verdict, detail: r.detail, evidence: r.evidence || [] };
      // 同一流派内的扶抑方向（ZQ-CJ-YONG-01：身旺用剋洩，身弱用生扶），不跨流派
      const weak = /身弱/.test(r.verdict || '');
      const strong = /身旺|身强/.test(r.verdict || '');
      if (weak || strong) {
        zqStrength.direction = weak ? '生扶' : '剋洩';
        zqStrength.favorable = weak ? ['正印', '偏印', '比肩', '劫财'] : ['正官', '七杀', '食神', '伤官', '正财', '偏财'];
        zqStrength.direction_rule = { rule: 'ZQ-CJ-YONG-01', source: '朱鹊桥·子平命理初阶', basis: '身旺用剋洩，身弱用生扶 — pdf:21' };
      }
    }
  } catch { zqStrength = null; }
  const p = chart?.facts?.pillars || [];
  const key = p.length === 4 ? p[2].gan + p[1].zhi : null;
  const domains = DOMAINS.map(({ domain, ids, needs }) => {
    const items = pick(reasoning, ids).map((r) => ({ id: r.id, status: r.status, school: r.school || null }));
    const unknowns = pick(reasoning, ids).flatMap((r) => (r.checks || []).filter((c) => c.result === 'unknown').map((c) => ({ record: r.id, check: c.id, reason: c.reason })));
    if (domain === '旺衰' && zqStrength) items.push({ id: 'zhuqiao-strength', status: 'school_scoped_verdict', school: '朱鹊桥' });
    let conditionCandidates;
    if (domain === '格局' && (school === 'all' || school === '渊海子平')) {
      const gj = reasoning.find((r) => r && r.id === 'geju-conditions');
      const name = (gj && gj.pattern) || gejuName || chart?.reading?.geju?.name || null;
      const formed = !!(gj && gj.formation_status === 'confirmed');
      const prefix = gejuPrefix(name);
      const general = GEJU_CONDITIONS.filter((c) => c.no.startsWith('M')).slice(0, 4);
      const specific = prefix ? GEJU_CONDITIONS.filter((c) => c.no.startsWith(prefix)).slice(0, 8) : [];
      conditionCandidates = [...general, ...specific]
        .map((c) => ({ no: c.no, book: c.book, id: c.id, locator: c.locator, quote: c.quote, status: 'source_supported' }));
      if (conditionCandidates.length) items.push({ id: 'geju-conditions', status: 'source_supported', school: null });
    }
    if (domain === '喜忌' && zqStrength?.direction) items.push({ id: 'zhuqiao-fuyi', status: 'school_scoped_direction', school: '朱鹊桥' });
    const baseStatus = items.length === 0 ? 'not_covered' : items.every((x) => x.status === 'insufficient_evidence') ? 'insufficient_evidence' : 'partial';
    return {
      domain,
      evidence: items,
      status: domain === '旺衰' && zqStrength ? 'school_scoped_verdict'
        : domain === '喜忌' && zqStrength?.direction ? 'school_scoped_direction' : baseStatus,
      ...(domain === '格局' ? { condition_candidates: conditionCandidates } : {}),
      unknown_checks: unknowns,
      needed_to_conclude: needs,
    };
  });
  const covered = domains.filter((d) => d.evidence.length > 0).map((d) => d.domain);
  const classicKey = key ? `论${key[0]}生${key[1]}月` : null;
  const classicSection = classicKey ? QIONGTONG.sections.get(classicKey) || null : null;
  const hasClassic = !!classicSection;
  return {
    id: 'decision-brief',
    kind: 'decision_support',
    verdict: 'NOT_RUN',
    note: '本单只汇总证据与缺口，不产出综合裁决；唯一例外是引擎已实现且带出处的朱鹊桥口径旺弱（school_scoped_verdict，仅代表该流派），最终裁决仍须专业规则与人工审核（NOT_RUN）。',
    school_scoped_verdicts: zqStrength ? [zqStrength] : [],
    lookup_key: key,
    classic_source_available: hasClassic,
    classic_edition: hasClassic ? (QIONGTONG.meta.edition ?? null) : null,
    classic_section: classicSection ? { key: classicSection.key, chapter: classicSection.chapter, locator: classicSection.locator, granularity: classicSection.granularity } : null,
    timeline_records: Array.isArray(timeline) ? timeline.length : 0,
    domains,
    covered_domains: covered,
    missing_domains: domains.filter((d) => d.evidence.length === 0).map((d) => d.domain),
    instruction: 'Agent 必须按 domain 引用已有证据；unknown_checks 与 needed_to_conclude 必须如实向用户说明，不得补写断语，并按 claim_checklist 逐条对照。',
    claim_checklist: (() => {
      const allowed = [];
      const forbidden = [];
      const required = [];
      if (zqStrength) {
        allowed.push('可引用朱鹊桥口径旺弱「' + zqStrength.verdict + '」，须标明 scope=school_scoped 并附 ZQ-STRENGTH 规则');
        if (zqStrength.direction) allowed.push('可引用朱鹊桥扶抑方向「' + zqStrength.direction + '」与喜用十神 ' + zqStrength.favorable.join('、') + '（ZQ-CJ-YONG-01）');
      }
      const tl = reasoning.find((r) => r && r.id === 'zhuqiao-timeline');
      if (tl) allowed.push('可引用大运 ' + (tl.steps || []).length + ' 步、流年 ' + (tl.years || []).length + ' 年的结构信号（喜忌/盖头截脚/冲刑害合），但不得表述为吉凶断语');
      const gj = reasoning.find((r) => r && r.id === 'geju-conditions');
      const gjr = reasoning.find((r) => r && r.id === 'geju-conditions');
      if (gjr) allowed.push('可引用' + (gjr.formation_status === 'confirmed' ? '格局' : '月令取格候选') + '「' + gjr.pattern + '」的 ' + (gjr.candidates || []).length + ' 条原文条件（未判成破）');
      forbidden.push('不得把朱鹊桥口径写成全流派或综合结论');
      forbidden.push('未获专业审核前，不得给出成格/破格/救应、用神取用与吉凶应期断语');
      forbidden.push('不得引用证据包之外的段落或凭记忆补写原文');
      forbidden.push('不得把结构信号（喜用/冲刑/盖头截脚）直接翻译成现实吉凶');
      required.push('每条引用须带 book/id/locator（或 quote_id），并能回查底本');
      required.push('unknown_checks 与 needed_to_conclude 必须逐条向用户说明');
      required.push('同一盘、同一版本、同一知识锁；交付前用 verify-evidence 复算证据包');
      return { allowed, forbidden, required };
    })(),
  };
}

export default decisionBrief;
