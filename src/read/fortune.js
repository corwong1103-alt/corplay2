// src/read/fortune.js —— 大运 / 流年 吉凶判定（大白话解释用）
//
// 按朱鹊桥扶抑原则：
//   身旺 → 喜 伤食 / 财才 / 官杀；忌 比劫 / 印卩
//   身弱 → 喜 比劫 / 印卩；忌 伤食 / 财才 / 官杀
// 权重：《【一】》P.93「地支之力，大于天干约三倍」→ 支 3 : 干 1
//
// 输出面向用户：**不出现书名页码**，只给「吉/平/凶 + 一句人话」。
// 出处保留在内部字段 provMeta，供审计与调试，不进展示层。
//
// 铁律：纯函数；不读时间；确定性。

const XI = { 身旺: new Set(['食神','伤官','正财','偏财','正官','七杀']),
             身弱: new Set(['比肩','劫财','正印','偏印']) };
const JI = { 身旺: new Set(['比肩','劫财','正印','偏印']),
             身弱: new Set(['食神','伤官','正财','偏财','正官','七杀']) };

const WX_OF_SS = {
  比肩:'比劫', 劫财:'比劫', 正印:'印卩', 偏印:'印卩',
  食神:'食伤', 伤官:'食伤', 正财:'财才', 偏财:'财才',
  正官:'官杀', 七杀:'官杀',
};

const PLAIN = {
  比劫: '自身、兄弟朋友、竞争',
  印卩: '长辈贵人、学习、靠山',
  食伤: '表达、技术、子女',
  财才: '钱财、务实、异性缘',
  官杀: '事业、责任、压力',
};

function judgeTerm(ss, state) {
  if (!ss) return 0;
  if (XI[state] && XI[state].has(ss)) return 1;
  if (JI[state] && JI[state].has(ss)) return -1;
  return 0;
}

/**
 * 判一段干支（大运或流年）对本命局是吉是凶。
 * @param {string} gz 干支（如「乙未」）
 * @param {string} ssGan 天干十神
 * @param {string} ssZhi 地支（主气）十神
 * @param {string} state '身旺' | '身弱'
 */
export function judgeGZ(gz, ssGan, ssZhi, state) {
  const st = String(state || '').startsWith('身旺') ? '身旺' : '身弱';
  const sGan = judgeTerm(ssGan, st);
  const sZhi = judgeTerm(ssZhi, st);
  const score = sGan * 1 + sZhi * 3;            // 支 : 干 ≈ 3 : 1
  const level = score >= 3 ? '吉' : score <= -3 ? '凶' : '平';

  // 人话
  const good = [], bad = [];
  for (const [ss, w] of [[ssZhi, '支'], [ssGan, '干']]) {
    if (!ss) continue;
    const t = judgeTerm(ss, st);
    if (t > 0) good.push(ss); else if (t < 0) bad.push(ss);
  }
  const kindOf = (arr) => [...new Set(arr.map((x) => WX_OF_SS[x]).filter(Boolean))].map((k) => PLAIN[k]);
  const parts = [];
  if (good.length) parts.push(`走${good.join('/')}，利${kindOf(good).slice(0,2).join('、')}`);
  if (bad.length) parts.push(`逢${bad.join('/')}，须防${kindOf(bad).slice(0,2).join('、')}`);
  const plain = parts.length ? parts.join('；') : '干支与命局无明显生克，平顺';

  return {
    gz, 干十神: ssGan || null, 支十神: ssZhi || null,
    score, level, plain,
    喜: [...new Set(good)], 忌: [...new Set(bad)],
    provMeta: { rule: 'ZQ-CJ-YONG-01', basis: '朱鹊桥扶抑：身旺喜剋洩、身弱喜生扶；支干之比约 3:1' },
  };
}

/** 计算某公历年的干支（以立春为界近似用年干支；精确边界由引擎 yearGZ 处理） */
function yearGZSimple(y) {
  const GAN = '甲乙丙丁戊己庚辛壬癸', ZHI = '子丑寅卯辰巳午未申酉戌亥';
  const i = ((y - 4) % 60 + 60) % 60;
  return GAN[i % 10] + ZHI[i % 12];
}

/** 十神查询：给定日干与目标干/支主气 */
function shishen(dayGan, target) {
  const GAN = '甲乙丙丁戊己庚辛壬癸';
  const WX = { 甲:'木',乙:'木',丙:'火',丁:'火',戊:'土',己:'土',庚:'金',辛:'金',壬:'水',癸:'水' };
  const YY = { 甲:1,乙:0,丙:1,丁:0,戊:1,己:0,庚:1,辛:0,壬:1,癸:0 };
  const SHENG = { 木:'火',火:'土',土:'金',金:'水',水:'木' };
  const KE = { 木:'土',土:'水',水:'火',火:'金',金:'木' };
  if (!GAN.includes(dayGan) || !GAN.includes(target)) return null;
  const a = WX[dayGan], b = WX[target];
  const same = YY[dayGan] === YY[target];
  if (a === b) return same ? '比肩' : '劫财';
  if (SHENG[a] === b) return same ? '食神' : '伤官';
  if (KE[a] === b) return same ? '偏财' : '正财';
  if (KE[b] === a) return same ? '七杀' : '正官';
  if (SHENG[b] === a) return same ? '偏印' : '正印';
  return null;
}

/**
 * 生成大运 / 流年 的吉凶清单（面向展示，不含出处）。
 * @param {object} chart cast() 产物
 * @param {object} strength judgeStrength() 结果
 * @param {number} [liunianFrom] 流年起始年，默认 refYear
 * @param {number} [liunianCount] 流年条数，默认 10
 */
export function fortuneList(chart, strength, liunianFrom, liunianCount = 10) {
  const state = strength && strength.ok ? String(strength.verdict) : null;
  if (!state) return { ok: false, reason: '需先算旺弱（caliber:zhuqiao）', dayun: [], liunian: [] };
  const st = state.startsWith('身旺') ? '身旺' : '身弱';
  const dayGan = chart.pillars[2].gan;

  const dayun = ((chart.yun && chart.yun.dayun) || []).map((d) => ({
    range: `${d.startAge}-${d.endAge}岁`,
    startYear: d.startAt ? d.startAt.y : null,
    ...judgeGZ(d.gz, d.ss, d.ssZhi, st),
  }));

  // 流年
  let from = liunianFrom;
  if (!from) from = (chart.input && chart.input.refYear) || 2026;
  const liunian = [];
  for (let i = 0; i < liunianCount; i++) {
    const y = from + i;
    const gz = yearGZSimple(y);
    const sg = shishen(dayGan, gz[0]);
    const CANG = { 子:['癸'],丑:['己','癸','辛'],寅:['甲','丙','戊'],卯:['乙'],辰:['戊','乙','癸'],
                   巳:['丙','戊','庚'],午:['丁','己'],未:['己','丁','乙'],申:['庚','壬','戊'],
                   酉:['辛'],戌:['戊','辛','丁'],亥:['壬','甲'] };
    const mainQi = (CANG[gz[1]] || [])[0];
    const sz = shishen(dayGan, mainQi);
    liunian.push({ year: y, ...judgeGZ(gz, sg, sz, st) });
  }

  // 岁运并临：流年干支 == **该年正在走的那步**大运（不是历史任一步）
  // 大运按 startYear 定区间；找不到 startYear 的步次不参与判定。
  const steps = dayun
    .filter((d) => d.startYear != null)
    .map((d) => ({ ...d, startYear: d.startYear }))
    .sort((a, b) => a.startYear - b.startYear);
  for (const l of liunian) {
    const active = steps.filter((d) => l.year >= d.startYear)[steps.filter((d) => l.year >= d.startYear).length - 1];
    if (active && active.gz === l.gz) {
      l.level = '凶';
      l.note = `岁运并临（流年 ${l.gz} 与当前大运同干支）`;
      l.plain = (l.plain ? l.plain + '；' : '') + '岁运并临，吉凶加倍，须格外谨慎';
    }
  }

  return {
    ok: true, state: st,
    dayun, liunian,
    喜用: [...XI[st]], 忌用: [...JI[st]],
    喜用说明: [...new Set([...XI[st]].map((x) => WX_OF_SS[x]))].map((k) => `${k}（${PLAIN[k]}）`).join('、'),
    忌用说明: [...new Set([...JI[st]].map((x) => WX_OF_SS[x]))].map((k) => `${k}（${PLAIN[k]}）`).join('、'),
  };
}

export default fortuneList;

// ── 流月 ────────────────────────────────────────────────────────────
// 月干支按五虎遁（年上起月）：甲己之年丙作首… 月支自寅起
const WUHU = {
  甲:['丙','丁','戊','己','庚','辛','壬','癸','甲','乙','丙','丁'],
  己:['丙','丁','戊','己','庚','辛','壬','癸','甲','乙','丙','丁'],
  乙:['戊','己','庚','辛','壬','癸','甲','乙','丙','丁','戊','己'],
  庚:['戊','己','庚','辛','壬','癸','甲','乙','丙','丁','戊','己'],
  丙:['庚','辛','壬','癸','甲','乙','丙','丁','戊','己','庚','辛'],
  辛:['庚','辛','壬','癸','甲','乙','丙','丁','戊','己','庚','辛'],
  丁:['壬','癸','甲','乙','丙','丁','戊','己','庚','辛','壬','癸'],
  壬:['壬','癸','甲','乙','丙','丁','戊','己','庚','辛','壬','癸'],
  戊:['甲','乙','丙','丁','戊','己','庚','辛','壬','癸','甲','乙'],
  癸:['甲','乙','丙','丁','戊','己','庚','辛','壬','癸','甲','乙'],
};
const MONTH_ZHI = ['寅','卯','辰','巳','午','未','申','酉','戌','亥','子','丑'];
const MONTH_NAME = ['正月','二月','三月','四月','五月','六月','七月','八月','九月','十月','冬月','腊月'];
const JIE_NAME = ['立春','惊蛰','清明','立夏','芒种','小暑','立秋','白露','寒露','立冬','大雪','小寒'];

/**
 * 某公历年的流月（12 个月，干支 + 吉凶）。
 * 说明：月界按「节」分，此处给的是名义月序；精确节气日见 chart.yun 或节气表。
 */
export function liuyueList(chart, strength, year) {
  const state = strength && strength.ok ? String(strength.verdict) : null;
  if (!state) return [];
  const st = state.startsWith('身旺') ? '身旺' : '身弱';
  const dayGan = chart.pillars[2].gan;
  const yGZ = yearGZSimple(year);
  const ganRow = WUHU[yGZ[0]];
  if (!ganRow) return [];
  const CANG = { 子:['癸'],丑:['己','癸','辛'],寅:['甲','丙','戊'],卯:['乙'],辰:['戊','乙','癸'],
                 巳:['丙','戊','庚'],午:['丁','己'],未:['己','丁','乙'],申:['庚','壬','戊'],
                 酉:['辛'],戌:['戊','辛','丁'],亥:['壬','甲'] };
  const out = [];
  for (let i = 0; i < 12; i++) {
    const gz = ganRow[i] + MONTH_ZHI[i];
    const sg = shishen(dayGan, gz[0]);
    const sz = shishen(dayGan, (CANG[gz[1]] || [])[0]);
    const r = judgeGZ(gz, sg, sz, st);
    out.push({ month: MONTH_NAME[i], jie: JIE_NAME[i], year, ...r });
  }
  return out;
}
