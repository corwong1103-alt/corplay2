// src/read/analysis.js —— 分项详析（事业 / 财运 / 婚姻 / 健康 / 整体）
//
// 目的：把命盘事实翻成**可读的分析与建议**，按领域分项，每项给「优势 / 劣势 / 建议」。
// 依据：朱鹊桥扶抑与十神体系（内部 provMeta 留痕，**展示层不出现书名页码**）。
//
// 铁律：纯函数；只读 chart / strength / fortune；确定性；不臆造（无对应事实就不写该条）。

const WX_GAN = { 甲:'木',乙:'木',丙:'火',丁:'火',戊:'土',己:'土',庚:'金',辛:'金',壬:'水',癸:'水' };
const WX_ZHI = { 子:'水',丑:'土',寅:'木',卯:'木',辰:'土',巳:'火',午:'火',未:'土',申:'金',酉:'金',戌:'土',亥:'水' };
const WX_NAME = { 木:'木', 火:'火', 土:'土', 金:'金', 水:'水' };
const ZANGFU = { 木:'肝胆、筋骨、眼目', 火:'心脏、小肠、血压、睡眠', 土:'脾胃、消化、肌肉',
                 金:'肺、大肠、呼吸道、皮肤', 水:'肾、膀胱、泌尿、腰膝' };
const XI_COLOR = { 木:'青绿', 火:'红紫', 土:'黄褐', 金:'白金银', 水:'黑蓝' };
const XI_DIR = { 木:'东方', 火:'南方', 土:'中部/本地', 金:'西方', 水:'北方' };
const XI_TRADE = {
  木:'教育、出版、林木、纺织、医药、文化创意',
  火:'能源、电子、餐饮、传媒、演艺、光电',
  土:'地产、建筑、农业、仓储、咨询、中介',
  金:'金融、机械、五金、法律、军警、精密制造',
  水:'贸易、物流、旅游、水产、信息、流通',
};
const SS_PLAIN = {
  比肩:'自身与同辈', 劫财:'竞争与合伙', 正印:'长辈与学识', 偏印:'偏才与直觉',
  食神:'表达与享受', 伤官:'才华与突破', 正财:'稳定收入', 偏财:'机会之财',
  正官:'责任与规范', 七杀:'压力与魄力',
};
const WX_OF_SS = {
  比肩:'比劫', 劫财:'比劫', 正印:'印卩', 偏印:'印卩',
  食神:'食伤', 伤官:'食伤', 正财:'财才', 偏财:'财才', 正官:'官杀', 七杀:'官杀',
};
const GEJU_TRADE = {
  正官格:'体制内、管理、行政、规范型组织',
  七杀格:'竞争性行业、一线执行、军警、创业攻坚',
  正财格:'实业经营、财务、稳定的商业岗',
  偏财格:'贸易、投资、销售、资源整合',
  正印格:'教育、研究、医护、文职、专业技术',
  偏印格:'专精技术、设计、玄学、冷门专业',
  食神格:'餐饮、文化、艺术、服务、内容',
  伤官格:'技术、创作、表演、自由职业',
  建禄格:'自主经营、合伙、需要独立判断的岗',
  羊刃格:'高压一线、竞技、军警、外科',
};
const GEJU_STRONG = {
  正官格:'身旺任官，有担事之能，宜在体系内争取实权位',
  七杀格:'身旺驾杀，敢打敢拼，适合高压高竞争的战场',
  正财格:'身旺任财，能守能挣，适合实业与长期经营',
  偏财格:'身旺偏财，善抓机会，适合贸易投资',
  正印格:'身旺印重反成包袱，宜多做事少依赖',
  偏印格:'身旺偏印，思路独立但易孤，宜找搭档',
  食神格:'身旺食神，表达与享受俱佳，宜内容与技艺',
  伤官格:'身旺伤官，才华外放有力，宜技术、创作、专业输出，但易恃才傲物',
  建禄格:'身旺建禄，独立性强，宜自主经营',
  羊刃格:'身旺羊刃，魄力足而难免刚烈，宜用专业消化锋芒',
};
const GEJU_WEAK = {
  正官格:'身弱任官，宜依附组织与上级，不宜独当一面硬扛指标',
  七杀格:'身弱逢杀，压力重于常，宜借贵人（印）化解，忌单打独斗',
  正财格:'身弱财旺易被财运拖着走，宜稳薪不宜重仓',
  偏财格:'身弱偏财，机会多而把握难，宜借团队',
  正印格:'印重身弱反赖印，宜依托平台与文凭',
  偏印格:'偏印身弱，思路多而落地难，宜找执行搭档',
  食神格:'身弱食神，泄气偏重，宜留力',
  伤官格:'身弱伤官，才华外露却易耗身，宜收敛',
  建禄格:'身弱建禄少见，宜先固本',
  羊刃格:'身弱羊刃，宜守规矩避是非',
};

const POS = ['年柱', '月柱', '日柱', '时柱'];

function shishenOf(dayGan, target) {
  const a = WX_GAN[dayGan], b = WX_GAN[target];
  if (!a || !b) return null;
  const YY = { 甲:1,乙:0,丙:1,丁:0,戊:1,己:0,庚:1,辛:0,壬:1,癸:0 };
  const SHENG = { 木:'火',火:'土',土:'金',金:'水',水:'木' };
  const KE = { 木:'土',土:'水',水:'火',火:'金',金:'木' };
  const same = YY[dayGan] === YY[target];
  if (a === b) return same ? '比肩' : '劫财';
  if (SHENG[a] === b) return same ? '食神' : '伤官';
  if (KE[a] === b) return same ? '偏财' : '正财';
  if (KE[b] === a) return same ? '七杀' : '正官';
  if (SHENG[b] === a) return same ? '偏印' : '正印';
  return null;
}

/** 收集命盘事实 */
export function facts(chart, strength) {
  const p = chart.pillars || [];
  if (p.length < 4) return null;
  const dayGan = p[2].gan;
  const wx = { 木:0, 火:0, 土:0, 金:0, 水:0 };
  const touSS = [], cangSS = [];
  for (const x of p) { wx[WX_GAN[x.gan]]++; wx[WX_ZHI[x.zhi]]++; }
  for (const x of p) { if (x.ss) touSS.push(x.ss); for (const s of x.cgss || []) cangSS.push(s); }
  const has = (t) => touSS.includes(t) || cangSS.includes(t);
  const tou = (t) => touSS.includes(t);
  const group = {};
  for (const [g, list] of Object.entries({
    比劫:['比肩','劫财'], 印卩:['正印','偏印'], 食伤:['食神','伤官'],
    财才:['正财','偏财'], 官杀:['正官','七杀'],
  })) group[g] = { tou: list.some(tou), cang: list.some(has), n: list.filter(has).length };
  const missing = Object.keys(wx).filter((k) => wx[k] === 0);
  const strongWx = Object.keys(wx).filter((k) => wx[k] >= 3);
  const geju = (chart.reading && chart.reading.geju && chart.reading.geju.name) || null;
  const st = strength && strength.ok ? (String(strength.verdict).startsWith('身旺') ? '身旺' : '身弱') : null;
  const dayZhi = p[2].zhi;
  const dayZhiSS = (p[2] && p[2].cgss) || [];
  const rel = ((chart.reading && chart.reading.zqRelations) || {}).items || [];
  const dayRel = rel.filter((r) => String(r.pair || '').includes(dayZhi) || (r.positions || []).includes(2));
  return { dayGan, dayZhi, dayZhiSS, wx, missing, strongWx, group, geju, st, dayRel, rel,
           touSS: [...new Set(touSS.filter((x) => x !== '元男' && x !== '元女'))] };
}

/**
 * 生成分项分析。
 * @param {object} chart
 * @param {object} strength
 * @param {object} fortune  fortuneList() 结果
 */
export function analyze(chart, strength, fortune) {
  const F = facts(chart, strength);
  if (!F) return null;
  const p = chart.pillars || [];
  const { dayGan, dayZhi, dayZhiSS, wx, missing, strongWx, group, geju, st } = F;
  const male = (chart.input && chart.input.sex) === 'male';
  const out = { meta: { dayGan, st, geju, missing, strongWx, male }, sections: {} };

  const p0 = () => chart.pillars.map((x, i) => ({ i, gan: x.gan, ss: x.ss }));
  const push = (sec, kind, text) => {
    if (!text) return;
    out.sections[sec] = out.sections[sec] || { 优势: [], 劣势: [], 建议: [] };
    out.sections[sec][kind].push(text);
  };

  // ── 事业 ────────────────────────────────────────────────
  push('事业', '优势', `日主${dayGan}${WX_GAN[dayGan]}，格局${geju || '未定'}。${GEJU_TRADE[geju] ? `这类格局的天然落点偏「${GEJU_TRADE[geju]}」。` : ''}`);
  if (group.印卩.tou) {
    const yinGan = p0().filter((x) => WX_OF_SS[x.ss] === '印卩').map((x) => `${POS[x.i]}${x.gan}`).join('、');
    push('事业', '优势', `印星透在${yinGan}——这是实打实的「靠山」（学历、资质、平台、长辈），你适合依托体系和专业吃饭，不是赤手空拳闯的类型。`);
  }
  if (group.官杀.cang && st === '身弱') push('事业', '劣势', '官杀藏在支中而身偏弱——责任与压力会比同级人更重，容易「事情揽得多、担子压得沉」。宜借力，不宜一个人硬扛指标。');
  if (!group.食伤.cang) push('事业', '劣势', `命中无食伤（${missing.includes('木') ? '木缺' : '食伤不显'}），表达、技术输出、临场发挥这一块偏弱。适合做执行与守成，做「从 0 到 1 的创意主导」会吃力。`);
  if (group.比劫.tou) push('事业', '劣势', '比劫透干且不止一位，同辈竞争明显，合作容易在利益分配上起争执。合伙可以，但账要先算清。');
  const geAdv = F.st === '身旺' ? GEJU_STRONG[geju] : GEJU_WEAK[geju];
  if (geAdv) push('事业', '建议', geAdv + '。');
  if (F.st === '身弱' && group.印卩.cang) push('事业', '建议', '优先选「有资质门槛、靠专业吃饭」的路线，把印星（学识、证书、平台）变成你的护城河。');
  if (F.st === '身旺' && group.食伤.cang) push('事业', '优势', '身旺而有食伤，才华有出口——这是能靠真本事立身的结构，不是靠关系。');
  if (F.st === '身旺' && group.比劫.tou) push('事业', '优势', '身旺比劫有力，抗压耐劳，能在竞争环境里扛住。');
  if (F.st === '身旺' && !group.财才.cang && !group.官杀.cang) push('事业', '劣势', '身旺而无财无官可任，力气容易无处使，需要一个能承接的平台，否则易空转。');

  // ── 财运 ────────────────────────────────────────────────
  const caiTou = group.财才.tou, caiCang = group.财才.cang;
  if (!caiCang) push('财运', '劣势', '原局财星不显，正财靠工资性收入，爆发性的机会财少。不宜重仓投机。');
  else if (caiCang && !caiTou) push('财运', '优势', '财星藏而不透——钱不外露，是「闷声积累」型，不是张扬型。');
  if (st === '身弱' && caiCang) push('财运', '劣势', '身弱而财藏，属于「财旺身弱」的苗头：钱可能进得来，但会耗神耗身，赚得越多越累。宜稳不宜贪。');
  if (st === '身旺' && caiTou) push('财运', '优势', '身旺而财星透干——这是「能担财」的结构，财来了接得住，正财偏财都能转化。');
  if (st === '身旺' && !caiCang) push('财运', '劣势', '身旺而无财星，赚钱要靠主动去找，不会自己送上门；也忌把力气花在无回报的事上。');
  if (st === '身旺' && F.group.比劫.tou) push('财运', '劣势', '身旺比劫再透，钱容易「左手进右手出」，合伙与借贷要格外留字据。');
  if (group.比劫.tou) push('财运', '劣势', '比劫透干主分财：借钱给朋友、合伙、被亲友拖累，是这盘最要防的破财口子。');
  const caiWhere = [];
  for (let i = 0; i < 4; i++) if ((p[i].cgss || []).some((x) => WX_OF_SS[x] === '财才') || (p[i].ss && WX_OF_SS[p[i].ss] === '财才')) caiWhere.push(POS[i]);
  push('财运', '建议', caiCang && !caiTou
    ? `你的财都藏在${[...new Set(caiWhere)].join('、')}里，不透——属于「闷声积累」型，赚钱靠时间和复利，不适合追热点、上杠杆。`
    : `你的财星${caiTou ? '透在天干' : '有根'}，机会来了看得见也抓得住，但${F.st === '身弱' ? '身弱担财吃力，见好就收比贪多更划算' : '身旺能担财，敢投但要设止损线'}。`);

  // ── 婚姻 ────────────────────────────────────────────────
  const spouseSS = male ? '财' : '官';
  const spouseHas = male ? F.group.财才.cang : F.group.官杀.cang;
  const spouseTou = male ? F.group.财才.tou : F.group.官杀.tou;
  push('婚姻', '优势', `配偶宫在日支「${dayZhi}」，内藏${dayZhiSS.length ? dayZhiSS.map((x) => SS_PLAIN[x] || x).join('、') : '（无藏干）'}。`);
  if (!spouseHas) push('婚姻', '劣势', `${male ? '财星（妻星）' : '官星（夫星）'}原局不显，感情上属于「需要主动经营」的类型，缘分不会自动找上门。`);
  else if (!spouseTou) push('婚姻', '劣势', `${male ? '妻星' : '夫星'}藏而透不出，说明感情上偏内敛、慢热，初期不容易让关系明朗化。`);
  const chong = F.dayRel.filter((r) => /冲/.test(r.kind || ''));
  const xing = F.dayRel.filter((r) => /刑/.test(r.kind || ''));
  if (chong.length) push('婚姻', '劣势', `配偶宫逢冲（${chong.map((x) => x.pair).join('、')}），感情容易出现「拉扯、反复、聚少离多」的节奏，重大决定宜缓不宜急。`);
  if (xing.length) push('婚姻', '劣势', `配偶宫逢刑（${xing.map((x) => x.pair).join('、')}），相处上易有磨擦与棱角，需要双方都有退让的意识。`);
  if (chong.length || xing.length) {
    const what = [...new Set([...chong.map((r) => `冲「${r.pair}」`), ...xing.map((r) => `刑「${r.pair}」`)])].join('、');
    push('婚姻', '建议', `你的配偶宫（日支${dayZhi}）被${what}——感情上「慢就是快」：忌在情绪最上头时做长期承诺，重大决定放一周再定。`);
  } else {
    push('婚姻', '建议', `配偶宫（日支${dayZhi}）清朗无冲刑，感情上不需要太急，遇到合得来的再定，比勉强将就稳得多。`);
  }

  // ── 健康 ────────────────────────────────────────────────
  if (missing.length) {
    push('健康', '劣势', `五行缺${missing.join('、')}——对应${missing.map((k) => ZANGFU[k]).join('；')}，这几处是先天偏弱、需要主动养护的方向。`);
  }
  if (strongWx.length) {
    push('健康', '劣势', `${strongWx.join('、')}偏旺（${strongWx.map((k) => `${k}${wx[k]}`).join('、')}），${strongWx.map((k) => ZANGFU[k]).join('；')}这端容易过载，注意别长期透支。`);
  }
  const xingItems = F.rel.filter((r) => /刑/.test(r.kind || ''));
  if (xingItems.length) {
    push('健康', '劣势', `原局带「${[...new Set(xingItems.map((r) => r.pair))].join('、')}」这套刑——这类刑的特点是「说不清的小毛病反复」，也容易有意外磕碰，定期体检比临时求医划算。`);
  }
  push('健康', '建议', `日常向${missing.length ? missing.map((k) => XI_DIR[k]).join('、') : '喜用方位'}方向活动、多接触${missing.length ? missing.map((k) => XI_COLOR[k]).join('、') : '喜用颜色'}，作息规律，别靠意志力硬扛。`);

  // ── 整体 ────────────────────────────────────────────────
  const mer = [];
  if (st === '身旺') {
    mer.push('日主偏旺，底气足、抗压强，做事有冲劲，不怕硬仗。');
    mer.push('身旺能任财官，只要行运到位，是能担起资源与责任的底子。');
    if (group.食伤.cang) mer.push('身旺而有食伤出口：才华能落地成作品或业绩，这是「靠真本事吃饭」的底子，不是靠关系。');
    if (group.财才.cang) mer.push('身旺而有财可任：钱来了接得住，不会因财生灾——这是能积累的结构。');
  } else {
    mer.push('日主偏弱，回头看看你走过的路：多半是「想得多、扛得多、累得早」，但也是这份敏感让你比旁人更早看清人和事的底色。');
    mer.push('身弱的好处是「不硬碰」——你比身旺的人更懂得借力、更听得进话，走对了靠山与平台，反而走得稳。');
  }
  const xiIsYin = fortune && fortune.ok && fortune.喜用.some((x) => WX_OF_SS[x] === '印卩');
  if (group.印卩.cang && xiIsYin) mer.push('命中有印且印为喜：长辈、师长、平台、专业资格是你的真贵人，该借力时要开口。');

  if (group.官杀.cang) {
    const gsAt = [];
    for (let i = 0; i < 4; i++) if ((p[i].cgss || []).some((x) => WX_OF_SS[x] === '官杀')) gsAt.push(POS[i]);
    mer.push(`官杀${group.官杀.tou ? '透干又' : ''}藏在地支（${[...new Set(gsAt)].join('、')}）——你天生背着一份责任感，容易被「应该」两个字绑住。`);
  }
  if (!group.食伤.cang) mer.push('缺食伤这一点要说透：不是没才华，而是「把才华说出来、做出来」的通道窄。你需要刻意练习表达与输出。');
  if (F.group.比劫.tou) mer.push('比劫透干，同辈缘旺，但也是分财、争位之源——朋友是资源，也可能是破口。');
  out.overall = { 优势: mer.slice(0, 5) };

  const weak = [];
  if (st === '身弱') weak.push('身弱是这盘最根本的一条：担财官的能力有限，硬拼会伤身，宜守势、宜借力。');
  if (missing.length) weak.push(`五行缺${missing.join('、')}，${missing.map((k) => WX_NAME[k]).join('、')}这条线在命局里没有支援，遇到需要它的场景会明显吃力。`);
  if (F.group.官杀.cang && st === '身弱') weak.push('身弱而官杀重：容易被责任、上级、规则推着走，自主空间受挤压。');
  if (F.group.比劫.tou) weak.push('比劫透而不制：钱财与人情容易纠缠，破财多半不出在「亏」，而出在「借」和「合」。');
  if (!group.食伤.cang) weak.push('无食伤：才华外化不足，容易「肚里有货倒不出」，也容易被低估。');
  if (st === '身旺' && group.食伤.cang) weak.push('身旺而食伤有力：才华外放是优势，但容易恃才傲物、说话直、不服管，人际上会吃暗亏。');
  if (st === '身旺' && !missing.includes('火') && !group.官杀.tou) weak.push('官杀不显或藏而不透：约束力偏弱，容易靠性情做事，缺少外部规则帮你踩刹车。');
  if (st === '身旺' && group.印卩.cang && !xiIsYin) weak.push('印为忌而当令：靠山虽有，但依赖过度会变成拖累；思想上的包袱常比行动的阻力更大，容易想太多、抱着旧经验不肯破局。');
  out.overall.劣势 = weak.slice(0, 5);

  // 整体建议（结合喜用 + 大运走势）
  const adv = [];
  if (fortune && fortune.ok) {
    const toWx = (arr) => [...new Set(arr.map((x) => WX_OF_SS[x]).filter(Boolean))];
    const xiW = toWx(fortune.喜用), jiW = toWx(fortune.忌用);
    const plainXi = { 比劫:'靠自己和同辈', 印卩:'靠平台、师长、学识', 食伤:'靠表达、技术、作品', 财才:'靠经营、务实、市场', 官杀:'靠责任、职位、规矩' };
    const plainJi = { 比劫:'忌与人争、忌合伙不清', 印卩:'忌依赖过度、忌拖', 食伤:'忌过度外耗、忌嘴快', 财才:'忌贪多、忌杠杆', 官杀:'忌硬扛、忌越级' };
    adv.push(F.st === '身旺'
      ? `你是「身旺」的底子，关键不是补，而是「泄与耗」要找对出口。喜${xiW.join('、')}（${xiW.map((k) => plainXi[k]).join('；')}），忌${jiW.join('、')}（${jiW.map((k) => plainJi[k]).join('；')}）。说得直白些：你有力气，但要找对地方使，闷着会内耗，乱使会惹事。`
      : `你是「身弱」的底子，关键不是冲，而是「扶与借」。喜${xiW.join('、')}（${xiW.map((k) => plainXi[k]).join('；')}），忌${jiW.join('、')}（${jiW.map((k) => plainJi[k]).join('；')}）。说得直白些：你适合借力、借平台、借专业，不适合赤手空拳硬拼。`);
    const good = fortune.dayun.filter((d) => d.level === '吉');
    const bad = fortune.dayun.filter((d) => d.level === '凶');
    const inLife = (d) => {
      const a = parseInt(String(d.range).split('-')[0], 10);
      return Number.isFinite(a) && a >= 15 && a <= 85;   // 只谈 15–85 岁的人生主区间
    };
    const goodL = good.filter(inLife), badL = bad.filter(inLife);
    if (goodL.length) adv.push(`较顺的运段：${goodL.map((d) => d.range).join('、')}——这些阶段适合进取、扩张、做决定。`);
    if (badL.length) adv.push(`需守的运段：${badL.map((d) => d.range).join('、')}——这些阶段把重心放在「稳住、蓄力、别犯错」上，比求胜更重要。`);
  }
  if (fortune && fortune.ok) {
    // 按日主实际五行推十神→五行的对应（不是写死的表）
    const SHENG = { 木:'火', 火:'土', 土:'金', 金:'水', 水:'木' };  // 我生
    const KE = { 木:'土', 土:'水', 水:'火', 火:'金', 金:'木' };      // 我克
    const BEI_SHENG = { 火:'木', 土:'火', 金:'土', 水:'金', 木:'水' }; // 生我
    const BEI_KE = { 土:'木', 水:'土', 火:'水', 金:'火', 木:'金' };    // 克我
    const W = WX_GAN[dayGan];
    const SLOT = { 比劫:W, 印卩:BEI_SHENG[W], 食伤:SHENG[W], 财才:KE[W], 官杀:BEI_KE[W] };
    const toWx = (arr) => [...new Set(arr.map((x) => WX_OF_SS[x]).filter(Boolean))];
    const xiW = toWx(fortune.喜用);
    const dirs = xiW.map((k) => `${XI_DIR[SLOT[k]] || ''}（${k}）`).filter((x) => !x.startsWith('（'));
    const trades = xiW.flatMap((k) => (XI_TRADE[SLOT[k]] || '').split('、')).filter(Boolean);
    if (dirs.length) adv.push(`方位上，宜亲近${dirs.join('、')}；颜色可多用${xiW.map((k) => XI_COLOR[SLOT[k]]).filter(Boolean).join('、')}。`);
    if (trades.length) adv.push(`行业上，这盘与「${[...new Set(trades)].slice(0, 8).join('、')}」这类属性更合拍。`);
  }
  adv.push(F.st === '身旺'
    ? '最后一句实在话：命理讲的「倾向和节奏」，不是判决。你是身旺的底子，最怕的不是没机会，而是「有力气没处使」或「使错了地方」——所以关键动作是选对赛道、把才华做成作品、把锋芒收进专业里。'
    : '最后一句实在话：命理讲的「倾向和节奏」，不是判决。你是身弱的底子，最怕的不是运气差，而是「什么都自己扛」——所以关键动作是找靠山、练专业、稳着来，别硬拼。');
  // 结尾三件事：按本盘定制，不写通用句
  const trio = [];
  if (st === '身旺') trio.push('把力气花在对的赛道上，别窝着内耗');
  else trio.push('找靠山、练专业，别什么都自己扛');
  const xiSet = new Set((fortune.喜用 || []).map((x) => WX_OF_SS[x]));
  if (xiSet && !xiSet.has('比劫')) trio.push('合伙与借贷一律留字据');
  else if (xiSet && !xiSet.has('财才')) trio.push('别贪多、别上杠杆');
  if (missing.length) trio.push(`补${missing.join('、')}（作息、方位、调养都要照顾）`);
  else if (strongWx.length) trio.push(`别让${strongWx.join('、')}那头长期过载`);
  adv.push(`落到你身上最要紧的三件事：${trio.join('；')}。这三件做到了，比任何开运物都管用。`);
  out.overall.建议 = adv;

  return out;
}
