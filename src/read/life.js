// src/read/life.js —— 世俗断语（贴近生活的解读）
//
// 与 analysis.js 的分工：
//   analysis.js 谈「事业格局、财路、健康方向」——偏结构
//   life.js     谈「跟爸妈好不好、书读得怎样、异性缘、哪一年会发生什么事」——偏日子
//
// 依据：朱鹊桥六亲/神煞体系 + 子平精粹论六亲（内部 provMeta 留痕，展示层不出现书名页码）
// 铁律：纯函数；只用命盘事实；无对应事实不写；不说绝对话（用「倾向/容易/偏」）

const WX_GAN = { 甲:'木',乙:'木',丙:'火',丁:'火',戊:'土',己:'土',庚:'金',辛:'金',壬:'水',癸:'水' };
const WX_ZHI = { 子:'水',丑:'土',寅:'木',卯:'木',辰:'土',巳:'火',午:'火',未:'土',申:'金',酉:'金',戌:'土',亥:'水' };
const WX_OF_SS = { 比肩:'比劫', 劫财:'比劫', 正印:'印卩', 偏印:'印卩',
  食神:'食伤', 伤官:'食伤', 正财:'财才', 偏财:'财才', 正官:'官杀', 七杀:'官杀' };

const SHEN_SHA_PLAIN = {
  詞館:'词馆：文笔好，读书吃得了这碗饭', 词馆:'词馆：文笔好，读书吃得了这碗饭',
  文昌:'文昌：考试运不错，学东西快',
  學堂:'学堂：有读书的底子', 学堂:'学堂：有读书的底子',
  桃花:'桃花：异性缘旺，也容易惹感情是非',
  八專日:'八专日：感情上容易多情、界限感偏弱', 八专日:'八专日：感情上容易多情、界限感偏弱',
  華蓋:'华盖：性子清高，爱独处，对玄学/艺术有兴趣', 华盖:'华盖：性子清高，爱独处，对玄学/艺术有兴趣',
  驛馬:'驿马：注定要动，离乡发展的机会大', 驿马:'驿马：注定要动，离乡发展的机会大',
  祿神:'禄神：能自立，不靠祖上', 禄神:'禄神：能自立，不靠祖上',
  羊刃:'羊刃：性子刚，不服软', 羊刃:'羊刃：性子刚，不服软',
  天乙貴人:'天乙贵人：关键时刻有人拉一把', 天乙贵人:'天乙贵人：关键时刻有人拉一把',
  國印貴人:'国印贵人：适合体制内、拿印把子', 国印贵人:'国印贵人：适合体制内、拿印把子',
  空亡:'空亡：有些事努力了也容易落空，看开些',
  紅艷煞:'红艳煞：异性缘特别好，容易招来暧昧，也容易惹上说不清的感情事', 红艳煞:'红艳煞：异性缘特别好，容易招来暧昧，也容易惹上说不清的感情事',
  紅鸞:'红鸾：管喜事的星，走到它容易结婚、办喜酒', 红鸾:'红鸾：管喜事的星，走到它容易结婚、办喜酒',
  天喜:'天喜：也是喜事星，容易添丁、有值得庆祝的事',
  寡宿:'寡宿：骨子里喜欢独处，感情里容易「人在心不在」，要多主动',
  孤辰:'孤辰：性子上有点孤，不太爱凑热闹，找对象靠缘分也靠介绍',
  十靈日:'十灵日：脑子灵、直觉准，对玄学、宗教、心理这类东西天生有感觉', 十灵日:'十灵日：脑子灵、直觉准，对玄学、宗教、心理这类东西天生有感觉',
  金輿:'金舆：有车马之福，另一半的条件通常不差', 金舆:'金舆：有车马之福，另一半的条件通常不差',
  福星貴人:'福星贵人：有福气，遇到坎儿多能逢凶化吉', 福星贵人:'福星贵人：有福气，遇到坎儿多能逢凶化吉',
  太極貴人:'太极贵人：逢难有人帮，且对命理、宗教、哲学有天然兴趣', 太极贵人:'太极贵人：逢难有人帮，且对命理、宗教、哲学有天然兴趣',
  德秀貴人:'德秀贵人：品性端正、有才气，容易被人信任', 德秀贵人:'德秀贵人：品性端正、有才气，容易被人信任',
  喪門:'丧门：要留意长辈的身体，尤其对应的年份',
  將星:'将星：有领导欲，压得住场',
  魁罡:'魁罡：性子硬、有魄力，但脾气冲，婚姻上要多忍',
  天德合:'天德合：遇事多能化解，人缘也不错',
  月德合:'月德合：同上，多一分和顺',
  紅鸞天喜:'红鸾天喜：喜事星，容易结婚或添丁',
};

function ssOf(dayGan, target) {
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

const XI_GROUP = (fortune) => (fortune && fortune.ok ? new Set(fortune.喜用.map((x) => WX_OF_SS[x])) : null);

/**
 * 生成世俗解读。
 * @param {object} chart
 * @param {object} strength
 * @param {object} fortune
 */
export function lifeReading(chart, strength, fortune) {
  const p = chart.pillars || [];
  if (p.length < 4) return null;
  const dayGan = p[2].gan;
  const st = strength && strength.ok ? (String(strength.verdict).startsWith('身旺') ? '身旺' : '身弱') : null;
  const male = (chart.input && chart.input.sex) === 'male';
  const xi = XI_GROUP(fortune);

  // 十神分布
  const tou = [], cang = [];
  for (const x of p) { if (x.ss && x.ss !== '元男' && x.ss !== '元女') tou.push(x.ss); for (const s of x.cgss || []) cang.push(s); }
  const count = (g) => [...tou, ...cang].filter((s) => WX_OF_SS[s] === g).length;
  const isTou = (g) => tou.some((s) => WX_OF_SS[s] === g);
  const isXi = (g) => (xi ? xi.has(g) : null);

  const rel = ((chart.reading && chart.reading.zqRelations) || {}).items || [];
  const hitPos = (i) => rel.filter((r) => (r.positions || []).includes(i));
  const POS = ['年柱', '月柱', '日柱', '时柱'];
  const shensha = (i) => (p[i] && p[i].shensha) || [];
  /** 第 i 柱天干的十神（已排除元男/元女） */
  const piList = (i) => (p[i] && p[i].ss && p[i].ss !== '元男' && p[i].ss !== '元女') ? [p[i].ss] : [];
  /** 第 i 柱藏干的十神 */
  const cangList = (i) => (p[i] && p[i].cgss) || [];

  const ssList = [...shensha(0), ...shensha(1), ...shensha(2), ...shensha(3)];

  const out = { sections: [] };
  const sec = (title, items) => { if (items.length) out.sections.push({ title, items }); };

  // ── 一、跟父母的缘分 ──────────────────────────────────────
  // 每条都锚定到：哪个宫位、哪颗具体的星、干了什么
  {
    const items = [];
    const yinList = piList(1).concat(cangList(1)).filter((x) => WX_OF_SS[x] === '印卩');
    const caiList = piList(0).concat(cangList(0)).filter((x) => WX_OF_SS[x] === '财才');
    const yinXi = isXi('印卩'), caiXi = isXi('财才');
    const yinWhere = [];
    for (let i = 0; i < 4; i++) {
      if ((p[i].ss && WX_OF_SS[p[i].ss] === '印卩') || (p[i].cgss || []).some((x) => WX_OF_SS[x] === '印卩')) yinWhere.push(POS[i]);
    }
    const caiWhere = [];
    for (let i = 0; i < 4; i++) {
      if ((p[i].ss && WX_OF_SS[p[i].ss] === '财才') || (p[i].cgss || []).some((x) => WX_OF_SS[x] === '财才')) caiWhere.push(POS[i]);
    }
    // 母（印）
    if (yinWhere.length) {
      items.push(`你的印星（代表母亲、也代表庇护你的长辈）落在${[...new Set(yinWhere)].join('、')}。`
        + (yinXi === true
          ? '它是你的喜用——妈妈这边对你是真有帮衬的，遇事可以开口，不要硬撑。'
          : yinXi === false
            ? '它是你的忌神——妈妈这边的关心容易变成你的压力，不是不好，是「管的方式」让你不自在，温和地拉开一点距离反而更亲。'
            : ''));
    } else {
      items.push('你的印星不显（天干不透、四支藏干里也没有），意味着「长辈庇护」这份资源天生偏薄，很多事得自己起头，别指望有人替你铺路。');
    }
    // 父（财）
    if (caiWhere.length) {
      items.push(`财星（代表父亲、也代表现实层面的资源）落在${[...new Set(caiWhere)].join('、')}。`
        + (caiXi === true
          ? '它是你的喜用——爸爸这边对你的事业和现实层面有助力，该请教的时候别客气。'
          : caiXi === false
            ? '它是你的忌神——跟爸爸在「钱和现实」的观念上容易拧，谈钱容易伤感情，尽量别把两件事混在一起谈。'
            : ''));
    } else {
      items.push('你的财星不显，跟父亲在现实层面的交流偏少，父子之间更多是「各过各的」，需要主动创造沟通机会。');
    }
    const yueRel = hitPos(1).filter((r) => /冲|刑|破/.test(r.kind || ''));
    if (yueRel.length) items.push(`月柱（父母宫）逢${yueRel.map((r) => `${r.kind}${r.pair ? '「' + r.pair + '」' : ''}`).join('、')}——早年和父母聚少离多，或很早就离家自己闯。这不是感情不好，是「缘的形式」比较淡。`);
    const nianRel = hitPos(0).filter((r) => /冲|刑/.test(r.kind || ''));
    if (nianRel.length) items.push(`年柱（祖辈宫）逢${nianRel.map((r) => `${r.kind}「${r.pair}」`).join('、')}——祖辈那边能给你的实际支持有限，家底要靠自己挣。`);
    sec('跟父母的缘分', items);
  }

  // ── 二、兄弟姐妹 / 同辈 ─────────────────────────────────
  {
    const items = [];
    const where = [];
    let n = 0;
    for (let i = 0; i < 4; i++) {
      const has = (p[i].ss && WX_OF_SS[p[i].ss] === '比劫') || (p[i].cgss || []).some((x) => WX_OF_SS[x] === '比劫');
      if (has) { where.push(POS[i]); n++; }
    }
    const nCnt = [...tou, ...cang].filter((x) => WX_OF_SS[x] === '比劫').length;
    if (nCnt >= 3) items.push(`比劫星在命里出现 ${nCnt} 处（落在${[...new Set(where)].join('、')}），同辈缘分重：兄弟姐妹或朋友多、热闹，但也容易在「钱和机会」上起摩擦。`);
    else if (nCnt >= 1) items.push(`比劫星有 ${nCnt} 处（落在${[...new Set(where)].join('、')}），同辈里有人能搭把手，但能帮多少要看运。`);
    else items.push('比劫星不显，同辈助力有限，很多事要自己拿主意。');
    if (isXi('比劫') === true) items.push('比劫是你的喜用——朋友、同行、伙伴是你的资源，适合借圈子成事。');
    else if (isXi('比劫') === false) items.push('比劫是你的忌神——朋友归朋友，钱要分清，合伙、借贷、担保这三件事尤其要留字据。');
    sec('兄弟姐妹与同辈', items);
  }

  // ── 三、读书这件事 ─────────────────────────────────────
  {
    const items = [];
    const wen = ssList.filter((x) => /詞館|词馆|文昌|學堂|学堂/.test(x));
    if (wen.length) items.push(`命带${[...new Set(wen)].join('、')}——读书这件事你是有底子的，学东西不慢，文笔或考试运一般不吃亏。`);
    // 印星位置（学业根基）
    const yinAt = [];
    for (let i = 0; i < 4; i++) {
      if ((p[i].ss && WX_OF_SS[p[i].ss] === '印卩') || (p[i].cgss || []).some((x) => WX_OF_SS[x] === '印卩')) yinAt.push(POS[i]);
    }
    if (yinAt.length) {
      items.push(isXi('印卩') === true
        ? `印星落在${[...new Set(yinAt)].join('、')}且为喜用——靠读书、考试、拿证这条路对你特别划算，学历是你的硬通货。`
        : `印星落在${[...new Set(yinAt)].join('、')}但为忌神——书不是读不进去，而是「读太多反而容易想多做少」，学到能用的程度就要下场练。`);
    } else {
      items.push('印星不显，正规学历这条路不是你的强项，靠的是自学和实战积累，别跟人比文凭，比作品。');
    }
    const shiN = [...tou, ...cang].filter((x) => WX_OF_SS[x] === '食伤').length;
    if (shiN >= 2) items.push(`食伤有 ${shiN} 处，脑子活、表达好，是「会想也会说」的类型，临场发挥不吃亏。`);
    else if (shiN === 1) items.push('食伤只有 1 处，表达能力中等——想得比说得多，写下来会比讲出来更清楚。');
    else items.push('食伤不显，临场发挥和口头表达是短板，但这也意味着你能沉得住，靠的是死磕不是小聪明。');
    if (st === '身旺') items.push('身旺的人读书有劲，但要防「学得杂、不精」，选一个方向深挖比样样都碰更有用。');
    else if (st === '身弱') items.push('身弱的人读书容易累，注意节奏，别熬夜硬撑，效率比时长更重要。');
    sec('读书与学历', items);
  }

  // ── 四、感情、桃花、婚姻 ────────────────────────────────
  {
    const items = [];
    const spouseG = male ? '财才' : '官杀';
    const shenName = male ? '财星（妻星）' : '官星（夫星）';
    const where = [];
    let nSpouse = 0;
    for (let i = 0; i < 4; i++) {
      if ((p[i].ss && WX_OF_SS[p[i].ss] === spouseG) || (p[i].cgss || []).some((x) => WX_OF_SS[x] === spouseG)) where.push(POS[i]);
    }
    nSpouse = [...tou, ...cang].filter((x) => WX_OF_SS[x] === spouseG).length;
    const touSpouse = (p[0].ss && WX_OF_SS[p[0].ss] === spouseG) || (p[1].ss && WX_OF_SS[p[1].ss] === spouseG) || (p[3].ss && WX_OF_SS[p[3].ss] === spouseG);
    if (nSpouse === 0) items.push(`${shenName}原局完全不显（四个天干、四支藏干里都没有）——感情上属于「不会自己送上门」的类型，得主动去认识人，坐着等是等不来的。`);
    else items.push(`${shenName}在命里共有 ${nSpouse} 处，落在${[...new Set(where)].join('、')}${touSpouse ? '，且透在天干' : '，但都藏在地支'}——${touSpouse ? '感情上比较主动、也容易被看见，缘分来得直接。' : '感情上偏内敛、慢热，初期不容易让关系明朗化，你自己得推一把。'}`);
    if (male && nSpouse >= 3) items.push('男命财星多，容易同时被几个方向吸引，早点把心定下来对自己更有利。');
    if (!male && nSpouse >= 2) items.push('女命官星多，追求者不会少，但容易遇上「选择困难」，也容易碰到已经被人占着的对象。');
    const th = ssList.filter((x) => x === '桃花').length;
    if (th) items.push(`命带桃花 ${th} 处：异性缘旺，气场招人喜欢，但也要注意「桃花劫」——感情上的是非多半从这里来。`);
    if (ssList.some((x) => /八專日|八专日/.test(x))) items.push('日柱是八专日，感情上容易多情、界限感偏弱，婚前的暧昧要处理好，不然会变成婚后的麻烦。');
    if (ssList.some((x) => /紅艷煞|红艳煞/.test(x))) items.push('命带红艳煞，异性缘特别好，但也容易招来「说不清」的感情事，择人要看清人品。');
    if (ssList.some((x) => /寡宿|孤辰/.test(x))) items.push('命带寡宿/孤辰，骨子里喜欢独处，感情里容易「人在心不在」——不是不在乎，是不太会表达，要多主动开口。');
    const dayRel2 = hitPos(2);
    const chong = dayRel2.filter((r) => /冲/.test(r.kind));
    if (chong.length) items.push(`配偶宫（日支「${p[2].zhi}」）逢冲${chong.map((r) => '「' + r.pair + '」').join('、')}——感情路会经历一次明显的「推翻重来」，可能是分手、异地，或结婚后聚少离多。`);
    const he = dayRel2.filter((r) => /合/.test(r.kind) && !/暗合/.test(r.kind));
    if (he.length) items.push(`日支与${he.map((r) => '「' + r.pair.split('').find((c) => c !== p[2].zhi) + '」').join('、')}相合——人缘不错，容易被介绍、被牵线，正缘多半通过熟人圈来。`);
    if (dayRel2.some((r) => /暗合/.test(r.kind))) items.push(`日支有暗合（${dayRel2.filter((r) => /暗合/.test(r.kind)).map((r) => r.pair).join('、')}）——容易出现「不公开的关系」或暧昧，处理不好会变成麻烦。`);
    if (fortune && fortune.ok) {
      const hits = fortune.liunian.filter((l) => [l.干十神, l.支十神].some((x) => WX_OF_SS[x] === spouseG));
      const spouseXi = isXi(spouseG);
      if (hits.length) {
        const yrs = hits.slice(0, 4).map((l) => l.year).join('、');
        items.push(spouseXi === true
          ? `未来十年里 ${yrs} 这几年配偶星到位，且配偶星是你的喜用——是感情上容易有实质进展（恋爱、见家长、结婚）的年份，可以重点把握。`
          : spouseXi === false
            ? `未来十年里 ${yrs} 这几年配偶星到位，但配偶星是你的忌神——缘分是有的，不过多半伴随现实压力（彩礼、房贷、家庭阻力），别只看感情热度就冲，条件谈清楚再进一步。`
            : `未来十年里 ${yrs} 这几年配偶星到位，感情上容易有实质进展。`);
      } else {
        items.push('未来十年配偶星都不算旺，感情上以「稳」为主，不宜为了结婚而结婚。');
      }
    }
    sec('感情与婚姻', items);
  }

  // ── 四b、性格（日主 + 最旺十神 + 旺弱）──────────────────
  {
    const items = [];
    const WX_TRAIT = {
      木: '心软、想法多、有点固执',
      火: '性子急、热情、爱表现、坐不住',
      土: '稳、厚道、慢热、认死理',
      金: '讲义气、有原则、说话直、不太会拐弯',
      水: '脑子活、能变通、藏得住事、也容易想多',
    };
    const DAY_WX = WX_GAN[dayGan];
    items.push(`你是${dayGan}${DAY_WX}日出生，底色是：${WX_TRAIT[DAY_WX] || ''}。`);
    const cnt = { 比劫: 0, 印卩: 0, 食伤: 0, 财才: 0, 官杀: 0 };
    for (const x of [...tou, ...cang]) { const g = WX_OF_SS[x]; if (g) cnt[g]++; }
    const top = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0];
    const TRAIT = {
      比劫: '要强、不服输、靠自己也靠朋友，但容易跟人较劲',
      印卩: '正派、心善、求知欲强、想得深，但容易依赖、慢半拍',
      食伤: '聪明、会表达、有想法、爱自由，但不服管、容易急躁',
      财才: '务实、会算账、看重实际回报，但容易钻钱眼、太现实',
      官杀: '有责任心、守规矩、能扛事，但压力感重、放不开',
    };
    if (top && top[1] >= 2) items.push(`身上最重的是「${top[0]}」这条线：${TRAIT[top[0]]}。`);
    if (st === '身旺') items.push('底子偏旺，你的问题是「力气太足」，容易冲、容易硬碰，学会收着点反而更好走。');
    else if (st === '身弱') items.push('底子偏弱，你的问题是「力气不够」，容易累、容易想多，很多事要借力，别硬扛。');
    const heHua = (rel || []).filter((r) => /合/.test(r.kind || '') && !/暗合/.test(r.kind));
    if (heHua.length >= 3) items.push(`命里合局偏多（${heHua.length} 处），人缘是好的，但「牵扯也多」，做事容易被人情拖着走，学会说不。`);
    sec('你的性格底色', items);
  }

  // ── 四c、子女 ────────────────────────────────────────────
  {
    const items = [];
    const childG = male ? '官杀' : '食伤';
    const n = [...tou, ...cang].filter((x) => WX_OF_SS[x] === childG).length;
    const shiAt = [];
    for (let i = 0; i < 4; i++) {
      if ((p[i].ss && WX_OF_SS[p[i].ss] === childG) || (p[i].cgss || []).some((x) => WX_OF_SS[x] === childG)) shiAt.push(POS[i]);
    }
    if (n === 0) items.push(`子女星（${male ? '官杀' : '食伤'}）原局不显，子女缘分偏晚或偏淡，不必强求早，顺其自然。`);
    else items.push(`子女星有 ${n} 处（落在${[...new Set(shiAt)].join('、')}）${shiAt.includes('时柱') ? '，时柱也见——和子女缘分不浅，晚年孩子是依靠。' : '，但时柱不见，孩子长大后多半在外发展，不在身边。'}`);
    const shiRel = hitPos(3).filter((r) => /冲|刑/.test(r.kind || ''));
    if (shiRel.length) items.push(`时柱（子女宫）逢${shiRel.map((r) => r.kind + '「' + r.pair + '」').join('、')}——孩子的事上操心会多一些，也提醒你：孩子有孩子的路，别替他做太多决定。`);
    if (isXi(childG) === true) items.push('子女星是你的喜用——孩子会给你带来助力，这也是你的福气。');
    else if (isXi(childG) === false) items.push('子女星是你的忌神——孩子会给你带来责任与消耗，量力而行，不必为了「应该」而生。');
    sec('子女与晚年', items);
  }

  // ── 五、哪一年会发生什么事 ──────────────────────────────
  {
    const items = [];
    if (fortune && fortune.ok) {
      const EVT = {
        正印: '学习、考证、搬家、长辈的事', 偏印: '学新东西、换思路、看医生',
        正财: '收入结构变化、谈钱、置产', 偏财: '偏财机会、投资、应酬变多',
        正官: '工作变动、升职、责任加重', 七杀: '压力、竞争、被逼着成长',
        食神: '轻松、有口福、添喜', 伤官: '说话要小心、容易起争执、也可能换工作',
        比肩: '朋友、同行带来机会或竞争', 劫财: '破财风险、替人担事',
      };
      const CN_MONTH = { 正:1, 二:2, 三:3, 四:4, 五:5, 六:6, 七:7, 八:8, 九:9, 十:10, 冬:11, 腊:12 };
      for (const l of fortune.liunian) {
        const evs = [];
        if (!male && (WX_OF_SS[l.支十神] === '官杀')) evs.push('感情上有实质进展');
        if (WX_OF_SS[l.支十神] === '财才') evs.push('钱的事要动');
        if (WX_OF_SS[l.支十神] === '印卩') evs.push('长辈/学习/搬迁');
        if (WX_OF_SS[l.干十神] === '官杀') evs.push('工作有变动');
        if (WX_OF_SS[l.干十神] === '食伤') evs.push('容易因话起争执');
        // 冲日支 → 感情/住处变动
        const z = l.gz[1];
        const dayZhi = p[2].zhi;
        const CHONG = { 子:'午',午:'子',丑:'未',未:'丑',寅:'申',申:'寅',卯:'酉',酉:'卯',辰:'戌',戌:'辰',巳:'亥',亥:'巳' };
        if (CHONG[z] === dayZhi) evs.push('住处或感情状态容易变动');
        if (CHONG[z] === p[1].zhi) evs.push('工作环境或公司有调整');
        const uniq = [...new Set(evs)];
        if (uniq.length) items.push(`${l.year} 年（${l.gz}，${l.level}）——${uniq.join('；')}。`);
      }
      if (!items.length) items.push('未来十年没有特别集中的大变动，属于可以安心打基础的阶段。');
      items.push('说明：这里是「容易发生的方向」，不是「一定发生的事」。同一个年份，各人的选择不同，结果就不同。');
    }
    sec('哪一年容易发生什么', items);
  }

  // ── 六、命中自带的特点（世俗角度，标出落在哪一柱）──────────
  {
    const ORDER = ['桃花','紅艷煞','红艳煞','八專日','八专日','紅鸞','红鸾','天喜','寡宿','孤辰',
                   '羊刃','魁罡','將星','十靈日','十灵日','詞館','词馆','文昌','學堂','学堂',
                   '驛馬','驿马','華蓋','华盖','祿神','禄神','天乙貴人','天乙贵人','太極貴人','太极贵人',
                   '福星貴人','福星贵人','國印貴人','国印贵人','德秀貴人','德秀贵人','金輿','金舆',
                   '天德合','月德合','空亡','喪門','丧门'];
    // 收集：每个神煞出现在哪些柱
    const at = new Map();
    for (let i = 0; i < 4; i++) for (const x of shensha(i)) {
      if (!at.has(x)) at.set(x, []);
      if (!at.get(x).includes(POS[i])) at.get(x).push(POS[i]);
    }
    const items = [];
    const used = new Set();
    const emit = (k) => {
      const txt = SHEN_SHA_PLAIN[k];
      if (!txt || used.has(txt)) return;
      used.add(txt);
      const [head, ...rest] = txt.split('：');
      const body = rest.join('：');
      let where = (at.get(k) || []).join('、');
      if (k === '空亡') where = '';    // 空亡每柱各一处，不逐一列
      if (k === '空亡') {
        const kw = (at.get(k) || []).join('、');
        items.push(`空亡（${kw}）：这几个位置上的事，努力了也容易落空——不是你不努力，是缘分薄，学会看开、及时止损。`);
      } else {
        items.push(where ? `${head}（${where}）：${body}` : `${head}：${body}`);
      }
    };
    for (const k of ORDER) if (at.has(k)) emit(k);
    for (const k of at.keys()) if (SHEN_SHA_PLAIN[k] && !used.has(SHEN_SHA_PLAIN[k])) emit(k);
    if (items.length) sec('你身上比较明显的特点', items);
  }

  return out;
}

export default lifeReading;
