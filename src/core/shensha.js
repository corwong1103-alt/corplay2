// src/core/shensha.js —— 神煞：按 78 条查法逐条计算，多查法并存（D7），按 59 名单排序
//
// 数据：
//   data/rules/02-神煞查法-78条.json  每条 {id,name,main:"1,3",tags:"7,8,9,10,11,12",sex,data:{干或支:落支}}
//   data/rules/03-神煞顺序-59名.json  输出排序（也是「合法神煞名」白名单）
//
// 位置码（契约 §3.8 + 本表实际用量）：
//   1 年干  2 月干  3 日干  4 时干  5 大运干  6 流年干
//   7 年支  8 月支  9 日支  10 时支 11 大运支  12 流年支
//   13 年柱 14 月柱 15 日柱 16 时柱 17 年纳音 18 四柱天干组合 19 大运柱 20 流年柱
//   25 日柱 26 时柱（数据里与 15/16 同义的旧码，指向同一柱）
//
// 语义：
//   main = 起算位（从这些位置取值去查 data 的键），tags = 查找位（在这些位置里找命中）。
//   data 的值分三类：
//     · 单/多字（天干、地支）→ 逐字比对查找位；
//     · 干支（两字）         → 与查找位整柱干支比对；
//     · 空串                → 成员式：起算位本身命中（如 魁罡日/十灵日/金神/三奇）。
//   sex: "0" 通用、"1" 仅男、"2" 仅女。
//
// 铁律：纯函数；不用 Date/随机；除 src/util/* 与本目录 derive.js 外无依赖。
// 出处：02 数据由《渊海子平》《三命通会》神煞查法整理而来（docs/SOURCES.md #15、#16）。
import { readJson } from '../util/data.js';
import { prov } from '../util/prov.js';
import { normalizePillars, nayinElement } from './derive.js';

const RULE_FILE = 'rules/02-神煞查法-78条.json';
const ORDER_FILE = 'rules/03-神煞顺序-59名.json';

const RULE_SOURCE = '《渊海子平》《三命通会》神煞查法（docs/SOURCES.md #15）';

// 位置码 → 中文标签（用于 basis 与 detail.pillars）
export const POSITION_LABELS = {
  1: '年干', 2: '月干', 3: '日干', 4: '时干', 5: '大运干', 6: '流年干',
  7: '年支', 8: '月支', 9: '日支', 10: '时支', 11: '大运支', 12: '流年支',
  13: '年柱', 14: '月柱', 15: '日柱', 16: '时柱', 17: '年纳音',
  18: '四柱天干', 19: '大运柱', 20: '流年柱', 25: '日柱', 26: '时柱',
};

const PILLAR_NAME = ['年', '月', '日', '时'];
const GAN_CODE = [1, 2, 3, 4]; // 年干/月干/日干/时干
const ZHI_CODE = [7, 8, 9, 10]; // 年支/月支/日支/时支
const GZ_RE = /^[甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥]$/;

// ── 小工具 ──────────────────────────────────────────────────────────────────

function parseCodes(s) {
  return String(s == null ? '' : s)
    .split(',')
    .map((x) => Number(String(x).trim()))
    .filter((n) => Number.isFinite(n));
}

function codeLabel(code) {
  return POSITION_LABELS[code] || ('位置' + code);
}

const SEP_RE = /[\s、,，;；/]+/;
/** 把 data 的值切成词（支持 "戌、亥" / "丙丁戊癸" / "戊寅" 三种写法） */
function tokens(target) {
  return String(target).split(SEP_RE).filter(Boolean);
}
/** 逐字序列（供「干/支」级比对） */
function chars(target) {
  return tokens(target).join('').split('');
}

/** 起算位的值 与 查找位 比对（干/支级逐字、柱级整干支） */
function matches(target, slot) {
  if (slot.kind === 'pillar') return tokens(target).includes(slot.value);
  return chars(target).includes(slot.value); // gan / zhi / nayin（纳音位取五行字）
}

/** 性别过滤：sex "0"=通用，"1"=仅男，"2"=仅女 */
function sexOk(ruleSex, sex) {
  const s = String(ruleSex == null ? '0' : ruleSex);
  if (s === '0') return true;
  const mine = sex === 'male' ? '1' : sex === 'female' ? '2' : null;
  return mine !== null && s === mine;
}

/** 大运/流年入参容错：接受 '乙亥' 或 {gz:'乙亥'} */
function extraGzList(v) {
  if (!v) return [];
  const arr = Array.isArray(v) ? v : [v];
  return arr
    .map((x) => String(x && x.gz ? x.gz : x))
    .filter((gz) => GZ_RE.test(gz));
}

/** 稳定排序比较（不依赖 locale，避免 ICU 差异） */
function cmp(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}
function ruleIdNum(rule) {
  const m = /#(\d+)$/.exec(String(rule));
  return m ? Number(m[1]) : 9999;
}

// ── 位置槽位 ────────────────────────────────────────────────────────────────

/**
 * 建立 位置码 → 槽位[] 的索引。
 * 槽位：{code,kind:'gan'|'zhi'|'pillar'|'nayin',value,label,pillar?|dayun?|liunian?,ord}
 * ord 用于稳定排序（四柱按 年干→年支→年柱，再依次运、年）。
 */
function buildSlots(ps, extraPositions) {
  const map = new Map();
  const add = (code, slot) => {
    let arr = map.get(code);
    if (!arr) { arr = []; map.set(code, arr); }
    if (!arr.includes(slot)) arr.push(slot);
    return slot;
  };

  ps.forEach((p, i) => {
    add(GAN_CODE[i], { code: GAN_CODE[i], kind: 'gan', value: p.gan, label: PILLAR_NAME[i] + '干', pillar: i, ord: i * 10 + 0 });
    add(ZHI_CODE[i], { code: ZHI_CODE[i], kind: 'zhi', value: p.zhi, label: PILLAR_NAME[i] + '支', pillar: i, ord: i * 10 + 1 });
    add(13 + i, { code: 13 + i, kind: 'pillar', value: p.gz, label: PILLAR_NAME[i] + '柱', pillar: i, ord: i * 10 + 2 });
  });
  // 旧码别名：25=日柱、26=时柱（与 15/16 指向同一槽位对象，避免重复命中）
  add(25, map.get(15)[0]);
  add(26, map.get(16)[0]);
  // 17=年纳音：值取纳音五行（天罗/地网/学堂/词馆/童子煞等以年纳音起）
  add(17, { code: 17, kind: 'nayin', value: nayinElement(ps[0].gz), label: '年纳音', pillar: 0, ord: 3 });

  const extra = extraPositions || {};
  extraGzList(extra.dayun).forEach((gz, i) => {
    add(5, { code: 5, kind: 'gan', value: gz[0], label: '大运干', dayun: i, ord: 1000 + i * 10 + 0 });
    add(11, { code: 11, kind: 'zhi', value: gz[1], label: '大运支', dayun: i, ord: 1000 + i * 10 + 1 });
    add(19, { code: 19, kind: 'pillar', value: gz, label: '大运柱', dayun: i, ord: 1000 + i * 10 + 2 });
  });
  extraGzList(extra.liunian).forEach((gz, i) => {
    add(6, { code: 6, kind: 'gan', value: gz[0], label: '流年干', liunian: i, ord: 2000 + i * 10 + 0 });
    add(12, { code: 12, kind: 'zhi', value: gz[1], label: '流年支', liunian: i, ord: 2000 + i * 10 + 1 });
    add(20, { code: 20, kind: 'pillar', value: gz, label: '流年柱', liunian: i, ord: 2000 + i * 10 + 2 });
  });

  return map;
}

// ── 主函数 ──────────────────────────────────────────────────────────────────

/**
 * computeShensha({pillars, sex, extraPositions})
 * @param {Array} pillars 四柱 [{pos,gz,gan,zhi}]
 * @param {'male'|'female'} [sex] 决定 sex=1/2 条目是否参与
 * @param {{dayun?:string[], liunian?:string[]}} [extraPositions] 大运/流年干支（喂 5/6/11/12/19/20 位置码）
 * @returns {{
 *   byPillar: string[][],                     // 四柱各自的神煞名（按 59 名单排序、去重）
 *   byDayun: {gz:string, list:string[]}[],    // 大运上的神煞（契约 §3.8；无大运即 []）
 *   byLiunian: {gz:string, list:string[]}[],  // 流年上的神煞（本模块扩展字段）
 *   detail: {name:string, pillars:string[], rule:string, source:string, basis:string, pos:number[]}[]
 * }}
 */
export function computeShensha({ pillars, sex, extraPositions } = {}) {
  const ps = normalizePillars(pillars);
  const rules = readJson(RULE_FILE);
  const order = readJson(ORDER_FILE);
  const orderIdx = new Map(order.map((n, i) => [n, i]));
  const slots = buildSlots(ps, extraPositions);

  const records = []; // {detail, hits:Slot[]}

  for (const rule of rules) {
    if (!sexOk(rule.sex, sex)) continue;
    const data = rule.data || {};
    const mainCodes = parseCodes(rule.main);
    const tagCodes = parseCodes(rule.tags);
    const hit = new Set();

    for (const mc of mainCodes) {
      // 18 = 四柱天干组合（三奇贵人）：相邻三干成组者，命中该三干
      if (mc === 18) {
        for (let i = 0; i + 2 < ps.length; i++) {
          const combo = ps[i].gan + ps[i + 1].gan + ps[i + 2].gan;
          if (!Object.prototype.hasOwnProperty.call(data, combo)) continue;
          for (let k = 0; k < 3; k++) hit.add(slots.get(GAN_CODE[i + k])[0]);
        }
        continue;
      }
      for (const ms of slots.get(mc) || []) {
        // 起算位的取值：纳音位取五行字（金木水火土），其余取干/支/干支
        const key = ms.value;
        if (!Object.prototype.hasOwnProperty.call(data, key)) continue;
        const target = data[key];
        if (String(target) === '') {
          // 成员式：起算位本身即命中（十灵日/魁罡日/八专日/金神/拱禄…）
          hit.add(ms);
          continue;
        }
        // 查表式：把 target 拿到 tags 指定的位置里比对
        for (const tc of tagCodes) {
          for (const ts of slots.get(tc) || []) {
            if (matches(target, ts)) hit.add(ts);
          }
        }
      }
    }

    if (!hit.size) continue;

    const hitSlots = [...hit].sort((a, b) => a.ord - b.ord);
    const labels = [...new Set(hitSlots.map((s) => s.label))];
    const pos = [...new Set(hitSlots.filter((s) => s.pillar != null).map((s) => s.pillar))].sort((a, b) => a - b);
    const ruleId = `SS-${rule.name}#${rule.id}`;
    const basis = `起算：${mainCodes.map(codeLabel).join('/')}；查找：${tagCodes.length ? tagCodes.map(codeLabel).join('/') : '本柱'}`;
    // D10：结论必须带 rule/source/basis —— 用 prov() 生成出处块后再落成 detail 字段
    const att = prov(labels, { rule: ruleId, source: RULE_SOURCE, basis });
    records.push({
      detail: {
        name: rule.name,
        pillars: att.value,
        rule: att.rule,
        source: att.source,
        basis: att.basis,
        pos,
      },
      hits: hitSlots,
    });
  }

  // 排序：先按 59 名单，再按条目 id 数值（同一神煞多查法并存，见 D7）
  records.sort((a, b) => {
    const oa = orderIdx.has(a.detail.name) ? orderIdx.get(a.detail.name) : 999;
    const ob = orderIdx.has(b.detail.name) ? orderIdx.get(b.detail.name) : 999;
    if (oa !== ob) return oa - ob;
    const ia = ruleIdNum(a.detail.rule), ib = ruleIdNum(b.detail.rule);
    return ia !== ib ? ia - ib : cmp(a.detail.rule, b.detail.rule);
  });

  const byOrder = (list) => [...new Set(list)].sort((a, b) => {
    const oa = orderIdx.has(a) ? orderIdx.get(a) : 999;
    const ob = orderIdx.has(b) ? orderIdx.get(b) : 999;
    return oa !== ob ? oa - ob : cmp(a, b);
  });

  // 四柱 / 大运 / 流年归集
  const byPillar = [[], [], [], []];
  const dayunMap = new Map();
  const liunianMap = new Map();
  for (const { detail, hits } of records) {
    for (const s of hits) {
      if (s.pillar != null) byPillar[s.pillar].push(detail.name);
      if (s.dayun != null) {
        if (!dayunMap.has(s.dayun)) dayunMap.set(s.dayun, []);
        dayunMap.get(s.dayun).push(detail.name);
      }
      if (s.liunian != null) {
        if (!liunianMap.has(s.liunian)) liunianMap.set(s.liunian, []);
        liunianMap.get(s.liunian).push(detail.name);
      }
    }
  }
  for (let i = 0; i < byPillar.length; i++) byPillar[i] = byOrder(byPillar[i]);

  const dayunGz = extraGzList(extraPositions && extraPositions.dayun);
  const liunianGz = extraGzList(extraPositions && extraPositions.liunian);
  const byDayun = [...dayunMap.keys()].sort((a, b) => a - b).map((i) => ({ gz: dayunGz[i], list: byOrder(dayunMap.get(i)) }));
  const byLiunian = [...liunianMap.keys()].sort((a, b) => a - b).map((i) => ({ gz: liunianGz[i], list: byOrder(liunianMap.get(i)) }));

  return { byPillar, byDayun, byLiunian, detail: records.map((r) => r.detail) };
}
