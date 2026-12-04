// src/index.js —— 集成编排（契约 §3.18）：ChartInput → Chart
//
// 管线（顺序即契约 §2/§3 的施工顺序）：
//   normalize → toTrueSolar → buildPillars → derive → computeShensha → computeRelations
//   → buildYun → buildExtras →（interpret：pickGeju / tiaohou / sixKin / matchGuji）→ 组装 chart
//
// 降级策略（本文件唯一的「额外」职责）：
//   四柱是核心，失败即抛（没有盘就没有报告）；其余模块（真太阳时、派生、神煞、关系、运程、
//   附加、农历、解读）任一抛错都**不让 cast 崩**，记入 meta.warnings 并在 chart 里留 null/空值。
//
// 铁律：零运行时依赖（只用 node:* 与本仓模块）；无 Date.now / 无参 new Date / Math.random；
//       时间一律 {y,m,d,h,mi,s}；不打印、不写文件；规则性结论都由各模块 prov() 包装。
import fs from 'node:fs';
import { normalize } from './input/normalize.js';
import { toTrueSolar } from './input/truesolar.js';
import { buildPillars } from './core/pillars.js';
import { derive, kongWang as kongWangOfGz } from './core/derive.js';
import { computeShensha } from './core/shensha.js';
import { computeRelations } from './core/relations.js';
import { buildYun } from './core/yun.js';
import { buildExtras } from './core/extras.js';
import { solarToLunar } from './cal/lunar.js';
import { termAt, loadTable, JIE } from './cal/jieqi.js';
import { yearGZ } from './cal/gz.js';
import { addMinutes } from './util/moment.js';
import { readJson, dataPath } from './util/data.js';
import { prov } from './util/prov.js';
import { interpret, ORDER as READING_ORDER } from './read/interpret.js';
import { judgeStrength } from './read/strength.js';
import { fortuneList, liuyueList } from './read/fortune.js';
import { analyze } from './read/analysis.js';
import { lifeReading } from './read/life.js';
import { retrieveAll } from './read/retrieve.js';

// ── 引擎标识（meta.engine / meta.version；改口径必须同步 version 与 docs/CHANGELOG.md）──
export const ENGINE = Object.freeze({
  name: 'bazi-offline',
  displayName: '离线八字引擎',
  version: '1.3.6',
});

// refYear 必须显式传入（确定性：不得用系统时间）。未给时取引擎冻结年，并写进 caveats。
export const DEFAULT_REF_YEAR = 2026;

const CAVEAT_D6 =
  'D6：格局按「透干>藏干、本气>中气>余气」序判据（order-based），不使用五行能量百分比；'
  + '喜忌只给调候用神，不做力量评分。';

const DATA_RULES = [
  '01-调候用神-穷通宝鉴-120.json',
  '02-神煞查法-78条.json',
  '03-神煞顺序-59名.json',
  '04-干支关系-87条.json',
  '05-人元司令-6家.json',
  '06-格局取法规则.json',
  '07-地支藏干默认.json',
  '08-断语库-十神长生纳音神煞.json',
  // 09 是解读包的判据库（src/read/retrieve.js 读取）。先前漏登记，导致每个盘都带一条
  // 「data/rules 下 JSON 数量 9 ≠ 台账 8」的常驻警告，把真正的环境异常淹没了（HB-04 / D-02）。
  '09-朱鹊桥-解释判据.json',
];
const DATA_CLASSICS = [
  'qiongtong.json',
  // 朱鹊桥体系（繁体原书扫描，逐页视觉录入，未用 OCR）
  'zhuqiao-01-chujie.json',
  'zhuqiao-02-jinjie.json',
  'zhuqiao-03-vol1.json',
  'zhuqiao-04-vol2.json',
  'zhuqiao-05-vol3.json',
  'zhuqiao-06-vol4-v2.json',
  'zhuqiao-07-vol5.json',
  // 子平精粹1（简体排印点校本）：五行大义 + 渊海子平
  'ziping-01-a.json',
  'ziping-02-b.json',
];

const msg = (e) => (e && e.message ? e.message : String(e));

// 可选模块护栏：失败只记 warning，返回 fallback
function guard(warnings, label, fn, fallback) {
  try {
    return fn();
  } catch (e) {
    warnings.push(`${label} 失败：${msg(e)}`);
    return fallback;
  }
}

function dedupe(list) {
  const out = [];
  const seen = new Set();
  for (const x of list) {
    const s = typeof x === 'string' ? x : String(x == null ? '' : x);
    if (!s || seen.has(s)) continue;
    seen.add(s);
    out.push(s);
  }
  return out;
}

const isJieName = (name) => JIE.indexOf(name) > -1;

/**
 * 把「出生前后最近的节气」归一到「节」。
 * 为什么需要：buildPillars 返回的 jieqi.prev/next 可能是**中气**（冬至/大寒…），
 * 而 buildYun 的起运要数到「节」。yun.js 自己会按平均节气间距折算中气，但那是近似；
 * 这里用节气表定位真实的相邻「节」，让起运按 D5 的三天折一年吃**真实天数**（不给平均间距）。
 * 表头/表尾（1900 起点、2100 终点）没有相邻节气时保留原值，yun 侧仍会自行近似并写 caveats。
 */
export function prevNextJie(jieqi, source) {
  if (!jieqi || !jieqi.prev || !jieqi.next) return jieqi;
  let prev = jieqi.prev;
  let next = jieqi.next;
  try {
    if (!isJieName(prev.name)) {
      const before = termAt(addMinutes(prev.at, -1), source);
      if (before && before.prev && isJieName(before.prev.name)) prev = before.prev;
    }
  } catch (e) { /* 表头边界：保留中气，yun 侧会近似 */ }
  try {
    if (!isJieName(next.name)) {
      const after = termAt(addMinutes(next.at, 1), source);
      if (after && after.next && isJieName(after.next.name)) next = after.next;
    }
  } catch (e) { /* 表尾边界：保留中气，yun 侧会近似 */ }
  return { prev, next };
}

// 数据台账（meta.data）：只列本引擎真正读的文件与版本线索，不写时间戳（确定性）
function dataInfo(jieqiSource) {
  const tableMeta = (loadTable(jieqiSource) || {}).meta || {};
  const ov = tableMeta.overrides || {};
  return {
    jieqi: {
      file: 'data/jieqi/jieqi-1900-2100.json',
      source: tableMeta.source || 'lunar-javascript (MIT) jieqi',
      range: tableMeta.range || [1900, 2100],
      compare: tableMeta.compare || 'minute',
    },
    overrides: {
      file: 'data/jieqi/overrides-wz.json',
      used: jieqiSource === 'wz',
      applied: Array.isArray(ov.applied) ? ov.applied : [],
    },
    eqtime: {
      file: 'data/eqtime.json',
      unit: 'second',
      source: readJson('eqtime.json').meta.source,
    },
    rules: DATA_RULES.map((f) => 'data/rules/' + f),
    classics: DATA_CLASSICS.map((f) => 'data/classics/' + f),
  };
}

// 目录自检（只读，不抛）：
//   · rules：目录 JSON 数量必须等于台账（HB-04 的原始缺陷就是数量对不上）；
//   · classics：目录同时存放引擎词条与 gateway 侧古籍语料（catalog + 8 部公版全文），
//     引擎只保证台账列出的文件存在，不再用总数比较，避免把新增语料误报成常驻警告。
function dataSelfCheck() {
  const out = [];
  try {
    const files = fs.readdirSync(dataPath('rules')).filter((f) => f.endsWith('.json')).sort();
    if (files.length !== DATA_RULES.length) out.push(`data/rules 下 JSON 数量 ${files.length} ≠ 台账 ${DATA_RULES.length}`);
  } catch (e) {
    out.push(`data/rules 读取失败：${msg(e)}`);
  }
  for (const f of DATA_CLASSICS) {
    try {
      if (!fs.existsSync(dataPath('classics/' + f))) out.push(`data/classics 缺台账文件：${f}`);
    } catch (e) {
      out.push(`data/classics 读取失败：${msg(e)}`);
    }
  }
  return out;
}

/**
 * @typedef {{pos:'year'|'month'|'day'|'hour', gz:string, gan:string, zhi:string}} CorePillar
 */

/**
 * @typedef {CorePillar & {
 *   ss?: string, cg?: string[], cgss?: string[], changSheng?: string,
 *   ziZuo?: string, nayin?: string, kongWang: string, shensha: string[]
 * }} ChartPillar
 * 派生计算失败时省略可选字段。旬空和神煞各自回落为空字符串或空数组。
 */

/**
 * @typedef {object} ChartMeta
 * @property {string} engine
 * @property {string} name
 * @property {string} version
 * @property {ReturnType<typeof dataInfo>} data
 * @property {ReturnType<typeof normalize>['jieqiSource']} jieqiSource
 * @property {ReturnType<typeof normalize>['rysl']} rysl
 * @property {number} refYear
 * @property {unknown} caseId 可选来案标识，缺省为 null。
 * @property {string[]} caveats 支持范围与输入口径。
 * @property {string[]} warnings 非核心步骤的降级诊断；没有降级时为空数组。
 */

/**
 * @typedef {{gz: string, nayin: string}} ExtraPillar
 */

/**
 * @typedef {object} ChartExtras
 * @property {ExtraPillar|null} taiyuan
 * @property {ExtraPillar|null} taixi
 * @property {ExtraPillar|null} minggong
 * @property {ExtraPillar|null} shenggong
 * @property {null} minggua
 * @property {null} chengGu
 * @property {ReturnType<typeof buildExtras>['rysl']|null} rysl
 * @property {string} jieqiText
 * @property {ReturnType<typeof buildExtras>['term']} [term]
 * @property {ReturnType<typeof buildExtras>['status']} [status]
 */

/**
 * @typedef {object} ChartResolved
 * @property {ReturnType<typeof normalize>['civil']} civil
 * @property {ReturnType<typeof toTrueSolar>['trueSolar']} trueSolar 失败时回落到 civil。
 * @property {number} offsetSec
 * @property {ReturnType<typeof toTrueSolar>['steps']} steps
 * @property {ReturnType<typeof solarToLunar>|null} lunar
 * @property {ReturnType<typeof buildPillars>['jieqi']} jieqi
 * @property {ReturnType<typeof buildPillars>['dayBoundary']} dayBoundary
 * @property {string[]} notes
 */

/**
 * @typedef {Partial<ReturnType<typeof interpret>> & {
 *   strength: ReturnType<typeof judgeStrength>|null,
 *   fortune?: ReturnType<typeof fortuneList>|null,
 *   liuyue?: ReturnType<typeof liuyueList>|null,
 *   analysis?: ReturnType<typeof analyze>|null,
 *   life?: ReturnType<typeof lifeReading>|null,
 *   brief?: ReturnType<typeof retrieveAll>|null,
 *   book?: null
 * }} ChartReading
 * 扩展解读可能为空。整体解释失败时仍返回解读容器与警告，未运行的扩展字段可省略。
 */

/**
 * @typedef {object} Chart
 * @property {ChartMeta} meta
 * @property {Pick<ReturnType<typeof normalize>, 'sex'|'lng'|'tzOffsetMin'|'truesolar'|'lateZi'|'jieqiSource'|'rysl'|'xiaoyunMode'> & {
 *   mode: string, caliber: string|null, solar: ChartResolved['civil']|null,
 *   lunar: object|null, pillars: object|string[]|null, refYear: number
 * }} input
 * @property {ChartResolved} resolved
 * @property {ChartPillar[]} pillars
 * @property {Omit<ReturnType<typeof buildYun>, 'prov'>|null} yun 运程计算失败时为空。
 * @property {ChartExtras} extras 附加盘计算失败时保留容器，具体字段为空。
 * @property {ReturnType<typeof derive>|null} derive
 * @property {Pick<ReturnType<typeof computeShensha>, 'byPillar'|'byDayun'|'byLiunian'|'detail'>|null} shensha
 * @property {ReturnType<typeof computeRelations>} relations 失败时返回空关系列表。
 * @property {Record<string, object|object[]|null>} prov 出处台账，按步骤记录可用证据。
 * @property {ChartReading} reading
 */

/**
 * 排盘 + 解读：编排全链路，组装 chart。
 *
 * chart 形状（契约 §3.18 + 渲染层约定的补充字段）：
 *   { meta, input, resolved, pillars, yun, extras, derive, shensha, relations, prov, reading }
 *   · pillars 已并入 derive 的十神/藏干/星运/自坐/旬空/纳音与 shensha.byPillar
 *   · derive / shensha / relations 是中间结果（便于 json 消费与 --explain 追溯）
 *   · prov 是出处台账（D10），供 --explain 逐条打印
 *
 * @param {object} input ChartInput（契约 §2）
 * @returns {Chart}
 */
export function cast(input) {
  if (!input || typeof input !== 'object') throw new Error('E_INVALID_INPUT: cast 需要 ChartInput 对象');

  const warnings = [];
  const refYearGiven = Number.isInteger(input.refYear);
  const refYear = refYearGiven ? input.refYear : DEFAULT_REF_YEAR;

  // ── 1) 归一化（致命：输入非法直接抛；mode=pillars 需 anticipate.js，见 CHANGELOG）──
  const norm = normalize(input);

  // ── 2) 真太阳时（可选失败 → 回落民用墙钟）──
  let ts;
  try {
    ts = toTrueSolar(norm.civil, norm);
  } catch (e) {
    warnings.push(`toTrueSolar 失败，回落民用墙钟：${msg(e)}`);
    ts = { civil: norm.civil, trueSolar: norm.civil, offsetSec: 0, steps: [] };
  }

  // ── 3) 四柱（核心；失败即抛）──
  // lng 只在真太阳时开启时下传：关闭时若仍传 lng，buildPillars 会把「未修正」误记成 D9 特判。
  const pill = buildPillars({
    civil: norm.civil,
    trueSolar: ts.trueSolar,
    sex: norm.sex,
    lateZi: norm.lateZi,
    jieqiSource: norm.jieqiSource,
    tzOffsetMin: norm.tzOffsetMin,
    lng: norm.truesolar ? norm.lng : undefined,
  });

  // ── 4) 派生盘 ──
  const der = guard(warnings, 'derive', () => derive(pill.pillars, { sex: norm.sex }), null);

  // ── 5) 神煞（先按契约顺序算基础盘）──
  const shenshaBase = guard(
    warnings,
    'computeShensha',
    () => computeShensha({ pillars: pill.pillars, sex: norm.sex }),
    null,
  );

  // ── 6) 干支关系 ──
  const rel = guard(
    warnings,
    'computeRelations',
    () => computeRelations(pill.pillars),
    { items: [], summary: { gan: [], zhi: [] } },
  );

  // ── 7) 运程（节气先归一到「节」，让起运吃真实天数而非平均间距）──
  const yunJieqi = prevNextJie(pill.jieqi, norm.jieqiSource);
  const yun = guard(
    warnings,
    'buildYun',
    () => buildYun({
      pillars: pill.pillars,
      sex: norm.sex,
      birth: ts.trueSolar,
      jieqi: yunJieqi,
      source: norm.jieqiSource,
      xiaoyunMode: norm.xiaoyunMode, // HB-13：child（默认，童限）/ full（旧 110 柱）
    }),
    null,
  );

  // ── 8) 神煞（把大运/流年位置码喂进去：D7 多查法并存，这里只是同一套规则多给几个槽位）──
  const liunianGz = yearGZ(refYear, true);
  const dayunGz = yun && Array.isArray(yun.dayun) ? yun.dayun.map((d) => d.gz) : [];
  const shensha = guard(
    warnings,
    'computeShensha(大运/流年)',
    () => computeShensha({
      pillars: pill.pillars,
      sex: norm.sex,
      extraPositions: { dayun: dayunGz, liunian: [liunianGz] },
    }),
    shenshaBase,
  );

  // ── 9) 附加盘（胎元/胎息/命宫/身宫/人元司令/节气文本）──
  const extrasRaw = guard(
    warnings,
    'buildExtras',
    () => buildExtras({
      pillars: pill.pillars,
      civil: norm.civil,
      jieqiSource: norm.jieqiSource,
      rysl: norm.rysl,
      jieqi: pill.jieqi,
    }),
    null,
  );

  // ── 10) 农历（展示用）──
  const lunar = guard(
    warnings,
    'solarToLunar',
    () => solarToLunar({ y: norm.civil.y, m: norm.civil.m, d: norm.civil.d }),
    null,
  );

  // ── 11) 组装四柱（渲染层直接读 pillars[].ss / cg / cgss / changSheng / …）──
  const pillars = pill.pillars.map((p, i) => {
    const o = { pos: p.pos, gz: p.gz, gan: p.gan, zhi: p.zhi };
    if (der) {
      o.ss = der.ss[i];
      o.cg = der.cg[i];
      o.cgss = der.cgss[i];
      o.changSheng = der.changSheng[i];
      o.ziZuo = der.ziZuo[i];
      o.nayin = der.nayin[i];
    }
    // 各柱自身旬空（derive.kongWang(gz)）：chart.derive.kongWang 另存年柱法/日柱法两种口径
    o.kongWang = guard(warnings, `kongWang(${p.gz})`, () => kongWangOfGz(p.gz), '');
    o.shensha = shensha && Array.isArray(shensha.byPillar) ? (shensha.byPillar[i] || []) : [];
    return o;
  });

  // ── 12) 附加盘整形：渲染层约定 {gz, nayin}；契约 §3.11 的 minggua/chengGu 无本地表 → null（不臆造）──
  const extras = extrasRaw
    ? {
      taiyuan: { gz: extrasRaw.taiyuan, nayin: extrasRaw.nayin.taiyuan },
      taixi: { gz: extrasRaw.taixi, nayin: extrasRaw.nayin.taixi },
      minggong: { gz: extrasRaw.minggong, nayin: extrasRaw.nayin.minggong },
      shenggong: { gz: extrasRaw.shenggong, nayin: extrasRaw.nayin.shenggong },
      minggua: null,
      chengGu: null,
      rysl: extrasRaw.rysl,
      jieqiText: extrasRaw.jieqiText,
      term: extrasRaw.term,
      status: extrasRaw.status,
    }
    : {
      taiyuan: null,
      taixi: null,
      minggong: null,
      shenggong: null,
      minggua: null,
      chengGu: null,
      rysl: null,
      jieqiText: '',
    };

  // ── 13) 出处台账（D10）：给 --explain 与审计用 ──
  const provBlock = {
    derive: der ? der.prov : null,
    year: pill.prov.year,
    month: pill.prov.month,
    day: pill.prov.day,
    hour: pill.prov.hour,
    jieqi: pill.prov.jieqi,
    dayBoundary: pill.prov.dayBoundary,
    trueSolar: (ts.steps || []).map((s) => s.prov).filter(Boolean),
    shensha: shensha
      ? prov(`${shensha.detail.length} 条`, {
        rule: 'SS-神煞（78 条查法）',
        source: 'data/rules/02-神煞查法-78条.json（《渊海子平》《三命通会》）',
        basis: '起算位（main）取值、查找位（tags）比对；同一神煞多查法并存（D7），全部输出',
      })
      : null,
    relations: rel
      ? prov(`${rel.items.length} 条`, {
        rule: 'REL-干支关系',
        source: 'data/rules/04-干支关系-87条.json（《渊海子平》《三命通会》）',
        basis: '四柱天干两两、地支逐组比对；三合/三会/三刑成局后抑制碎关系',
      })
      : null,
    yun: yun ? yun.prov : null,
    extras: extrasRaw ? extrasRaw.prov : null,
  };

  // ── 14) meta（caveats 在末尾统一去重写入）──
  const dataWarnings = dataSelfCheck();
  const meta = {
    engine: ENGINE.name,
    name: ENGINE.displayName,
    version: ENGINE.version,
    data: dataInfo(norm.jieqiSource),
    jieqiSource: norm.jieqiSource,
    rysl: norm.rysl,
    refYear,
    caseId: input.caseId == null ? null : input.caseId,
    caveats: [],
    warnings,
  };

  // ── 15) chart（reading 由 interpret 填）──
  const inputMode = input.mode == null ? 'solar' : input.mode;
  const chart = {
    meta,
    input: {
      mode: inputMode,
      caliber: input.caliber || null,   // 'zhuqiao' 时启用朱鹊桥口径旺弱判定；缺省 null = 旧行为
      xiaoyunMode: norm.xiaoyunMode,     // 'child'（童限，默认）| 'full'；见 DECISIONS D12

      // input 段回显**用户给的口径**：公历入口回显解析后的 Moment，农历入口回显 lunar 对象；
      // 换算出的公历时刻在 resolved.civil 里（唯一真源，不重复写两处）
      solar: inputMode === 'solar' ? norm.civil : null,
      lunar: input.lunar == null ? null : input.lunar,
      pillars: input.pillars == null ? null : input.pillars,
      sex: norm.sex,
      lng: norm.lng,
      tzOffsetMin: norm.tzOffsetMin,
      truesolar: norm.truesolar,
      lateZi: norm.lateZi,
      jieqiSource: norm.jieqiSource,
      rysl: norm.rysl,
      refYear,
    },
    resolved: {
      civil: norm.civil,
      trueSolar: ts.trueSolar,
      offsetSec: ts.offsetSec,
      steps: ts.steps,
      lunar,
      jieqi: pill.jieqi,
      dayBoundary: pill.dayBoundary,
      notes: norm.notes,
    },
    pillars,
    yun: yun
      ? {
        direction: yun.direction,
        start: yun.start,
        jiaoYun: yun.jiaoYun,
        dayun: yun.dayun,
        xiaoyun: yun.xiaoyun,
        caveats: yun.caveats,
      }
      : null,
    extras,
    derive: der,
    shensha: shensha
      ? {
        byPillar: shensha.byPillar,
        byDayun: shensha.byDayun,
        byLiunian: shensha.byLiunian,
        detail: shensha.detail,
      }
      : null,
    relations: rel,
    prov: provBlock,
    reading: null,
  };

  // ── 16) 旺弱（朱鹊桥口径，仅 caliber:'zhuqiao'）────────────────────
  // 必须在 interpret 之前算：解释层要靠旺弱筛选条目。
  let preStrength = null;
  if ((chart.input && chart.input.caliber) === 'zhuqiao') {
    try {
      preStrength = judgeStrength(chart);
    } catch (e2) {
      warnings.push(`strength(zhuqiao) 失败：${msg(e2)}`);
      preStrength = null;
    }
  }
  // 预挂给 interpret 用（其形参只读 chart，不重算）
  chart.reading = { strength: preStrength };

  // ── 17) 解读（interpret 内部逐段容错，最坏情况也给空 reading + warning）──
  try {
    chart.reading = interpret(chart);
    chart.reading.strength = preStrength;
    // 大运 / 流年 吉凶（展示用，不含出处）
    if (preStrength && preStrength.ok) {
      try {
        chart.reading.fortune = fortuneList(chart, preStrength, (chart.input && chart.input.refYear) || 2026, 10);
        chart.reading.liuyue = liuyueList(chart, preStrength, (chart.input && chart.input.refYear) || 2026);
        chart.reading.analysis = analyze(chart, preStrength, chart.reading.fortune);
        chart.reading.life = lifeReading(chart, preStrength, chart.reading.fortune);
        chart.reading.brief = retrieveAll(chart, preStrength, chart.reading.fortune);
        // reading-book 仅供外部按需调用（渲染器不用），此处不预计算
        chart.reading.book = null;
      } catch (e3) {
        warnings.push(`fortune 失败：${msg(e3)}`);
        chart.reading.fortune = null;
        chart.reading.liuyue = null;
        chart.reading.analysis = null;
        chart.reading.life = null;
      chart.reading.book = null;
        chart.reading.book = null;
        chart.reading.brief = null;
      }
    } else {
      chart.reading.fortune = null;
      chart.reading.liuyue = null;
      chart.reading.analysis = null;
      chart.reading.life = null;
      chart.reading.book = null;
      chart.reading.brief = null;
    }
  } catch (e) {
    warnings.push(`interpret 失败：${msg(e)}`);
    chart.reading = {
      geju: null,
      tiaohou: null,
      relations: rel,
      sixKin: [],
      guji: [],
      notes: [],
      strength: preStrength,
      order: READING_ORDER.slice(),
      warnings: [`interpret 失败：${msg(e)}`],
    };
  }

  // ── 17) caveats：输入说明 + 四柱 + 运程 + 附加 + 口径声明（去重、保序）──
  meta.caveats = dedupe([
    ...norm.notes,
    ...pill.caveats,
    ...(yun && Array.isArray(yun.caveats) ? yun.caveats : []),
    ...(extrasRaw && extrasRaw.status && Array.isArray(extrasRaw.status.notes) ? extrasRaw.status.notes : []),
    CAVEAT_D6,
    ...(refYearGiven ? [] : [`refYear 未提供：取引擎冻结年 ${DEFAULT_REF_YEAR}（不用系统时间，保证确定性）`]),
    ...dataWarnings,
  ]);

  return chart;
}

export { READING_ORDER };
export default cast;
