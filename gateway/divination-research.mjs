import { readFileSync } from 'node:fs';
import { ZHI } from '../src/cal/gz.js';
import { castQimen } from '../systems/qimen/cast.mjs';
import { castLiuren } from '../systems/liuren/cast.mjs';
import { castDivination } from '../systems/yijing/cast.mjs';
import { hash } from './reading-pages.mjs';
import { classicalLinks } from './classical-links.mjs';

export const divinationResearchEnabled = process.env.CORPLAY_ENABLE_RESEARCH_DIVINATION !== '0';

export function divinationResearchDefinition() {
  return {
    name:'corplay_divination',
    description:'研究起卦与排课。支持周易卦序、六爻、梅花、奇门及大小六壬的限定口径。',
    inputSchema:JSON.parse(readFileSync(new URL('../systems/yijing/input.schema.json',import.meta.url),'utf8')),
  };
}

const editions = Object.freeze({
  yijing:{title:'周易',locator:'通行卦序；乾卦定位样例',url:'https://zh.wikisource.org/wiki/周易'},
  liuyao:{title:'增刪卜易',locator:'納甲歌与卦象纳甲条目',url:'https://zh.wikisource.org/w/index.php?oldid=2572918'},
  meihua:{title:'梅花易數',locator:'卷一・物數占例',url:'https://zh.wikisource.org/w/index.php?oldid=13881655#物數占例'},
  qimen:{title:'煙波釣叟歌',locator:'阴阳二遁、三元与起局歌',url:'https://zh.wikisource.org/w/index.php?oldid=1336835'},
  daliuren:{title:'六壬指南',locator:'卷一・四课与取传口径',url:'https://zh.wikisource.org/w/index.php?oldid=10229185'},
  xiaoliuren:{title:'玉匣記',locator:'雜占篇・李淳風六壬時課',url:'https://zh.wikisource.org/w/index.php?oldid=2637999'},
});

function structuralReport(out) {
  const system = out.input.system;
  let text, facts_paths;
  if (system==='qimen') {
    text = `${out.term.name}节内，符头${out.futou}，${out.yuan}为${out.dun}${out.ju}局。值符${out.chief_star.name}在${out.chief_star.palace}宫，值使${out.chief_gate.name}在${out.chief_gate.palace}宫。`;
    facts_paths = ['/term','/futou','/yuan','/dun','/ju','/chief_star','/chief_gate','/palaces'];
  } else if (system==='daliuren') {
    const t = out.transmissions;
    text = '四课上神按干阳、干阴、支阳、支阴次序为'+out.lessons.map(lesson=>lesson.upper).join('、')+'。';
    text += t.status==='computed' ? '取传门类'+(t.gate ?? t.selection)+'，三传为'+t.branches.join('、')+'。' : '三传待定。'+t.reason;
    facts_paths = ['/lessons','/transmissions'];
  } else if (system==='xiaoliuren') {
    text = '按所给月、日、时顺数，依次落在'+out.steps.map(step=>step.position).join('、')+'。所列名称是课位。';
    facts_paths = ['/steps'];
  } else {
    text = `本卦${out.original.name}（第${out.original.sequence}卦），上${out.original.upper}下${out.original.lower}。`;
    facts_paths = ['/original','/moving_positions','/changed'];
    if (out.changed) text += '第'+out.moving_positions.join('、')+'爻变，变卦'+out.changed.name+'。';
    if (system==='meihua') facts_paths.push('/body_use','/mutual');
    if (system==='liuyao') {
      text += out.palace.name+'宫、世在第'+out.palace.shi+'爻，应在第'+out.palace.ying+'爻。';
      facts_paths.push('/palace','/lines');
      if (out.six_spirit_status === 'missing_day_stem') {
        text += '未提供起卦日干，六神待定。';
        facts_paths.push('/six_spirit_status');
      }
    }
  }
  return {status:'insufficient_evidence',sections:[
    {id:'structure',title:'排盘结构',text,facts_paths,origins:[editions[system]]},
    {id:'limits',title:'解释范围',text:'以上为所选方法的结构记录。进一步传统断法仍待对照底本和独立案例。'},
  ]};
}

// 逐口径自洽校验：每次起课必须内置通过，失败如实进入 verification。
function verify(system, out) {
  const checks = [];
  const add = (id, ok, detail) => checks.push({ id, result: ok ? 'pass' : 'fail', detail });
  if (['yijing','liuyao','meihua'].includes(system)) {
    add('moving_flip', out.changed === null || out.changed.lines.every((l,i)=>
      out.moving_positions.includes(i+1) ? l === 1-out.original.lines[i] : l === out.original.lines[i]),
      '变卦逐爻 = 本卦逐爻按动爻翻转');
  }
  if (system==='meihua') {
    const n = out.original.lines;
    add('mutual_derivation',
      out.mutual.lower_mutual.lines.join('')===n.slice(1,4).join('') &&
      out.mutual.upper_mutual.lines.join('')===n.slice(2,5).join(''),
      '互卦二三四/三四五爻推导与起例一致');
    const moving = out.moving_positions[0];
    add('body_use_side', (moving<=3) === (out.body_use.use === out.original.lower),
      '体=静卦、用=动爻所在卦（卷一占例用法）');
  }
  if (system==='daliuren' && out.transmissions?.status==='computed') {
    add('transmission_count', out.transmissions.branches.length===3, '三传为三个地支');
  }
  if (system==='xiaoliuren') {
    // 独立复算：月起点(m-1)，日=(m-1)+(d-1)，时=(m-1)+(d-1)+时支序，各按六课取模。
    const SIX = ['大安','留连','速喜','赤口','小吉','空亡'];
    const hourIndex = ZHI.indexOf(out.input.hour_branch);
    const m=out.input.lunar_month, d=out.input.lunar_day;
    const expected = [(m-1)%6, (m-1+d-1)%6, (m-1+d-1+hourIndex)%6].map(i=>SIX[i]);
    add('step_arithmetic', JSON.stringify(out.steps.map(s=>s.position))===JSON.stringify(expected),
      '月日时三步取位独立复算一致');
  }
  return checks;
}

// Agent 解读合同：允许声明结构事实与引文，禁止吉凶/事件断语；引用必须带 locator。
function interpretationBrief(system, out, links, verification) {
  const failed = verification.filter(c=>c.result==='fail');
  return {
    allowed_claims: [
      '结构事实：仅可复述 structure 节 facts_paths 指向的字段与数字。',
      '语义正文：引用 classical 或 classical.topic.selected 的引文须核对 locator/quote_id/document_sha256。',
      '主题应用：只使用已命中的正文和对应事实路径；候选爻位不等于完成用神取舍。',
      '梅花体用/互卦：可引用 body_use 与 mutual 字段及其 quote 对应原文。',
      '不确定性：insufficient_evidence 与 verification 未覆盖项必须如实说明。',
    ],
    forbidden_claims: [
      '吉凶、应期、成败等断语（引文中的断例仅作方法示意，不构成本卦结论）。',
      '把引文示例的占验故事（观梅、牡丹等）当作本卦预测。',
      '脱离引文凭记忆补写卦辞爻辞或断法。',
    ],
    verification_required: ['复算 moving_flip/mutual_derivation 等内置校验全过', '引用逐条核对 quote_id 与 locator', ...(failed.length ? ['失败校验必须如实呈现并停止解读'] : []),
      '交付时附 identity（facts/sources/version）供复核'],
    status: failed.length ? 'blocked_by_failed_checks'
      : links.status==='integrity_error' || links.topic?.status==='source_unavailable' ? 'blocked_by_source_integrity'
      : 'ready_for_agent_interpretation',
  };
}

export function verifyDivinationReferences(result, receipt) {
  const report = result?.report;
  if (!report?.evidence_identity || !receipt?.identity ||
      hash(report.evidence_identity)!==hash(receipt.identity)) return {valid:false,reason:'IDENTITY_MISMATCH'};
  if (!Array.isArray(receipt.facts) || !receipt.facts.length ||
      !Array.isArray(receipt.quotes) || !receipt.quotes.length) return {valid:false,reason:'EMPTY_RECEIPT'};
  const structure = report.sections.find(section=>section.id==='structure');
  const classical = report.sections.find(section=>section.id==='classical');
  const allowed = structure.facts_paths;
  for (const fact of receipt.facts) {
    if (!fact || typeof fact!=='object') return {valid:false,reason:'UNRECOGNIZED_FACT'};
    const {path,value}=fact;
    if (typeof path!=='string' || !allowed.some(root=>path===root || path.startsWith(root+'/'))) {
      return {valid:false,reason:'UNRECOGNIZED_FACT'};
    }
    let actual=result;
    for (const key of path.slice(1).split('/')) {
      if (!actual || typeof actual!=='object' || !Object.hasOwn(actual,key)) {
        return {valid:false,reason:'FACT_MISMATCH'};
      }
      actual=actual[key];
    }
    if (value===undefined || hash(actual)!==hash(value)) return {valid:false,reason:'FACT_MISMATCH'};
  }
  const sources = [...(classical.quotes ?? []),...(classical.topic?.selected ?? [])];
  for (const reference of receipt.quotes) {
    if (!reference || typeof reference!=='object') return {valid:false,reason:'QUOTE_MISMATCH'};
    const {quote_id,document_sha256,excerpt}=reference;
    const source=sources.find(quote=>quote.quote_id===quote_id);
    if (!source || source.document_sha256!==document_sha256 || typeof excerpt!=='string' || !excerpt.trim() ||
        !source.paras.some(paragraph=>paragraph.includes(excerpt))) return {valid:false,reason:'QUOTE_MISMATCH'};
  }
  return {valid:true,scope:'fact_and_verbatim_reference_validation'};
}

export function divinationResearchCall(args) {
  const cast = args?.system==='qimen' ? castQimen
    : ['daliuren','xiaoliuren'].includes(args?.system) ? castLiuren
    : castDivination;
  const out = cast(args);
  const system = out.input.system;
  const verification = verify(system, out);
  const links = classicalLinks(out);
  const report = structuralReport(out);
  report.sections.push(
    {id:'classical',title:'古籍语义正文',status:links.status,
      ...(links.topic ? {topic:links.topic} : {}),
      ...(links.status==='quoted' ? {integrity:links.integrity,document:{edition:links.document.edition,document_url:links.document.document_url,document_sha256:links.document.document_sha256,license:links.document.license},quotes:links.quotes,...(links.pending_layers?{pending_layers:links.pending_layers}:{})}
        : links.status==='quote_layer_pending' ? {edition:links.edition}
        : {note:links.status}),
      note:'引文逐字摘录须带 quote_id 与 locator；示例占例仅作方法示意，不是本卦结论。'},
    {id:'verification',title:'自洽校验',checks:verification,
      text:verification.every(c=>c.result==='pass')?'内置校验全部通过。':'存在未通过校验，须如实呈现。'},
    {id:'interpretation_brief',title:'解读合同',...interpretationBrief(system,out,links,verification)},
  );
  const {input,sources,...facts}=out;
  report.evidence_identity={
    version:'corplay.divination-evidence.v1',input_sha256:hash(input),facts_sha256:hash(facts),
    sources_sha256:hash({sources,links}),
  };
  return {...out,report};
}
