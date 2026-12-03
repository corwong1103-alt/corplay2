// 干支关系计算：天干相冲/相克/五合；地支六合/三合/半合/三会/暗合/相刑/相冲/相破/相害。
// 口径：docs/CONTRACT.md §3.9、docs/DECISIONS.md D7（多法并存，不做单选，命中即全部输出）。
// 数据：data/rules/04-干支关系-87条.json（只读）。
// 铁律：零运行时依赖（仅读 data）、纯函数、不打印、不用 Date.now / new Date() / Math.random。
//
// 输出（契约 §3.9）：
//   { items:[{kind, pair, positions, source}], summary:{gan:[], zhi:[]} }
// 为便于上层排版，item 额外带：labels（「年支」「月支」…）、id（规则条目号）、name（原文条目名）、
// subkind（三合局/半合局/拱合/暗三会…细分）、hua（合化五行）、prov（prov() 出处对象）。
// positions 一律指向「四柱 + extraGz」拼成的槽位：0-3 为年月日时，4 起依次是 extraGz[0..]。
// 三合/三会/三刑/四库为多支成局，positions 长度即参与支数（契约写 [i,j]，此处按同构扩展为 [i,j,k(,l)]）。
// summary.gan / summary.zhi 为命中的「关系种类」去重列表（按契约 §3.9 的 kind 顺序），
// 供上层一句话概括；明细请看 items。

import { readJson } from '../util/data.js';
import { prov } from '../util/prov.js';

// —— 局部干支常量（src/cal/gz.js 尚未冻结可用，本模块自带，避免跨模块耦合）——
const GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const POS = ['年', '月', '日', '时'];

const RULE_FILE = 'rules/04-干支关系-87条.json';

// 契约 §3.9 规定的 kind 取值顺序（summary 排序用）
const KIND_ORDER = [
  '六合', '三合', '半合', '三会', '暗合', '相刑', '相冲', '相破', '相害',
  '天干相冲', '天干相克', '天干五合',
];

// kind → 干/支（summary 分组用）
const KIND_TYPE = {};
for (const k of KIND_ORDER) KIND_TYPE[k] = k.indexOf('天干') === 0 ? 'gan' : 'zhi';

// 组名 → kind（个别细分在 title 里再覆盖）
const KIND_BY_GROUP = {
  '天干相冲': '天干相冲',
  '天干相克': '天干相克',
  '天干五合': '天干五合',
  '地支六合': '六合',
  '地支三合': '三合',
  '地支三会': '三会',
  '地支暗合': '暗合',
  '地支相刑': '相刑',
  '地支相冲': '相冲',
  '地支相破': '相破',
  '地支相害': '相害',
};
// 注意：04 表里 lists[].title 形如「条件：地支半合局」，故键名用去掉「条件：」后的表内小标题
const KIND_BY_TITLE = {
  '地支会三合局': '三合',
  '地支半合局': '半合',
  '地支暗合局': '暗合', // 支两支 + 天干，归入暗合
  '地支拱合局': '三合', // 拱为三合缺一，归入三合（subkind 保留「拱合」）
  '地支三会局': '三会',
  '地支暗三会局': '三会',
  '地支拱三会局': '三会',
  '地支三刑': '相刑',
  '地支相刑': '相刑',
};
const SUBKIND_BY_TITLE = {
  '地支会三合局': '三合',
  '地支半合局': '半合',
  '地支暗合局': '暗合局',
  '地支拱合局': '拱合',
  '地支三会局': '三会',
  '地支暗三会局': '暗三会',
  '地支拱三会局': '拱三会',
  '地支三刑': '三刑',
  '地支相刑': '相刑',
};
const baseTitle = (t) => String(t || '').replace(/^条件：/, '').trim();

// 各关系的古籍依据（同一 data 文件里的规则，出处写在与该关系对应的古法条目上）
const CLASSICS = {
  '天干相冲': '《渊海子平·论天干相冲》（甲庚、乙辛、丙壬、丁癸）',
  '天干相克': '《渊海子平·论天干相克》（阳克阳、阴克阴，同性相制）',
  '天干五合': '《渊海子平·论天干五合》（甲己合土、乙庚合金、丙辛合水、丁壬合木、戊癸合火）',
  '地支六合': '《渊海子平·论支中六合》',
  '地支三合': '《三命通会·论三合局》（生旺墓三支成局）',
  '地支三会': '《三命通会·论三会局》（方局三支同气）',
  '地支暗合': '《渊海子平·论支中暗合》（支藏干相合而外不见）',
  '地支相刑': '《渊海子平·论三刑》（寅巳申、丑戌未为三刑，子卯、辰午酉亥自刑）',
  '地支相冲': '《渊海子平·论六冲》（子午、丑未、寅申、卯酉、辰戌、巳亥）',
  '地支相破': '《渊海子平·论六破》',
  '地支相害': '《渊海子平·论六害》（六合被冲而害）',
};

// ———————————————————— 规则解析 ————————————————————

// 断言用：只在开发期提示，不打印
function isGan(ch) { return GAN.indexOf(ch) >= 0; }
function isZhi(ch) { return ZHI.indexOf(ch) >= 0; }

// 解析条目名，例：
//   '甲_庚相冲'            → 干两支：{chars:['甲','庚'], suffix:'相冲'}
//   '申_子_辰三合水局'      → 支三支：{chars:['申','子','辰'], hua:'水'}
//   '寅_巳_申三刑'          → 支三支
//   '地支见申_辰，天干见癸'  → 支两支 + 天干条件
//   '申_辰拱合子'            → 支两支 + 所拱之支 target
function parseName(name) {
  const chars = [];
  const condGan = [];
  const condZhi = []; // 保留字段：当前 04 表无「仅地支条件」条目
  let suffix = '';
  const parts = String(name).split(/[，,]/).map((s) => s.trim()).filter(Boolean);
  for (const part of parts) {
    for (const raw of part.split('_').map((s) => s.trim()).filter(Boolean)) {
      let token = raw;
      let cond = '';
      // 「地支见申_辰，天干见癸」：前者是参与比对的两支，后者是附加条件
      if (token.startsWith('地支见')) { token = token.slice(3); }
      else if (token.startsWith('天干见')) { cond = 'gan'; token = token.slice(3); }
      if (cond === 'gan') {
        for (const ch of token) if (isGan(ch)) condGan.push(ch);
        continue;
      }
      const ch = token[0];
      if (isGan(ch) || isZhi(ch)) {
        chars.push(ch);
        suffix += token.slice(1);
      } else {
        suffix += token;
      }
    }
  }
  // 合化五行：'合化土' / '合水局' / '合土局'
  let hua = null;
  const mHua = /合(?:化)?([木火土金水])/.exec(suffix);
  if (mHua) hua = mHua[1];
  // 拱：'拱合子' / '拱会卯'
  let gong = null;
  const mGong = /拱(?:合|会)?([子丑寅卯辰巳午未申酉戌亥])/.exec(suffix);
  if (mGong) gong = mGong[1];
  return { chars, condGan, condZhi, hua, gong, suffix };
}

let CACHE = null;

// 读入并解析 04 规则表（一次，缓存）。返回 [{group,title,kind,subkind,rules:[…]}]
function loadRuleSets() {
  if (CACHE) return CACHE;
  const raw = readJson(RULE_FILE);
  const sets = [];
  const groups = [...(raw.tg || []), ...(raw.dz || [])];
  for (const g of groups) {
    const kind0 = KIND_BY_GROUP[g.name];
    if (!kind0) throw new Error('E_REL_RULE: 未知关系组 ' + g.name);
    const push = (title, list) => {
      const rules = [];
      for (const e of list || []) {
        const p = parseName(e.name);
        if (!p.chars.length) throw new Error('E_REL_RULE: 无法解析条目 ' + e.name);
        const bt = baseTitle(title);
        const kind = (bt && KIND_BY_TITLE[bt]) || kind0;
        const subkind = (bt && SUBKIND_BY_TITLE[bt]) || kind;
        const allGan = p.chars.every(isGan);
        const allZhi = p.chars.every(isZhi);
        if (!allGan && !allZhi) throw new Error('E_REL_RULE: 干支混排条目 ' + e.name);
        rules.push({
          id: e.id,
          name: e.name,
          group: g.name,
          title: bt,
          kind,
          subkind,
          type: allGan ? 'gan' : 'zhi',
          chars: p.chars,
          arity: p.chars.length,
          condGan: p.condGan,
          condZhi: p.condZhi,
          hua: p.hua,
          gong: p.gong,
        });
      }
      sets.push({ group: g.name, title: baseTitle(title), rules });
    };
    if (g.list) push('', g.list);
    for (const sub of g.lists || []) push(sub.title || '', sub.list);
  }
  CACHE = sets;
  return CACHE;
}

// ———————————————————— 槽位（四柱 + extraGz） ————————————————————

// 校验干支合法（含阴阳同配：甲丑这类不存在于六十甲子）
function checkGz(s) {
  if (s.length !== 2 || !isGan(s[0]) || !isZhi(s[1])) throw new Error('E_BAD_PILLARS: ' + s);
  if ((GAN.indexOf(s[0]) % 2) !== (ZHI.indexOf(s[1]) % 2)) throw new Error('E_BAD_PILLARS: 阴阳不配 ' + s);
  return s;
}

function gzOfSlot(p) {
  if (typeof p === 'string') return checkGz(p.trim());
  if (p && typeof p.gz === 'string' && p.gz.length === 2) return checkGz(p.gz);
  if (p && typeof p.gan === 'string' && typeof p.zhi === 'string') return checkGz(p.gan + p.zhi);
  throw new Error('E_BAD_PILLARS: ' + JSON.stringify(p));
}

function buildSlots(pillars, extraGz) {
  if (!Array.isArray(pillars) || pillars.length !== 4) throw new Error('E_BAD_PILLARS: 需要 4 柱');
  const slots = [];
  pillars.forEach((p, i) => {
    const gz = gzOfSlot(p);
    slots.push({ i, gz, gan: gz[0], zhi: gz[1], label: POS[i] || '柱' + i, extra: false });
  });
  (extraGz || []).forEach((p, k) => {
    const gz = gzOfSlot(p);
    slots.push({ i: 4 + k, gz, gan: gz[0], zhi: gz[1], label: '运' + (k + 1), extra: true });
  });
  return slots;
}

// ———————————————————— 匹配 ————————————————————

function sameMultiset(a, b) {
  if (a.length !== b.length) return false;
  const rest = b.slice();
  for (const ch of a) {
    const k = rest.indexOf(ch);
    if (k < 0) return false;
    rest.splice(k, 1);
  }
  return true;
}

// 在 pool 中选 k 个不同槽位（下标递增），产出 [slot,…] 列表
function combos(pool, k) {
  const out = [];
  const pick = (start, acc) => {
    if (acc.length === k) { out.push(acc.slice()); return; }
    for (let i = start; i < pool.length; i++) { acc.push(pool[i]); pick(i + 1, acc); acc.pop(); }
  };
  pick(0, []);
  return out;
}

function basisOf(rule) {
  if (rule.condGan.length) {
    return `四柱地支见${rule.chars.join('')}且天干见${rule.condGan.join('/')}，成暗合之局`;
  }
  if (rule.condZhi.length) {
    return `四柱地支见${rule.chars.join('')}且见${rule.condZhi.join('/')}`;
  }
  if (rule.gong) {
    return `两支（${rule.chars.join('')}）并见、所拱之支（${rule.gong}）不见，方为拱`;
  }
  if (rule.arity >= 3) return `${rule.arity} 支同时出现方成局（缺一不成）`;
  if (rule.type === 'gan') return '四柱天干两两比对（无序匹配）';
  return '四柱地支两两比对（无序匹配）';
}

// 单条规则×槽位 → [{positions, labels, chars}]
function matchRule(rule, slots) {
  const pool = slots;
  const chOf = rule.type === 'gan' ? (s) => s.gan : (s) => s.zhi;
  // 条件：暗合局需天干见某字（该天干不必是参与位）
  if (rule.condGan.length) {
    const ok = slots.some((s) => rule.condGan.indexOf(s.gan) >= 0);
    if (!ok) return [];
  }
  if (rule.condZhi.length) {
    const ok = slots.some((s) => rule.condZhi.indexOf(s.zhi) >= 0);
    if (!ok) return [];
  }
  // 拱：所拱之支须不见
  if (rule.gong) {
    if (slots.some((s) => s.zhi === rule.gong)) return [];
  }
  const hits = [];
  for (const group of combos(pool, rule.arity)) {
    const chars = group.map(chOf);
    if (!sameMultiset(chars, rule.chars)) continue;
    hits.push({ positions: group.map((s) => s.i), labels: group.map((s) => s.label + (rule.type === 'gan' ? '干' : '支')) });
  }
  return hits;
}

function makeItem(rule, hit) {
  const pair = rule.chars.join('');
  const provObj = prov(rule.name, {
    rule: `04-干支关系·${rule.group}${rule.title ? '·' + rule.title : ''}#${rule.id}`,
    source: CLASSICS[rule.group] || '04-干支关系-87条.json',
    basis: basisOf(rule),
  });
  return {
    kind: rule.kind,
    subkind: rule.subkind,
    pair,
    positions: hit.positions,
    labels: hit.labels,
    id: rule.id,
    name: rule.name,
    hua: rule.hua,
    source: `04-干支关系-87条.json#${rule.id}·${rule.group}${rule.title ? '·' + rule.title : ''}（${rule.name}）`,
    prov: provObj,
  };
}

// ———————————————————— 对外入口 ————————————————————

export function computeRelations(pillars, extraGz = []) {
  const slots = buildSlots(pillars, extraGz);
  const sets = loadRuleSets();

  const all = [];
  for (const set of sets) {
    for (const rule of set.rules) {
      for (const hit of matchRule(rule, slots)) all.push(makeItem(rule, hit));
    }
  }

  // 成局后不再重复报碎关系（站点口径：三刑/三合成局只报局）：
  //  - 三刑成 → 抑制寅巳/巳申/申寅 等单对相刑
  //  - 三合成 → 抑制申子/子辰 等半合
  const triples = all.filter((it) => it.subkind === '三刑' || it.subkind === '三合');
  const suppressed = (it) => {
    if (it.subkind !== '相刑' && it.subkind !== '半合') return false;
    return triples.some((t) => t.id !== it.id && it.pair.split('').every((ch) => t.pair.indexOf(ch) >= 0));
  };

  // 去重：同一 kind + 同一字组 + 同一细分 只留一处（地支重复出现时取靠前的槽位）
  const seen = new Set();
  const items = [];
  for (const it of all) {
    if (suppressed(it)) continue;
    const key = it.kind + '|' + it.subkind + '|' + it.pair;
    if (seen.has(key)) continue;
    seen.add(key);
    items.push(it);
  }

  // 稳定排序：按规则条目号（同号再按槽位）
  items.sort((a, b) => (a.id - b.id) || (a.positions[0] - b.positions[0]) || (a.positions[1] - b.positions[1]));

  const kindsOf = (type) => {
    const hit = items.filter((it) => KIND_TYPE[it.kind] === type).map((it) => it.kind);
    const uniq = [];
    for (const k of KIND_ORDER) if (hit.indexOf(k) >= 0 && uniq.indexOf(k) < 0) uniq.push(k);
    return uniq;
  };

  return {
    items,
    summary: { gan: kindsOf('gan'), zhi: kindsOf('zhi') },
  };
}

export default computeRelations;
