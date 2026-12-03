import { gzIndex, ZHI } from '../../src/cal/gz.js';
import { ganWx, zhiWx, WX } from '../../src/core/derive.js';

const six = ['大安','留连','速喜','赤口','小吉','空亡'];
const lodgings = {甲:'寅',乙:'辰',丙:'巳',丁:'未',戊:'巳',己:'未',庚:'申',辛:'戌',壬:'亥',癸:'丑'};

function invalid() {
  return Object.assign(new Error('Invalid Liuren inputs.'),{code:'E_DIVINATION_INPUT'});
}

function validate(input, fields) {
  const keys = new Set(['system','method','cast_datetime','question','hour_branch',...fields]);
  if (Object.keys(input).some(key=>!keys.has(key)) ||
      !ZHI.includes(input.hour_branch) ||
      (input.question !== undefined && (typeof input.question !== 'string' || input.question.length>500)) ||
      (input.cast_datetime !== undefined && (typeof input.cast_datetime !== 'string' || input.cast_datetime.length>40))) throw invalid();
}

function envelope(input, sources) {
  return {
    api_version:'corplay.divination.research.v1',
    scope:'research_calculation',
    input,
    sources,
    interpretation_status:'insufficient_evidence',
  };
}

function small(input) {
  validate(input,['lunar_month','lunar_day']);
  const { lunar_month:month, lunar_day:day, hour_branch:hour } = input;
  if (!Number.isInteger(month)||month<1||month>12||!Number.isInteger(day)||day<1||day>30) throw invalid();
  const base = month-1;
  const dayOffset = base+day-1;
  const hourOffset = dayOffset+ZHI.indexOf(hour);
  return {
    ...envelope(input,['https://zh.wikisource.org/wiki/玉匣記#雜占篇　李淳風六壬時課']),
    steps:[
      {by:'month',index:month,position:six[base%6]},
      {by:'day',index:day,position:six[dayOffset%6]},
      {by:'hour',index:ZHI.indexOf(hour)+1,position:six[hourOffset%6]},
    ],
  };
}

function control(from,to) {
  return (WX.indexOf(from)+2)%5 === WX.indexOf(to);
}

function great(input) {
  validate(input,['month_general','day_ganzhi']);
  const { month_general:general, day_ganzhi:day, hour_branch:hour } = input;
  if (!ZHI.includes(general)||typeof day!=='string'||day.length!==2) throw invalid();
  try { gzIndex(day); } catch { throw invalid(); }
  const offset = ZHI.indexOf(general)-ZHI.indexOf(hour);
  const top = branch => ZHI[(ZHI.indexOf(branch)+offset+12)%12];
  const under = branch => ZHI[(ZHI.indexOf(branch)-offset+12)%12]; // 天盘某神所临地盘位
  const stemYang = top(lodgings[day[0]]);
  const branchYang = top(day[1]);
  const lessons = [
    {role:'干阳',lower:day[0],upper:stemYang,lower_element:ganWx(day[0])},
    {role:'干阴',lower:stemYang,upper:top(stemYang),lower_element:zhiWx(stemYang)},
    {role:'支阳',lower:day[1],upper:branchYang,lower_element:zhiWx(day[1])},
    {role:'支阴',lower:branchYang,upper:top(branchYang),lower_element:zhiWx(branchYang)},
  ].map(lesson => ({
    ...lesson,
    lower_controls_upper:control(lesson.lower_element,zhiWx(lesson.upper)),
    upper_controls_lower:control(zhiWx(lesson.upper),lesson.lower_element),
  }));
  const aggressors = lessons.filter(lesson=>lesson.lower_controls_upper);
  const candidates = aggressors.length ? aggressors : lessons.filter(lesson=>lesson.upper_controls_lower);
  const start = candidates.length===1 ? candidates[0].upper : null;
  const ladder = threeTransmissions({day, offset, top, under, lessons});
  return {
    ...envelope(input,[
      'https://zh.wikisource.org/wiki/六壬指南/1',
      'https://zh.wikisource.org/wiki/六壬大全/1',
    ]),
    plates:ZHI.map(earth=>({earth,heaven:top(earth)})),
    lessons,
    transmissions: ladder ?? (start ? {
      status:'computed',
      selection:aggressors.length ? 'unique_lower_control' : 'unique_upper_control',
      branches:[start,top(start),top(top(start))],
    } : {
      status:'unknown',
      reason:'四课无唯一克用，其他取传判据待核。',
      candidates:candidates.map(lesson=>lesson.role),
    }),
  };
}

// 三传九宗门（2026-11-30 ZCode）。口径：六壬指南卷一（wikisource oldid 10229185）
// 「贼克为初用之始…克多比用、涉害」「无克是以遥嗔」「夫昴星当俯仰于酉上」「若别责
// 取干支之合神」「伏反以刑、冲为定」「八专以逆顺为真」诸段。涉害取孟/仲为指南
// 简化口径（见机/察微），与六壬大全涉害深浅计数法为不同流派，不混算。
const YANG_GAN = ['甲','丙','戊','庚','壬'];
const MENG = ['寅','申','巳','亥'];
const ZHONG = ['子','午','卯','酉'];
const ZI_XING = ['午','辰','酉','亥'];
const SANHE_GROUPS = [['巳','酉','丑'],['亥','卯','未'],['寅','午','戌'],['申','子','辰']];
const GAN_HE = {甲:'己',乙:'庚',丙:'辛',丁:'壬',戊:'癸',己:'甲',庚:'乙',辛:'丙',壬:'丁',癸:'戊'};
const clashOf = branch => ZHI[(ZHI.indexOf(branch)+6)%12];
function punishOf(branch) {
  if (ZI_XING.includes(branch)) return null; // 自刑
  if (['子','卯'].includes(branch)) return branch === '子' ? '卯' : '子';
  for (const group of [['丑','戌','未'],['寅','巳','申']]) {
    const i = group.indexOf(branch);
    if (i >= 0) return group[(i+1)%3];
  }
  return null;
}
function sanheNext(branch) {
  for (const group of SANHE_GROUPS) {
    const i = group.indexOf(branch);
    if (i >= 0) return group[(i+1)%3];
  }
  return null;
}

function threeTransmissions({day, offset, top, under, lessons}) {
  const [stem, branch] = [day[0], day[1]];
  const isYangDay = YANG_GAN.includes(stem);
  const chain = start => [start, top(start), top(top(start))];
  const pick = (gate, start, extra={}) => ({ status:'computed', gate, branches:chain(start), source:'六壬指南卷一 oldid 10229185', ...extra });
  const ze = lessons.filter(l=>l.lower_controls_upper);
  const ke = lessons.filter(l=>l.upper_controls_lower);
  const zeKe = ze.length ? ze : ke;
  const bySameQi = list => list.filter(l => (ZHI.indexOf(l.upper)%2===0) === isYangDay);

  if (offset === 0) { // 伏吟：诸神归本位
    if (zeKe.length === 1) return pick('伏吟有克', zeKe[0].upper, {limitations:['伏吟有克中末按相因，盘面归位时三传同支；指南未展开伏吟有克的刑冲细则。']});
    if (zeKe.length === 0) {
      const initial = isYangDay ? lodgings[stem] : branch;
      if (ZI_XING.includes(initial)) {
        const middle = isYangDay ? branch : lodgings[stem];
        if (ZI_XING.includes(middle)) return pick('伏吟无克', initial, {branches:[initial, middle, clashOf(middle)], note:'初传自刑且中传自刑，末传取冲。'});
        return pick('伏吟无克', initial, {branches:[initial, middle, punishOf(middle)], note:'初传自刑，中传阳日用支、阴日用干，末传取刑。'});
      }
      const middle = punishOf(initial);
      return pick('伏吟无克', initial, {branches:[initial, middle, punishOf(middle)], note:'迤逦三刑为三传。'});
    }
    return { status:'unknown', gate:'伏吟', reason:'伏吟多克，指南未展开取法。', candidates:zeKe.map(l=>l.role) };
  }
  if (offset === 6) { // 返吟：十二神各临冲位
    if (zeKe.length >= 1) {
      const resolved = zeKe.length === 1 ? zeKe[0] : bySameQi(zeKe).length === 1 ? bySameQi(zeKe)[0] : mengZhong(zeKe);
      if (resolved) return { status:'computed', gate: zeKe.length===1?'返吟重审元首':'返吟知一涉害', branches:[resolved.upper, clashOf(resolved.upper), resolved.upper], source:'六壬指南卷一 oldid 10229185', note:'三传初末相同而冲乎中传。' };
      return { status:'unknown', gate:'返吟', reason:'返吟多克且比用涉害不唯一。', candidates:zeKe.map(l=>l.role) };
    }
    if (['丁未','己未','辛未','丁丑','己丑','辛丑'].includes(day)) { // 无依（井栏射）
      const initial = top(clashOf(branch));
      return pick('返吟无依', initial, {branches:[initial, top(branch), top(lodgings[stem])], note:'以支神井栏冲射上所得之神为初，日支所乘为中，日干所乘为末；原文括注「日支之马为用」与正句口径的差异已记录。'});
    }
    return { status:'unknown', gate:'返吟', reason:'返吟无克且非六无依日，指南未展开。' };
  }
  const sameStemBranch = lodgings[stem] === branch;
  if (sameStemBranch) { // 八专：干支同位，只得二课
    if (zeKe.length >= 1) {
      const resolved = zeKe.length === 1 ? zeKe[0] : bySameQi(zeKe).length === 1 ? bySameQi(zeKe)[0] : mengZhong(zeKe);
      if (resolved) return pick('八专有克', resolved.upper);
      return { status:'unknown', gate:'八专', reason:'八专多克且比用涉害不唯一。' };
    }
    const step = isYangDay ? 2 : -2;
    const startLesson = isYangDay ? lessons[0] : lessons[3];
    const initial = ZHI[(ZHI.indexOf(startLesson.upper)+step+12)%12];
    return pick('八专', initial, {branches:[initial, lessons[0].upper, lessons[0].upper], note:'阳日顺从干上阳神、阴日逆从支上阴神得三而止；中末概用干上所乘神。'});
  }
  if (ze.length === 1) return pick('重审', ze[0].upper);
  if (!ze.length && ke.length === 1) return pick('元首', ke[0].upper);
  if (zeKe.length > 1) { // 比用（知一）
    const picked = bySameQi(zeKe);
    if (picked.length === 1) return pick('比用', picked[0].upper);
    const resolved = mengZhong(zeKe); // 涉害（指南口径：见机/察微）
    if (resolved) return { status:'computed', gate:'涉害', branches:chain(resolved.upper), source:'六壬指南卷一 oldid 10229185', note: resolved.note };
    return { status:'unknown', gate:'涉害', reason:'孟仲位上候选不唯一；涉害深浅计数法未编码（六壬大全口径另列）。', candidates:zeKe.map(l=>l.role) };
  }
  if (!zeKe.length) { // 无克贼：遥克 → 别责/昴星
    const ganEl = ganWx(stem);
    const others = lessons.slice(1);
    const yaoKeDay = others.filter(l => control(zhiWx(l.upper), ganEl)); // 上神克日干
    const dayKeYao = others.filter(l => control(ganEl, zhiWx(l.upper))); // 日干克上神
    if (yaoKeDay.length === 1) return pick('蒿矢', yaoKeDay[0].upper, {note:'神遥克日曰蒿矢。'});
    if (dayKeYao.length === 1) return pick('弹射', dayKeYao[0].upper, {note:'日遥克神曰弹射。'});
    if (yaoKeDay.length > 1 || dayKeYao.length > 1) {
      const group = yaoKeDay.length > 1 ? yaoKeDay : dayKeYao;
      const picked = bySameQi(group);
      if (picked.length === 1) return pick(yaoKeDay.length > 1 ? '蒿矢' : '弹射', picked[0].upper, {note:'二克或克二亦如比用之法。'});
      return { status:'unknown', gate:'遥克', reason:'遥克多候选且比用不唯一。', candidates:group.map(l=>l.role) };
    }
    const pairs = lessons.map(l => l.lower+l.upper);
    const distinct = new Set(pairs).size;
    if (distinct < 4) { // 三课不备 → 别责
      if (isYangDay) {
        const initial = top(lodgings[GAN_HE[stem]]);
        return pick('别责', initial, {branches:[initial, lessons[0].upper, lessons[0].upper], note:'阳日取天干之合位上乘者为用；中末以干上所乘者为之。'});
      }
      const initial = top(sanheNext(branch));
      return pick('别责', initial, {branches:[initial, lessons[0].upper, lessons[0].upper], note:'阴日取地支三合前一位；中末以干上所乘者为之。'});
    }
    const initial = isYangDay ? top('酉') : under('酉');
    const middle = isYangDay ? lessons[2].upper : lessons[0].upper;
    const last = isYangDay ? lessons[0].upper : lessons[2].upper;
    return { status:'computed', gate:'昴星', branches:[initial, middle, last], source:'六壬指南卷一 oldid 10229185', note:'阳日取酉上所得之神，辰作中传日作末传；阴日取酉下所得之神，日作中传辰作末传。' };
  }
  return null;
}

function mengZhong(candidates) {
  const meng = candidates.filter(l => MENG.includes(l.lower));
  if (meng.length === 1) return { ...meng[0], note:'涉害见机：先取孟神上乘之神。' };
  const zhong = candidates.filter(l => ZHONG.includes(l.lower));
  if (zhong.length === 1) return { ...zhong[0], note:'涉害察微：孟上无克贼，取仲上乘之神。' };
  return null;
}

export function castLiuren(input) {
  if (!input || typeof input!=='object' || Array.isArray(input)) throw invalid();
  if (input.system==='xiaoliuren' && input.method==='yuxia_month_day_hour') return small(input);
  if (input.system==='daliuren' && input.method==='supplied_calendar') return great(input);
  throw invalid();
}
