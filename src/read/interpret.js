// src/read/interpret.js —— 解读组装（契约 §3.16）
//
// 职责：把已算好的盘（pillars / resolved / yun / extras / derive / shensha / relations / prov）
//       翻成「解读」：格局、调候用神、干支关系、六亲落宫、古籍条文，以及一组**带出处**的断语。
//
// 断语规则（D10）：
//   · 每条断语必须走 util/prov.js 的 prov(text,{rule,source,basis})；缺 rule/source 的断言不进输出，
//     记进 reading.warnings（宁可少一条，也不给无出处的结论）。
//   · 至少 6 条：盘面事实（四柱/节气/日界）、格局、用神、喜忌、人元司令、六亲、大运、流年、
//     关系、神煞、五行、古籍各自独立，任一子模块失败都不会让断语少于 6 条。
//
// 铁律：纯函数；不打印、不写文件、不读当前时间、不用随机数；只读 chart，不重算排盘。
import { prov } from '../util/prov.js';
import { fmtMin, pad } from '../util/moment.js';
import { yearGZ } from '../cal/gz.js';
import { pickGeju } from './geju.js';
import { tiaohou } from './tiaohou.js';
import { sixKin } from './sixkin.js';
import { matchGuji } from './guji.js';
import { computeRelations } from '../core/relations.js';
import { explainZQ } from './explain-zq.js';
import { judgeRelationsZQ } from './relations-zq.js';

// 契约 §3.16 固定的解读顺序
export const ORDER = Object.freeze(['格局', '用神', '喜忌', '十神落宫', '大运流年', '断语']);

const POS_LABEL = ['年柱', '月柱', '日柱', '时柱'];
const SEX_LABEL = { male: '男', female: '女' };

// 兜底出处（仅当 chart.prov 缺失时使用；都是真实规则/数据来源，不是编的）
const FALLBACK = Object.freeze({
  gz: { rule: 'GZ-四柱', source: '干支历：年以立春、月以节、日连续纪日、时五鼠遁', basis: '各柱推导见 chart.prov.year/month/day/hour' },
  jieqi: { rule: 'JQ-节气定位', source: '节气表 data/jieqi/jieqi-1900-2100.json', basis: '分钟粒度定位出生前后的节气' },
  dayBoundary: { rule: 'DB-日界', source: '本站口径（docs/DECISIONS.md D4）', basis: '23:00 起以 lateZi 裁决日柱' },
  shensha: { rule: 'SS-神煞（78 条查法）', source: 'data/rules/02-神煞查法-78条.json', basis: '78 条查法逐条计算，多查法并存（D7）' },
  relationNone: { rule: 'REL-无关系', source: 'data/rules/04-干支关系-87条.json', basis: '87 条关系全量匹配后无命中' },
  relationSome: { rule: 'REL-干支关系', source: 'data/rules/04-干支关系-87条.json（《渊海子平》《三命通会》）', basis: '四柱天干两两、地支逐组比对；明细逐条带 04 表条目号' },
  yun: { rule: 'YUN-大运顺逆·起运', source: '《渊海子平·论大运》＋古法三天折一年', basis: '阳男阴女顺排、阴男阳女逆排；起运按 1 日折 120 日龄' },
  liunian: { rule: 'YUN-流年', source: '干支纪年（立春换年）', basis: 'refYear 显式传入，不使用系统时间' },
  counts: { rule: 'CT-五行计数', source: '本站口径（docs/CONTRACT.md §3.7 counts）', basis: 'wx/yy 计天干与地支本气；wxCang/yyCang 计天干与全部藏干；不作力量评分（D6）' },
});

const msg = (e) => (e && e.message ? e.message : String(e));

function posLabel(i) { return POS_LABEL[i] || `位${i}`; }

// 从 chart.prov 取一条 prov 的 {rule,source,basis}；缺失时回落兜底
function metaOf(p, fallback) {
  if (p && typeof p === 'object' && p.rule && p.source) {
    return { rule: p.rule, source: p.source, basis: p.basis || '' };
  }
  return { ...fallback };
}

/**
 * 组装解读。
 * @param {object} chart cast() 产物（至少需要 pillars；其余字段缺失时跳过对应断语）
 * @returns {{geju,tiaohou,relations,sixKin,guji,notes,order,warnings}}
 */
export function interpret(chart) {
  if (!chart || typeof chart !== 'object' || Array.isArray(chart)) {
    throw new Error('E_CHART: interpret 需要 chart 对象');
  }
  const ps = chart.pillars;
  if (!Array.isArray(ps) || ps.length !== 4) throw new Error('E_CHART: chart.pillars 必须是 4 柱');

  const warnings = [];
  const notes = [];
  const add = (text, meta) => {
    if (!text) return;
    try {
      const p = prov(String(text), meta); // 缺 rule/source 直接抛 E_PROV
      notes.push({ text: p.value, rule: p.rule, source: p.source, basis: p.basis });
    } catch (e) {
      warnings.push(`断语未产出（${msg(e)}）：${String(text).slice(0, 40)}`);
    }
  };

  const input = chart.input || {};
  const resolved = chart.resolved || {};
  const extras = chart.extras || {};
  const yun = chart.yun || null;
  const shensha = chart.shensha || null;
  const der = chart.derive || null;
  const provBlock = chart.prov || {};

  const sex = input.sex === 'female' ? 'female' : 'male';
  const sexLabel = SEX_LABEL[sex];
  const dayPillar = ps[2];
  const monthPillar = ps[1];
  const dayGan = dayPillar.gan || String(dayPillar.gz || '')[0];
  const monthZhi = monthPillar.zhi || String(monthPillar.gz || '')[1];
  const gz4 = ps.map((p) => p.gz).join(' ');

  // ── 1) 盘面事实：四柱 ──
  add(
    `四柱 ${gz4}（${sexLabel}命）；日主 ${dayGan}，以日干为「我」取十神`,
    metaOf(provBlock.year, FALLBACK.gz),
  );

  // ── 2) 盘面事实：节气与月建 ──
  const jq = resolved.jieqi || {};
  const trueSolar = resolved.trueSolar;
  if (jq.prev && jq.next) {
    const when = trueSolar ? `真太阳时 ${fmtMin(trueSolar)} ` : '';
    add(
      `${when}处「${jq.prev.name}」之后、「${jq.next.name}」之前；月支 ${monthZhi}（月柱 ${monthPillar.gz}），年柱 ${ps[0].gz} 以立春为界`,
      metaOf(provBlock.jieqi, FALLBACK.jieqi),
    );
  }

  // ── 3) 盘面事实：日界 ──
  const db = resolved.dayBoundary;
  if (db && db.note) {
    add(`日界：${db.note}`, metaOf(provBlock.dayBoundary, FALLBACK.dayBoundary));
  }

  // ── 4) 格局（D6 序判据）──
  let geju = null;
  try {
    geju = pickGeju({ pillars: ps, rysl: extras.rysl, opts: {} });
  } catch (e) {
    warnings.push(`pickGeju 失败：${msg(e)}`);
  }
  if (geju) {
    const path = Array.isArray(geju.path) && geju.path.length ? geju.path.join(' → ') : '';
    add(
      `格局取「${geju.name}」${path ? `：${path}` : ''}`,
      {
        rule: geju.rule,
        source: geju.source,
        basis: `order-based（D6 序判据）；置信 ${geju.confidence}`,
      },
    );
  }

  // ── 5) 调候用神 ──
  let th = null;
  try {
    th = tiaohou(dayGan, monthZhi, ps);
  } catch (e) {
    warnings.push(`tiaohou 失败：${msg(e)}`);
  }
  if (th) {
    const tou = Array.isArray(th.tou) ? th.tou : [];
    const cang = Array.isArray(th.cang) ? th.cang : [];
    const where = [];
    if (tou.length) where.push(`天干已透 ${tou.join('')}`);
    if (cang.length) where.push(`藏于地支 ${cang.join('')}`);
    add(
      `调候用神：${th.yongshen.join('、')}（${th.source}）${where.length ? `；${where.join('，')}` : '；四柱未现'}`,
      metaOf(th.prov, {
        rule: 'TH-调候用神',
        source: th.source,
        basis: `以日干${dayGan}加月支${monthZhi}查穷通宝鉴调候表`,
      }),
    );

    // ── 6) 喜忌（只给调候喜用，不评力量 → 不列忌神）──
    add(
      `喜用取调候用神 ${th.yongshen.join('、')}；本引擎不做五行力量评分，故不列忌神（D6）`,
      {
        rule: 'TH-喜忌（调候）',
        source: th.source,
        basis: '以《穷通宝鉴》调候用神为喜用；忌神需五行力量权衡，D6 明确不制造假精确',
      },
    );
  }

  // ── 7) 人元司令（月令人元用事）──
  const rysl = extras.rysl;
  if (rysl && rysl.value) {
    const schoolName = {
      zipingzhenquan: '子平真诠', sanmingtonghui: '三命通会', yuanhaiziping: '渊海子平',
      shenfengtongkao: '神峰通考', xingpinghuihai: '星平会海', wanyuwu: '万育吾',
    }[rysl.school] || rysl.school;
    const days = typeof rysl.daysAfterJie === 'number' ? `${rysl.daysAfterJie} 日` : '交节后天数未知';
    add(
      `人元司令（${schoolName}）：月支 ${monthZhi}，交节后 ${days} → ${rysl.value} 司令`,
      metaOf(extras.prov && extras.prov.rysl, {
        rule: `05-人元司令·${schoolName}分日诀`,
        source: rysl.source || 'data/rules/05-人元司令-6家.json',
        basis: '按交节后天数落段取本月人元用事之干',
      }),
    );
  }

  // ── 8) 十神落宫（六亲）：年/月/日/时四宫各一条 ──
  let kin = [];
  try {
    kin = sixKin(ps, sex);
  } catch (e) {
    warnings.push(`sixKin 失败：${msg(e)}`);
  }
  if (Array.isArray(kin) && kin.length) {
    const pick = (pos, from) => kin.find((k) => k && k.kind === '亲属' && k.pos === pos && k.from === from);
    const jobs = [
      ['year', '干', '年柱'],
      ['month', '干', '月柱'],
      ['day', '藏干', '日支'],
      ['hour', '干', '时柱'],
    ];
    for (const [pos, from, label] of jobs) {
      const e = pick(pos, from);
      if (!e) continue;
      const kinText = Array.isArray(e.kin) ? e.kin.join('、') : String(e.kin || '');
      add(
        `${label}（${e.gong}）见${e.shishen}：${kinText}${from === '藏干' ? '（藏干）' : ''}`,
        metaOf(e.prov, { rule: `SK-亲属-${e.shishen}`, source: '子平法·六亲取象', basis: `宫位${e.gong}·日主${dayGan}见${e.shishen}` }),
      );
    }
  }

  // ── 9) 大运（顺逆/起运/交运）──
  if (yun && yun.direction) {
    const dirLabel = yun.direction === 'forward' ? '顺行' : '逆行';
    const start = yun.start || {};
    const age = start.age || {};
    const startText = start.y ? `${start.y}-${pad(start.m)}-${pad(start.d)}` : '（起运日未知）';
    const ageText = typeof age.y === 'number' ? `${age.y}年${age.m || 0}月${age.d || 0}天` : '';
    add(
      `大运${dirLabel}：起运 ${startText}${ageText ? `（${ageText}）` : ''}，${start.basis || '三天一年'}；${yun.jiaoYun || ''}`,
      metaOf(provBlock.yun && provBlock.yun.start, FALLBACK.yun),
    );

    // ── 10) 流年（refYear 显式传入，不用系统时间）──
    const refYear = input.refYear;
    if (Number.isInteger(refYear)) {
      const gz = yearGZ(refYear, true);
      add(`流年 ${gz}（${refYear} 年）`, metaOf(null, { ...FALLBACK.liunian, basis: `${FALLBACK.liunian.basis}；本例 refYear=${refYear}` }));
    }
  }

  // ── 11) 干支关系（六合/三合/冲/刑/害/破/天干合冲…）──
  let relations = chart.relations;
  if (!relations) {
    try {
      relations = computeRelations(ps);
    } catch (e) {
      warnings.push(`computeRelations 失败：${msg(e)}`);
      relations = { items: [], summary: { gan: [], zhi: [] } };
    }
  }
  const items = Array.isArray(relations.items) ? relations.items : [];
  if (items.length) {
    const text = items.slice(0, 6).map((it) => {
      const labels = Array.isArray(it.labels) && it.labels.length
        ? it.labels.join('·')
        : (Array.isArray(it.positions) ? it.positions.map(posLabel).join('·') : '');
      return `${it.kind}：${it.pair}${labels ? `（${labels}）` : ''}`;
    }).join('；');
    add(
      `四柱干支关系 ${items.length} 组 —— ${text}${items.length > 6 ? ' …' : ''}`,
      metaOf(null, FALLBACK.relationSome),
    );
  } else {
    add(`四柱天干地支两两之间未见合、冲、刑、害、破（87 条关系全量匹配无命中）`, metaOf(null, FALLBACK.relationNone));
  }

  // ── 12) 神煞 ──
  if (shensha && Array.isArray(shensha.detail)) {
    const d = shensha.detail;
    if (d.length) {
      const text = d.slice(0, 6).map((x) => `${x.name}（${(x.pillars || []).join('、')}）`).join('、');
      add(
        `神煞查法命中 ${d.length} 条 —— ${text}${d.length > 6 ? ' …' : ''}；每条查法与出处见 chart.shensha.detail`,
        {
          rule: 'SS-神煞（78 条查法）',
          source: (d[0] && d[0].source) || FALLBACK.shensha.source,
          basis: `${FALLBACK.shensha.basis}；本盘命中 ${d.length} 条，多查法并存（D7）`,
        },
      );
    } else {
      add('四柱未见 02 表所载神煞（78 条查法全量未命中）', metaOf(null, FALLBACK.shensha));
    }
  }

  // ── 13) 五行/阴阳计数（只报数，不评分）──
  const counts = (der && der.counts) || null;
  if (counts && counts.wx) {
    const fmtWx = (o) => Object.keys(o).map((k) => `${k}${o[k]}`).join(' ');
    const wx = fmtWx(counts.wx);
    const wxCang = counts.wxCang ? fmtWx(counts.wxCang) : '';
    add(
      `五行（天干+地支本气）：${wx}${wxCang ? `；含藏干：${wxCang}` : ''}`,
      metaOf(null, FALLBACK.counts),
    );
  }

  // ── 14) 古籍条文（穷通宝鉴索引）──
  let guji = [];
  try {
    guji = matchGuji({ pillars: ps, geju });
  } catch (e) {
    warnings.push(`matchGuji 失败：${msg(e)}`);
  }
  if (Array.isArray(guji) && guji.length) {
    const g = guji[0];
    const hits = Array.isArray(g.hits) && g.hits.length
      ? g.hits.map((h) => `${h.term}（${h.inChart}）`).join('、')
      : '调候用神未现于四柱';
    add(
      `《${g.book}》${g.section}：${hits}`,
      metaOf(g.prov, {
        rule: 'GJ-古籍索引',
        source: `${g.book}·${g.section}`,
        basis: `索引键 论${dayGan}生${monthZhi}月`,
      }),
    );
  }

  // ── 朱鹊桥/渊海子平 解释层（仅 caliber:'zhuqiao' 时启用）──────────────
  // 架构约定：排盘与格局走问真口径（上面已完成），本段只补「解释来源」。
  let zqExplain = null;
  let zqRelations = null;
  const cal = chart.input && chart.input.caliber;
  if (cal === 'zhuqiao') {
    try {
      zqRelations = judgeRelationsZQ(chart);
      if (zqRelations.ok) {
        for (const it of zqRelations.items.filter((x) => x.huaJudgement === '合而不化').slice(0, 5)) {
          add(`${it.pair} 合而不化：${(it.reason || []).join('；')}；${it.binding || ''}`, {
            rule: 'ZQ-CJ-HECHONGXING-01/02',
            source: '朱鹊桥·子平命理初阶',
            basis: '合化两条件 + 合而不化扣八成 — 书P.33/P.35-36',
          });
        }
        for (const it of zqRelations.items.filter((x) => x.tuChong).slice(0, 3)) {
          add(`${it.pair} 土冲土：${it.tuChongNote}`, {
            rule: 'ZQ-CJ-STRENGTH-08', source: '朱鹊桥·子平命理初阶',
            basis: '土星相冲只去余气、主气反纯 — 书P.44',
          });
        }
        for (const w of zqRelations.warnings) warnings.push(`合冲刑：${w}`);
      }
    } catch (e) {
      warnings.push(`合冲刑（朱鹊桥）判定失败：${msg(e)}`);
    }
  }
  if (cal === 'zhuqiao') {
    try {
      const r = explainZQ({ ...chart, reading: { geju, strength: chart.reading && chart.reading.strength } }, { limit: 20 });
      if (r.ok) {
        zqExplain = r;
        for (const it of r.items.slice(0, 8)) {
          add(`【朱鹊桥·${it.book} P${it.book_page}】${it.title}：${String(it.text).split('\n')[0]}`, {
            rule: it.prov.rule,
            source: it.prov.source,
            basis: it.prov.basis,
          });
        }
        if (r.warnings && r.warnings.length) for (const w of r.warnings) warnings.push(`朱鹊桥解释：${w}`);
      } else {
        warnings.push(`朱鹊桥解释检索未生效：${(r.warnings || []).join('；')}`);
      }
    } catch (e) {
      warnings.push(`朱鹊桥解释检索失败：${msg(e)}`);
    }
  }

  return {
    geju,
    tiaohou: th,
    relations,
    sixKin: kin,
    guji,
    zqExplain,
    zqRelations,
    notes,
    order: ORDER.slice(),
    warnings,
  };
}

export default interpret;
