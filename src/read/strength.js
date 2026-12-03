// src/read/strength.js —— 旺弱判定（朱鹊桥口径）
//
// 契约外扩展模块。原引擎无旺弱计算，本模块补此缺口。
// 规则来源：古籍录入工程（zhuqiao-intake），《子平命理初阶》P.25/P.37、《鹊桥命理【四】》P.37/P.39/P.58。
// 全部结论走 util/prov.js 的 prov(text,{rule,source,basis})，缺出处不进输出。
//
// 口径要点（朱鹊桥，与坊间通说有出入处已注明）：
//   ① 得令 = 月提「主气」为比星或劫星（不是看季节名称）
//   ② 得地 = 年/日/时三支「主气」中，自党占多数（只看主气，不看藏干加总）
//   ③ 得势 = 除日主外，天干自党达两粒以上
//   ④ 令/地/势得其二者身旺，失其二者身弱（《初阶》P.25 / 《【四】》P.24）
//   ⑤ 例外覆写（《【四】》P.58）：月提主气为【劫星】（劫财），且天干除日主外再见比或劫 → 身旺
//      注意：原文只言「劫星」，比肩秉令（建禄格）不套用本条，仍走三判准。
//      原书：「本造得令、失地、失勢，本該身弱，但凡劫星秉令，天干再透劫比者，應以身旺論。」
//      注意这是「覆写」，不是「补足一项」——触发后不再计得地/得势。
//   ⑥ 影响力次序：《【四】》P.25-26 / 《初阶》P.25
//      月提主气 > 日支主气 > 时支主气 > 年支主气 > 不透干的地支余气 > 虚浮天干
//   ⑦ 量级（《【一】》P.93 目视核实）：地支之力约大于天干三倍
//
// 已知边界（不臆断，输出时并列）：
//   · 《【四】》P.37 鉴定法只列 4 组旺弱组合，未列「得令+失地+得势」等 4 组；
//     本模块按 P.24 通则推出，并在 note 标明 derived。
//   · 原书未言三作用/三判准同时成立时的优先级 → 遇相持输出 ambiguous=true。

import { prov } from '../util/prov.js';

const ZI_DANG = new Set(['比肩', '劫财', '正印', '偏印']); // 自党：同我 + 生我
const YI_DANG = new Set(['食神', '伤官', '正财', '偏财', '正官', '七杀']); // 异党：我生 + 我克 + 克我

const RULE = {
  LING: 'ZQ-STRENGTH-01',
  DI: 'ZQ-STRENGTH-02',
  SHI: 'ZQ-STRENGTH-03',
  TOTAL: 'ZQ-STRENGTH-04',
  EXCEPT: 'ZQ-V4X-JIEBI-12',
  ORDER: 'ZQ-CJ-STRENGTH-05',
};
const SRC = {
  LING: { rule: RULE.LING, source: '朱鹊桥·子平命理初阶', basis: '得令＝月提主气为比/劫星 — 书P.25' },
  DI: { rule: RULE.DI, source: '朱鹊桥·子平命理初阶', basis: '得地＝年/日/时三支主气中自党占多数 — 书P.25' },
  SHI: { rule: RULE.SHI, source: '朱鹊桥·子平命理初阶', basis: '得势＝除日主外天干自党达两粒以上 — 书P.25' },
  TOTAL: { rule: RULE.TOTAL, source: '朱鹊桥·子平命理初阶', basis: '令/地/势得其二者身旺，失其二者身弱 — 书P.25' },
  EXCEPT: { rule: RULE.EXCEPT, source: '朱鹊桥·鹊桥命理【四】', basis: '劫/比秉令＋天干再透劫比→身旺（覆写三判准）— 书P.58' },
  ORDER: { rule: RULE.ORDER, source: '朱鹊桥·子平命理初阶', basis: '月提>日支>时支>年支>余气>虚浮天干 — 书P.25' },
};

/** 取某一柱地支的「主气」十神（藏干表第一个即主气） */
function mainQiSS(pillar) {
  const arr = pillar.cgss || [];
  return arr.length ? arr[0] : null;
}

/** 自党 / 异党 / 未知 */
function camp(ss) {
  if (ZI_DANG.has(ss)) return 'self';
  if (YI_DANG.has(ss)) return 'other';
  return null;
}

/**
 * 判定旺弱（朱鹊桥口径）。
 * @param {object} chart cast() 产出的命盘
 * @returns {object} 带 prov 的旺弱结论
 */
export function judgeStrength(chart) {
  const p = chart && chart.pillars;
  if (!Array.isArray(p) || p.length < 4) {
    return { ok: false, reason: '缺四柱，无法判旺弱' };
  }
  const [year, month, day, hour] = p;

  // ① 得令
  const monthMain = mainQiSS(month);
  const deLing = ZI_DANG.has(monthMain);

  // ② 得地：年/日/时三支主气
  const branchMains = [
    { pos: '年支', ss: mainQiSS(year) },
    { pos: '日支', ss: mainQiSS(day) },
    { pos: '时支', ss: mainQiSS(hour) },
  ];
  const selfN = branchMains.filter((b) => camp(b.ss) === 'self').length;
  const otherN = branchMains.filter((b) => camp(b.ss) === 'other').length;
  const deDi = selfN > otherN;
  // 1自2异 或 持平 → 原书未给判读（《【四】》P.37 只列 4 组合），标 ambiguous
  const diAmbiguous = selfN === otherN || (selfN === 1 && otherN === 2);

  // ③ 得势：天干除日主外
  const ganSS = [year.ss, month.ss, hour.ss].filter(Boolean);
  const ganSelf = ganSS.filter((x) => ZI_DANG.has(x)).length;
  const deShi = ganSelf >= 2;

  // ④ 三判准
  const hits = [deLing, deDi, deShi].filter(Boolean).length;
  const derivedCombo = hits >= 2; // 《【四】》P.37 未列的 4 组亦据此推出
  let verdict = derivedCombo ? '身旺' : '身弱';
  const notes = [];
  if (diAmbiguous) {
    notes.push('三支主气呈「1自2异」或「持平」，《【四】》P.37 未列此组合，得地判读存两说，已在 ambiguous 中标出');
  }

  // ⑤ 例外覆写 P.58
  // 原文字面：「凡【劫星】秉令，天干再透劫比者，應以身旺論」
  // 只限劫星（劫财）秉令 —— 比肩秉令（建禄格）仍走三判准，不套用本条（原书未言，不扩读）。
  const extraJieBi = ganSS.filter((x) => x === '比肩' || x === '劫财').length;
  const exceptHit = monthMain === '劫财' && extraJieBi >= 1;
  if (exceptHit) {
    verdict = '身旺（例外）';
    notes.push('命中《【四】》P.58 覆写条款：劫/比秉令且天干再透劫比。此条推翻三判准结果，不再计得地/得势');
  }

  // ⑥ 影响力次序（供解读层排序用，不做数值加权）
  const order = ['月提主气', '日支主气', '时支主气', '年支主气', '不透干的地支余气', '虚浮天干'];

  return {
    ok: true,
    verdict,
    detail: {
      得令: prov(deLing, SRC.LING),
      得地: prov(deDi, SRC.DI),
      得势: prov(deShi, SRC.SHI),
      命中项数: prov(hits, SRC.TOTAL),
    },
    evidence: branchMains.map((b) => ({ pos: b.pos, mainQiSS: b.ss, camp: camp(b.ss) })),
    ganSelfCount: ganSelf,
    exception: {
      hit: exceptHit,
      rule: RULE.EXCEPT,
      source: SRC.EXCEPT.source,
      basis: SRC.EXCEPT.basis,
    },
    order: prov(order, SRC.ORDER),
    ambiguous: diAmbiguous,
    derived: {
      derived: true,
      kind: 'combination_inference',
      basis: '《【四】》P.37 鉴定法只列 4 组旺弱组合（得得得/得得失/失得得/失失失），其余 4 组按《初阶》P.24「令地勢得其二者旺、失其二者弱」通则推得，非原文直述',
    },
    notes,
  };
}
