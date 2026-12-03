// 古籍语义正文链接（业务调用链共用机制，2026-11-30 ZCode）。
// 各术数 adapter 从已入库的引文层（data/classics/*，逐条 quote+节锚+来源 pin）按
// 实际计算结果选取语义正文；引文层完整性（stored_sha256）在加载时校验，篡改即诚实
// 报 integrity_error 并拒绝给出正文——严禁靠模型记忆补假引用。
// 暂无引文层的术数返回 quote_layer_pending 并携带已钉定的底本坐标，不伪造正文。
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const quoteLayers = new Map(); // path → parsed (cached per process)
const PENDING_EDITIONS = Object.freeze({
});

function loadLayer(path) {
  if (quoteLayers.has(path)) return quoteLayers.get(path);
  const raw = readFileSync(new URL(path, import.meta.url), 'utf8');
  const obj = JSON.parse(raw);
  const recorded = obj.meta?.stored_sha256;
  let ok, integrity;
  if (recorded === undefined || recorded === null) {
    // 早期引文层无内置哈希：不误判，但如实标注未记录完整性。
    ok = true; integrity = 'unrecorded';
  } else {
    const check = { ...obj, meta: { ...obj.meta, stored_sha256: undefined } };
    ok = recorded === createHash('sha256').update(JSON.stringify(check)).digest('hex');
    integrity = ok ? 'verified' : 'tampered';
  }
  const entry = { ok, integrity, obj, file_sha256: createHash('sha256').update(raw).digest('hex') };
  quoteLayers.set(path, entry);
  return entry;
}

function quotes(path, ids) {
  const layer = loadLayer(path);
  if (!layer.ok) return { status: 'integrity_error', stored_sha256: layer.obj.meta?.stored_sha256 ?? null, quotes: [] };
  const byKey = new Map(layer.obj.sections.map(s => [s.key, s]));
  const meta = { ...layer.obj.meta };
  delete meta.stored_sha256;
  return {
    status: 'quoted',
    integrity: layer.integrity,
    document: meta,
    quotes: ids.flatMap(id => {
      const s = byKey.get(id);
      return s ? [{
        quote_id: s.key, title: s.title, paras: s.paras,
        locator: s.locator, license: meta.license,
        document_sha256: meta.document_sha256,
        document_url: meta.document_url,
      }] : [];
    }),
  };
}

// 子平真诠引文层分两卷存储（01-a 前半 / 02-b 后半）；只加载 01-a 会让
// ZQ-JP2-GEJU-03（酉月正官取法）断链，这里合并两卷，各段保留自己的页锚。
let _baziLink = null;
function baziLinkCache() {
  if (_baziLink) return _baziLink;
  const a = loadLayer('../data/classics/ziping-01-a.json');
  const b = loadLayer('../data/classics/ziping-02-b.json');
  _baziLink = {
    ok: a.ok && b.ok,
    integrity: a.integrity === 'verified' && b.integrity === 'verified' ? 'verified' : (a.integrity === 'tampered' || b.integrity === 'tampered' ? 'tampered' : 'unrecorded'),
    obj: { ...a.obj, sections: [...a.obj.sections, ...b.obj.sections] },
  };
  return _baziLink;
}

const MEIHUA_TOPICS = [
  { id:'planning', aliases:/合作|求[謀谋]|商[議议]/, quote:'MH-QIUMOU-01' },
  { id:'travel', aliases:/出行|出[門门]|旅行/, quote:'MH-CHUXING-01' },
];
const LIUYAO_TOPICS = [
  {id:'career',aliases:/功名|仕途|官府/,quote:'LY-YONGSHEN-OFFICER',relative:'官鬼'},
  {id:'wealth',aliases:/求[財财]|[貨货][財财]|財物|财物/,quote:'LY-YONGSHEN-WEALTH',relative:'妻财'},
  {id:'marriage',aliases:/婚姻|結婚|结婚|嫁娶/,quote:'LY-YONGSHEN-WEALTH',relative:'妻财',note:'男占以妻财为用（占妻妾婢僕条）'},
  {id:'children',aliases:/子女|子孫|子孙|兒女|儿女|六畜/,quote:'LY-YONGSHEN-CHILDREN',relative:'子孙'},
  {id:'parents',aliases:/父母|長輩|长辈|師長|师长|文[書书]|文契/,quote:'LY-YONGSHEN-PARENTS',relative:'父母'},
  {id:'siblings',aliases:/兄弟|姐妹|族中/,quote:'LY-YONGSHEN-SIBLINGS',relative:'兄弟'},
];

function topicSelection(question, topics, layerPath) {
  if (!question?.trim()) return {status:'not_requested',selected:[]};
  const matches = topics.filter(topic=>topic.aliases.test(question));
  if (matches.length!==1) return {status:matches.length ? 'ambiguous' : 'no_matching_topic',selected:[]};
  const [topic] = matches;
  const source = quotes(layerPath,[topic.quote]);
  if (source.status!=='quoted' || source.integrity!=='verified' || source.quotes.length!==1) {
    return {status:'source_unavailable',topic:topic.id,selected:[]};
  }
  return {status:'research_only',topic,selected:source.quotes,integrity:source.integrity};
}

function liuyaoTopic(out) {
  const match = topicSelection(out.input.question,LIUYAO_TOPICS,'../data/quotes/zengshan-yongshen.json');
  if (match.status!=='research_only') return match;
  const {topic,selected} = match;
  const candidates = out.lines.flatMap((line,index)=>
    line.original.relative===topic.relative
      ? [{position:line.position,moving:out.moving_positions.includes(line.position),fact_path:'/lines/'+index+'/original/relative'}]
      : []);
  return {...match,topic:topic.id,
    application:{relative:topic.relative,candidates,evidence_ids:selected.map(quote=>quote.quote_id),
      selection_status:candidates.length===1 ? 'one_visible_candidate' : candidates.length ? 'multiple_visible_candidates' : 'no_visible_candidate',
      counterevidence_status:'not_evaluated'}};
}

const TRIGRAM_ELEMENTS = {乾:'金',兌:'金',兑:'金',離:'火',离:'火',震:'木',巽:'木',坎:'水',艮:'土',坤:'土'};
const ELEMENT_CYCLE = ['木','火','土','金','水'];

function meihuaTopic(out) {
  const match = topicSelection(out.input.question,MEIHUA_TOPICS,'../data/quotes/meihua-juan2.json');
  if (match.status!=='research_only') return match;
  const {topic,selected} = match;
  const body = ELEMENT_CYCLE.indexOf(TRIGRAM_ELEMENTS[out.body_use?.body]);
  const side = out.body_use?.moving_position <= 3 ? 'lower' : 'upper';
  const relations = ['same_element','body_generates_use','body_controls_use','use_controls_body','use_generates_body'];
  const relationFor = trigram => {
    const use = ELEMENT_CYCLE.indexOf(TRIGRAM_ELEMENTS[trigram]);
    return body < 0 || use < 0 ? 'unknown' : relations[(use-body+5)%5];
  };
  const relation = relationFor(out.body_use?.use);
  const changedRelation = relationFor(out.changed?.[side]);
  const example = quotes('../data/quotes/meihua-juan1.json',['MH-GUANMEI-01']);
  const changedChecked = changedRelation!=='unknown' && example.integrity==='verified' && example.quotes.length===1;
  return {
    ...match,topic:topic.id,
    application:{
      relation,
      facts_paths:['/body_use/body','/body_use/use'],
      evidence_ids:selected.map(quote=>quote.quote_id),
      counterevidence_status:changedChecked ? 'changed_relation_checked' : 'not_evaluated',
      ...(changedChecked ? {changed_relation:{
        relation:changedRelation, fact_path:'/changed/'+side, evidence_id:example.quotes[0].quote_id,
      }} : {}),
    },
  };
}

const QIMEN_TOPICS = [
  {id:'chiefs',aliases:/值[符使]|直[符使]/,quote:'QM-ZHIFU-01'},
  {id:'travel',aliases:/出行|出[門门]|旅行|行程/,quote:'QM-TRAVEL-01'},
  {id:'gates_and_wonders',aliases:/[三叁]奇|[開开休生]門|[開开休生]门/,quote:'QM-GATE-WONDER-01'},
];
const QIMEN_LAYER = '../data/quotes/qimen-song.json';

function qimenTopic(out) {
  const match = topicSelection(out.input.question,QIMEN_TOPICS,QIMEN_LAYER);
  if (match.status!=='research_only') return match;
  const {topic,selected} = match;
  if (topic.id==='chiefs') return {...match,topic:topic.id,
    application:{facts_paths:['/chief_star','/chief_gate'],counterevidence_status:'not_evaluated'}};
  const gateMeaning = quotes(QIMEN_LAYER,['QM-GATES-01']).quotes;
  const gateSeats = out.palaces.flatMap(({index,gate,heaven_stem},i)=>
    ['开门','休门','生门'].includes(gate)
      ? [{palace:index,gate,heaven_stem,has_wonder:['乙','丙','丁'].includes(heaven_stem),facts_path:'/palaces/'+i}]
      : []);
  return {...match,topic:topic.id,selected:[...selected,...gateMeaning],
    application:{gate_seats:gateSeats,counterevidence_status:'adjacent_palace_conditions_not_evaluated',
      ...(topic.id==='travel' ? {destination_direction_status:'missing',
        limitation:'只核开休生和天盘奇的候选宫。未提供出行方向，无法选定适用宫，更不能据候选断行程结果。'} : {})}};
}

const XIAO_POSITIONS = {大安:'DAAN',留连:'LIULIAN',速喜:'SUXI',赤口:'CHIKOU',小吉:'XIAOJI',空亡:'KONGWANG'};
const XIAO_LAYER = '../data/quotes/yuxia-liuke.json';

function xiaoliurenTopic(out) {
  const position = out.steps.at(-1).position;
  const prefix = 'YX-'+XIAO_POSITIONS[position]+'-';
  const match = topicSelection(out.input.question,[
    {id:'lost_item',aliases:/失物|[遺遗]失|[丟丢]了/,quote:prefix+'LOST'},
    {id:'traveler',aliases:/行人|[歸归]人|在途|返[鄉乡]/,quote:prefix+'PERSON'},
    {id:'meeting',aliases:/[約约][見见]|[會会]面|[見见]面/,quote:prefix+'MEETING'},
  ],XIAO_LAYER);
  if (match.status!=='research_only') return match;
  const {topic} = match;
  return {...match,topic:topic.id,
    application:{position,facts_paths:['/steps/'+(out.steps.length-1)+'/position'],counterevidence_status:'not_evaluated',
      ...(topic.id==='meeting' ? {limitation:'该句为小吉课位的商谈题意，不能独立判断对方会否赴约。'} : {})}};
}

export function officerResearchText(record) {
  const path = record.formation?.path;
  if (path!=='A' && path!=='C') return undefined;
  const selected = ['YH-OFFICER-'+path];
  if (record.observations.some(item=>item.value==='七杀' && ['年柱','时柱'].includes(item.pos))) {
    selected.push('YH-OFFICER-MIX');
  }
  const source = quotes('../data/quotes/yuanhai-officer.json',selected);
  if (source.status!=='quoted') return source;
  return {...source,status:'research_only',facts_paths:record.facts_paths,
    counterevidence_ids:selected.slice(1),scope:'online_edition_comparison'};
}

// 大六壬问事主题：失物句出自钉定卷一（oldid 10229185 L257/L259），句义限定伏吟卦；
// 非伏吟盘不适用该句条件，反证如实记录，不据此断方位或可寻（R01 留出审计 2026-12-01）。
const DALIUREN_LAYER = '../data/quotes/daliuren-zhinan1.json';

function daliurenTopic(out) {
  const gate = out.transmissions?.gate ?? '';
  const match = topicSelection(out.input.question,[
    {id:'lost_item',aliases:/失物|丢失|遺失|遗失|丟了|丢了/,quote:'LR-LOST-01'},
  ],DALIUREN_LAYER);
  if (match.status!=='research_only') return match;
  const fuyin=/伏吟/.test(gate);
  return {...match,topic:'lost_item',
    application:{observed_gate:gate, gate_applies:fuyin,
      facts_paths:['/transmissions/gate'],
      condition:'原文「失物不远、贵顺逆寻之」句义限定伏吟卦（刚日自任／柔日自信）',
      counterevidence_status: fuyin ? 'not_evaluated' : 'not_applicable',
      limitation: fuyin
        ? '该句为伏吟卦失物题意；寻之方位仍须贵人顺逆核对，不独立判断物品位置。'
        : '本盘取传门类为'+gate+'，非伏吟：该句失物条件不适用本盘，不能据此断失物方位或可寻。'}};}
// 各域可核「同宫」前提：stars=须同宫的两主星，phrase=钉定引文中该组合的逐字短语（对照防错配）。
// 短语逐字来自 data/quotes/ziwei-verses.json（卷二 oldid 1963110），机器不编辑引文。
const PALACE_COLOCATION = [
  {domain:'career',id:'tianxiang_wuqu_same_palace',quote_id:'ZW-PALACE-CAREER-11',stars:['天相','武曲'],phrase:'武曲同'},
  {domain:'career',id:'wuqu_tanlang_same_palace',quote_id:'ZW-PALACE-CAREER-04',stars:['武曲','贪狼'],phrase:'貪狼同'},
  {domain:'wealth',id:'ziwei_tianfu_same_palace',quote_id:'ZW-PALACE-WEALTH-07',stars:['紫微','天府'],phrase:'紫微同巨积'},
  {domain:'wealth',id:'tianxiang_wuqu_same_palace',quote_id:'ZW-PALACE-WEALTH-04',stars:['武曲','天相'],phrase:'天相同财帛丰盈'},
  {domain:'marriage',id:'ziwei_tianfu_same_palace',quote_id:'ZW-PALACE-MARRIAGE-01',stars:['紫微','天府'],phrase:'天府同谐老'},
  {domain:'marriage',id:'wuqu_qisha_same_palace',quote_id:'ZW-PALACE-MARRIAGE-02',stars:['武曲','七杀'],phrase:'七杀同克'},
  {domain:'children',id:'ziwei_tianfu_same_palace',quote_id:'ZW-PALACE-CHILDREN-05',stars:['天府','紫微'],phrase:'紫微同四五人'},
  {domain:'children',id:'tiantong_tianliang_same_palace',quote_id:'ZW-PALACE-CHILDREN-04',stars:['天同','天梁'],phrase:'天梁同先女后男'},
  {domain:'parents',id:'ziwei_tianfu_same_palace',quote_id:'ZW-PALACE-PARENTS-04',stars:['天府','紫微'],phrase:'紫微同亦无刑'},
  {domain:'parents',id:'tianxiang_ziwei_same_palace',quote_id:'ZW-PALACE-PARENTS-05',stars:['天相','紫微'],phrase:'紫微同无刑克'},
];

export function ziweiPalaceText(domain,palace) {
  const prefix = {career:'ZW-PALACE-CAREER-',wealth:'ZW-PALACE-WEALTH-',personality:'ZW-PALACE-SOUL-',marriage:'ZW-PALACE-MARRIAGE-',children:'ZW-PALACE-CHILDREN-',parents:'ZW-PALACE-PARENTS-'}[domain];
  if (!prefix || !palace) return {status:'quote_layer_pending',quotes:[],source_conditions:[]};
  const path = '../data/quotes/ziwei-verses.json';
  const stars = new Set(palace.majorStars.map(({name})=>name));
  const ids = loadLayer(path).obj.sections
    .filter(({key,title})=>key.startsWith(prefix) && stars.has(title.split('·').at(-1)))
    .map(({key})=>key);
  const source = quotes(path,ids);
  const source_conditions = source.integrity === 'verified'
    ? PALACE_COLOCATION.flatMap(({domain:d,id,quote_id,stars:pair,phrase}) => {
      if (d!==domain) return [];
      const quote = source.quotes.find(q=>q.quote_id===quote_id && q.paras.some(text=>text.includes(phrase)));
      if (!quote) return [];
      const present = pair.filter(star=>stars.has(star));
      return [{id,quote_id,required_stars:pair,observed_stars:present,quote_phrase:phrase,palace_index:palace.index,
        result:present.length===pair.length ? 'pass' : 'fail',scope:'same_palace_only'}];
    }) : [];

  return {
    status: source.status==='integrity_error' ? source.status : ids.length ? 'research_only' : 'no_matching_passage',
    quotes: source.quotes,
    source_conditions,
    conditions: '已核宫位和主星。可核同宫项单列；庙陷、加会、煞忌与全句适用条件须另行核对。',
  };
}

export function classicalLinks(out) {
  const system = out.input?.system ?? 'bazi';
  if (system === 'meihua') {
    const wanted = ['MH-WUSHU-01', 'MH-HUGUA-01', 'MH-DONGYAO-01', 'MH-GUANMEI-01', 'MH-MUDAN-01'];
    return { system, ...quotes('../data/quotes/meihua-juan1.json', wanted), topic:meihuaTopic(out) };
  }
  if (system === 'daliuren') {
    const gate = out.transmissions?.gate ?? '';
    const wanted = ['LR-ZEKE-01'];
    if (/伏吟/.test(gate)) wanted.push('LR-FUYIN-01');
    else if (/返吟/.test(gate)) wanted.push('LR-FUYIN-01');
    else if (gate === '八专' || /八专/.test(gate)) wanted.push('LR-BAZHUAN-01');
    else if (gate === '比用') wanted.push('LR-BIYONG-01');
    else if (gate === '涉害') wanted.push('LR-SHEHAI-01');
    else if (gate === '蒿矢' || gate === '弹射') wanted.push('LR-YAOKE-01');
    else if (gate === '昴星') wanted.push('LR-MAOXING-01');
    else if (gate === '别责') wanted.push('LR-BIEZE-01');
    return { system, ...quotes('../data/quotes/daliuren-zhinan1.json', wanted), topic:daliurenTopic(out) };
  }
  if (system === 'ziwei') {
    const groups = new Map([
      ['ZW-QS-P0002','ZW-SZY-01'],
      ['ZW-QS-P0003','ZW-V3-ZIFU-01'],
      ['ZW-QS-P0004','ZW-V3-YANGTUO-01'],
    ]);
    const matched = new Map((out.rule_checks ?? []).flatMap(rule=>{
      const id=groups.get(rule.rule_id);
      return id && rule.applicability!=='not_applicable' ? [[id,rule]] : [];
    }));
    const base = ['ZW-ANSHEN-01','ZW-ZIWEI-SEQ-01','ZW-TIANFU-SEQ-01','ZW-SIHUA-01','ZW-LUCUN-01','ZW-HUOLING-01'];
    const source=quotes('../data/quotes/ziwei-verses.json',[...base,...matched.keys()]);
    if (source.status!=='quoted') return {system,...source};
    return {system,...source,quotes:source.quotes.map(quote=>{
      const rule=matched.get(quote.quote_id);
      if (!rule) return quote;
      const volume3=quote.quote_id.startsWith('ZW-V3-');
      return {...quote,status:'research_only',rule_id:rule.rule_id,applicability:rule.applicability,
        ...(volume3 ? {document_url:source.document.document_url_3,document_sha256:source.document.document_sha256_3} : {})};
    })};
  }
  if (system === 'qimen') {
    return { system, ...quotes(QIMEN_LAYER,['QM-JIUGONG-01','QM-DUNYUAN-01','QM-ZHIFU-01','QM-LIUYI-01']),topic:qimenTopic(out) };
  }
  if (system === 'xiaoliuren') {
    const {lunar_month,lunar_day,hour_branch}=out.input;
    const wanted=['YX-FA-01'];
    if (lunar_month===3 && lunar_day===5 && hour_branch==='辰') wanted.push('YX-LI-01');
    return {system,...quotes(XIAO_LAYER,wanted),topic:xiaoliurenTopic(out)};
  }
  if (system === 'bazi') {
    // 八字：引文层为 SRC-00004 原文层（逐条 quote+pdf 页锚，README 注明供解读层引用）。
    const layer = baziLinkCache();
    if (!layer.ok) return { system, status: 'integrity_error', quotes: [] };
    const month = out.facts?.pillars?.[1];
    const wanted = ['JP-WUXING-STRENGTH-01'];
    if (month?.zhi === '酉') wanted.push('ZQ-JP2-GEJU-03');
    const byKey = new Map(layer.obj.sections.map(s => [s.key, s]));
    return {
      system,
      status: 'quoted',
      document: { source_id: layer.obj.meta.source_id, system: layer.obj.meta.system, edition: layer.obj.meta.edition, note: layer.obj.meta.note },
      quotes: wanted.flatMap(id => {
        const s = byKey.get(id);
        return s ? [{ quote_id: s.key, title: s.title, paras: s.paras, locator: { pdf: s.page.pdf, book: s.page.book }, license: 'SRC-00004 引文层（见 meta.note）' }] : [];
      }),
    };
  }
  if (system === 'yijing') {
    const seq = out.original?.sequence;
    const layer = loadLayer('../data/quotes/zhouyi.json');
    if (!layer.ok) return { system, status: 'integrity_error', quotes: [] };
    const sec = layer.obj.sections.find(x => x.locator.sequence === seq);
    const selected = [];
    if (sec) {
      const source = {
        license: layer.obj.meta.license,
        document_sha256: sec.locator.page_sha256,
        document_url: layer.obj.meta.document_url + '/' + sec.locator.hexagram,
      };
      selected.push({quote_id:sec.key,title:sec.title,paras:sec.paras.slice(0,1),locator:sec.locator,...source});
      const question = out.input.question ?? '';
      for (const [index, paragraph] of sec.paras.slice(1,7).entries()) {
        const line = index + 1;
        const name = paragraph.split('：', 1)[0];
        if (!question.includes(name) && !new RegExp('第\\s*'+line+'\\s*爻').test(question)) continue;
        selected.push({
          quote_id:sec.key+':line'+line,title:sec.title+'（'+name+'）',paras:[paragraph],
          locator:{...sec.locator,line_position:line},...source,
        });
      }
    }
    return {
      system, status: 'quoted', integrity: layer.integrity,
      document: { edition: layer.obj.meta.edition, document_url: layer.obj.meta.document_url, license: layer.obj.meta.license, note: '卦辞与所问爻辞；问爻不生成动爻。' },
      quotes: selected,
    };
  }
  if (system === 'liuyao') {
    const seq = out.original?.sequence, moving = out.moving_positions ?? [];
    const layer = loadLayer('../data/quotes/zhouyi.json');
    if (!layer.ok) return { system, status: 'integrity_error', quotes: [] };
    const sec = layer.obj.sections.find(x => x.locator.sequence === seq);
    const quotes = [];
    if (sec) {
      quotes.push({
        quote_id: sec.key, title: sec.title + '（卦辞）', paras: sec.paras.slice(0, 1),
        locator: sec.locator, license: layer.obj.meta.license,
        document_sha256: sec.locator.page_sha256, document_url: layer.obj.meta.document_url + '/' + sec.locator.hexagram,
      });
      for (const pos of moving) {
        const linePara = sec.paras[pos]; // paras[0]=卦辞, paras[1..6]=初至上
        if (linePara) quotes.push({
          quote_id: sec.key + ':line' + pos, title: sec.title + '（第' + pos + '爻爻辞）',
          paras: [linePara], locator: { ...sec.locator, line_position: pos },
          license: layer.obj.meta.license, document_sha256: sec.locator.page_sha256,
          document_url: layer.obj.meta.document_url + '/' + sec.locator.hexagram,
        });
      }
    }
    const topicMatch = liuyaoTopic(out);
    const merged = [...quotes];
    for (const q of topicMatch.selected ?? []) {
      if (!merged.some(x => x.quote_id === q.quote_id)) merged.push(q);
    }
    return { system, status: 'quoted', integrity: layer.integrity,
      document: { edition: layer.obj.meta.edition, document_url: layer.obj.meta.document_url, license: layer.obj.meta.license },
      topic: topicMatch,
      pending_layers: [{ title: '增刪卜易', url: 'https://zh.wikisource.org/w/index.php?oldid=2572918', note: '已接入六类用神主题候选；伏神、旺衰与取舍规则待核。' }],
      quotes: merged };
  }
  if (PENDING_EDITIONS[system]) {
    return { system, status: 'quote_layer_pending', edition: PENDING_EDITIONS[system], quotes: [] };
  }
  return { system, status: 'unsupported_system', quotes: [] };
}
