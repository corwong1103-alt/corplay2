// src/read/relations-zq.js —— 合冲刑的朱鹊桥口径判定
//
// 分工：关系「有没有」由 core/relations.js（问真口径）算出；本模块只判「成不成、多重」。
// 规则来源：《子平命理初阶》P.33–40、《鹊桥命理【一】》《【四】》，均经古籍录入工程页级核验。
//
// 朱鹊桥与坊间通说不同处（本模块体现）：
//   ① 合化需两条件同时成立：a) 天干有化神引化  b) 化神与月提主气不相违逆。缺一即「合而不化」。
//   ② 合而不化 → 双方被羁绊，力量扣八成；不当作成化看。
//   ③ 日主被合：不管化与不化，**原性不失**（与其余星不同）。
//   ④ 力量序：三会(方局) > 三合(会局) > 半合 > 六合 > 暗合。
//   ⑤ **只有半会局，没有半方局**：二字的三会不成卦（方全一气，拆散则气不全）。
//   ⑥ 土冲土：辰戌丑未相冲，只冲去余气，**主气反更纯更盛**，不按「一胜一负」论。
//
// 铁律：纯函数；只读 chart；每条结论走 prov()；不确定只标注、不臆断。

import { prov } from '../util/prov.js';

const WX_GAN = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const WX_ZHI = { 子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火', 午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水' };
const KE = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' }; // 我克
const TU = new Set(['辰', '戌', '丑', '未']);

// 力量序（朱鹊桥）：三会方局最强，半合次之，六合最弱
const POWER = { 三会: 5, 三合: 4, 半合: 3, 六合: 2, 暗合: 1 };
const POWER_ORDER = ['三会(方局)', '三合(会局)', '半合', '六合', '暗合'];

const SRC = {
  HUA: { rule: 'ZQ-CJ-HECHONGXING-01', source: '朱鹊桥·子平命理初阶', basis: '合化的两个条件：天干有化神引化、化神与月提主气不相违逆 — 书P.35-36' },
  BIND: { rule: 'ZQ-CJ-HECHONGXING-02', source: '朱鹊桥·子平命理初阶', basis: '合而不化者双方被羁绊、力量扣八成 — 书P.33' },
  DAYZHU: { rule: 'ZQ-CJ-HECHONGXING-03', source: '朱鹊桥·子平命理初阶', basis: '日主被合，不管化与不化，原性不失 — 书P.33' },
  POWER: { rule: 'ZQ-CJ-HECHONGXING-04', source: '朱鹊桥·子平命理初阶', basis: '方局>会局>半会局>六合 — 书P.40' },
  BANHUI: { rule: 'ZQ-CJ-HECHONGXING-05', source: '朱鹊桥·子平命理初阶', basis: '只有半会局，没有半方局：寅卯辰方全一气，拆散即不成卦 — 书P.40' },
  TUCHONG: { rule: 'ZQ-CJ-STRENGTH-08', source: '朱鹊桥·子平命理初阶', basis: '土星相冲，只冲去余气，主气反更纯、更盛 — 书P.44' },
};

function monthMainWx(chart) {
  const m = chart.pillars && chart.pillars[1];
  if (!m || !Array.isArray(m.cg) || !m.cg.length) return null;
  return WX_GAN[m.cg[0]] || null;
}

/**
 * 对问真口径算出的关系逐条判「成不成」。
 * @param {object} chart cast() 产物（需 pillars + relations）
 */
export function judgeRelationsZQ(chart) {
  const p = (chart && chart.pillars) || [];
  if (p.length < 4) return { ok: false, items: [], warnings: ['缺四柱'] };
  const items = (chart.relations && chart.relations.items) || [];
  const ganWx = p.map((x) => WX_GAN[x.gan]);
  const dayGan = p[2].gan;
  const monthWx = monthMainWx(chart);
  const out = [];
  const warnings = [];

  for (const it of items) {
    const kind = it.kind || it.subkind || '';
    const rec = { pair: it.pair, kind, positions: it.positions, labels: it.labels, hua: it.hua || null };

    // ── 合成/冲/刑 分类处理 ─────────────────────────────────────────
    const isHe = /合/.test(kind) && !/暗合/.test(kind);
    const isChong = /冲/.test(kind);

    if (isHe && it.hua) {
      // ① 条件 a：天干有化神
      const hasHua = ganWx.includes(it.hua);
      // ② 条件 b：化神不与月提主气相违逆（月提主气不剋化神）
      const monthKe = monthWx && KE[monthWx] === it.hua;
      const condition = hasHua && !monthKe;
      rec.huaJudgement = condition ? '化' : '合而不化';
      rec.reason = [];
      rec.reason.push(hasHua ? `条件a成立：天干见${it.hua}（化神）` : `条件a不成立：天干无${it.hua}，无化神引化`);
      if (monthWx) rec.reason.push(monthKe ? `条件b不成立：月提主气${monthWx}剋化神${it.hua}` : `条件b成立：月提主气${monthWx}不剋化神${it.hua}`);
      else rec.reason.push('条件b无法判：月提主气缺失');
      if (!condition) rec.binding = '双方被羁绊，力量扣八成';
      rec.prov = prov(`${it.pair} ${rec.huaJudgement}${condition ? `（化${it.hua}）` : ''}`, condition ? SRC.HUA : SRC.BIND);
    } else if (isHe && !it.hua) {
      rec.huaJudgement = '无化神（暗合/无化神之合）';
      rec.prov = prov(`${it.pair} 无化神`, SRC.HUA);
    }

    // ③ 日主被合 → 原性不失
    if (dayGan && String(it.pair || '').includes(dayGan) && isHe) {
      rec.dayZhuBound = true;
      rec.dayZhuNote = prov('日主被合，不管化与不化，原性不失', SRC.DAYZHU).value;
      rec.dayZhuProv = SRC.DAYZHU;
    }

    // ④ 力量序
    const pKey = Object.keys(POWER).find((k) => kind.includes(k));
    if (pKey) {
      rec.power = POWER[pKey];
      rec.powerRank = POWER_ORDER[POWER[pKey] - 1];
      rec.powerProv = SRC.POWER;
    }

    // ⑤ 只有半会局，没有半方局
    if (/三会/.test(kind) && (it.positions || []).length === 2) {
      rec.invalid = true;
      rec.invalidNote = prov('只有半会局，没有半方局——方全一气，拆散则不成卦', SRC.BANHUI).value;
      warnings.push(`${it.pair} 被判为「半方局」，朱鹊桥口径下不成立（方局须三字俱全）`);
    }

    // ⑥ 土冲土
    if (isChong) {
      const zhis = String(it.pair || '').split('').filter((c) => WX_ZHI[c]);
      const two = zhis.length === 2 ? zhis : [];
      if (two.length === 2 && two.every((z) => TU.has(z))) {
        rec.tuChong = true;
        rec.tuChongNote = prov('土星相冲，只冲去余气，主气反更纯、更盛', SRC.TUCHONG).value;
        rec.tuChongProv = SRC.TUCHONG;
      }
    }

    out.push(rec);
  }

  // 按力量降序（无力量的排后）
  out.sort((a, b) => (b.power || 0) - (a.power || 0));

  // 书未言：多条合同时成立时的相互影响与优先级 —— 并列输出，不排序、不折中
  const huaCount = out.filter((x) => x.huaJudgement === '化').length;
  if (huaCount >= 2) {
    warnings.push(`本书同时有 ${huaCount} 组合化。原书未言多条合同时成立时的相互影响与优先级，此处逐条并列输出，未排序、未折中——需结合旺弱与岁运再裁量`);
  }
  return {
    ok: true,
    items: out,
    summary: {
      total: out.length,
      hua: out.filter((x) => x.huaJudgement === '化').length,
      noHua: out.filter((x) => x.huaJudgement === '合而不化').length,
      tuChong: out.filter((x) => x.tuChong).length,
      invalid: out.filter((x) => x.invalid).length,
    },
    powerOrder: POWER_ORDER,
    warnings,
  };
}

export default judgeRelationsZQ;
