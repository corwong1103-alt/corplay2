// src/out/render-json.js
// ─────────────────────────────────────────────────────────────
// 渲染层：JSON 报告（契约 §3.17）
//   export function render(chart): string
//
// 约束
//   · 零运行时依赖：只用本地 ES 模块，无任何 IO / 网络 / 时间 / 随机
//   · 确定性：同一 chart 两次渲染逐字节相同
//   · 字段顺序稳定：按「级别 → 语义」固定键序，未登记字段按字典序追加
//   · 输出必须能被 JSON.parse 回读；不丢字段、不改值
//
// 实现要点
//   1) 只重排键，不重写值：数字/字符串/null 原样保留，undefined 键被丢弃
//      （JSON.stringify 本来就丢弃 undefined，这里先过滤以保证键序判定一致）
//   2) 出处对象 {value, rule, source, basis} 统一按此序输出（见 util/prov.js）
//   3) 数组元素沿用其所属字段的键序（pillars / notes / dayun …）
//   4) 未登记的对象键按字典序输出，因此新版引擎新增字段也不会破坏稳定性
// ─────────────────────────────────────────────────────────────

// 各级对象的固定键序。键名为父级属性名；'root' 为 chart 顶层。
// 未列出的键按字典序排在已列出键之后。
const ORDERS = {
  root: ['meta', 'input', 'resolved', 'pillars', 'yun', 'extras', 'reading'],

  // 出处：任何 prov() 包装对象都按此序
  prov: ['value', 'rule', 'source', 'basis'],

  meta: ['engine', 'name', 'version', 'jieqiSource', 'rysl', 'refYear', 'caseId', 'caveats'],
  input: ['mode', 'solar', 'lunar', 'pillars', 'sex', 'lng', 'tzOffsetMin', 'truesolar', 'lateZi', 'jieqiSource', 'rysl', 'refYear'],

  resolved: ['civil', 'trueSolar', 'offsetSec', 'steps', 'lunar', 'jieqi', 'dayBoundary', 'notes'],
  steps: ['name', 'deltaSec', 'note', 'skipped'],
  solar: ['y', 'm', 'd', 'h', 'mi', 's'],
  civil: ['y', 'm', 'd', 'h', 'mi', 's'],
  trueSolar: ['y', 'm', 'd', 'h', 'mi', 's'],
  at: ['y', 'm', 'd', 'h', 'mi', 's'],
  start: ['y', 'm', 'd', 'h', 'mi', 's', 'basis'],
  term: ['name', 'at', 'idx'],
  prev: ['name', 'at', 'idx'],
  next: ['name', 'at', 'idx'],
  jieqi: ['prev', 'next'],
  lunar: ['y', 'm', 'd', 'isLeap', 'h', 'mi', 's', 'cnm', 'cnd', 'cnYear'],
  dayBoundary: ['lateZi', 'applied', 'note'],

  pillars: ['pos', 'gz', 'gan', 'zhi', 'ss', 'cg', 'cgss', 'changSheng', 'ziZuo', 'kongWang', 'nayin', 'shensha'],
  kongWang: ['byYear', 'byDay'],

  yun: ['direction', 'start', 'jiaoYun', 'dayun', 'xiaoyun', 'caveats'],
  dayun: ['startAge', 'endAge', 'gz', 'ss', 'ssZhi'],
  xiaoyun: ['year', 'gz'],

  extras: ['taiyuan', 'taixi', 'minggong', 'shenggong', 'minggua', 'chengGu', 'rysl', 'jieqiText'],
  gzObj: ['gz', 'nayin'],
  taiyuan: ['gz', 'nayin'],
  taixi: ['gz', 'nayin'],
  minggong: ['gz', 'nayin'],
  shenggong: ['gz', 'nayin'],
  chengGu: ['weight', 'poem'],
  rysl: ['value', 'school', 'source'],

  shensha: ['byPillar', 'byDayun', 'detail'],
  detail: ['name', 'pillars', 'rule', 'source'],

  reading: ['geju', 'tiaohou', 'relations', 'sixKin', 'guji', 'notes', 'order'],
  geju: ['name', 'path', 'basis', 'rule', 'source', 'confidence'],
  tiaohou: ['yongshen', 'tou', 'cang', 'source'],
  relations: ['items', 'summary'],
  items: ['kind', 'pair', 'positions', 'source'],
  summary: ['gan', 'zhi'],
  sixKin: ['kind', 'gong', 'shishen', 'kin'],
  guji: ['book', 'section', 'text', 'hits'],
  hits: ['term', 'inChart'],
  notes: ['text', 'rule', 'source', 'basis'],
  order: []
};

function isPlainObject(v) {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}

// 根据对象自身形状与父级字段名决定键序
function preferredKeys(obj, ctx) {
  const keys = Object.keys(obj);
  // 出处包装对象优先按 prov 序（要求同时具备 value/rule/source）
  if (keys.indexOf('value') > -1 && keys.indexOf('rule') > -1 && keys.indexOf('source') > -1) {
    return ORDERS.prov;
  }
  return ORDERS[ctx] || [];
}

/**
 * 重建值：数组逐项、对象按键序、原始值原样。
 * @param {*} value 任意 JSON 值
 * @param {string} ctx 父级字段名（数组元素沿用该名）
 */
function order(value, ctx) {
  if (Array.isArray(value)) return value.map((item) => order(item, ctx));
  if (!isPlainObject(value)) return value;

  const present = Object.keys(value).filter((k) => value[k] !== undefined);
  const pref = preferredKeys(value, ctx);
  const ordered = pref.filter((k) => present.indexOf(k) > -1);
  const rest = present.filter((k) => ordered.indexOf(k) < 0).sort();

  const out = {};
  for (const k of ordered) out[k] = order(value[k], k);
  for (const k of rest) out[k] = order(value[k], k);
  return out;
}

/**
 * 契约 §3.17：渲染为 JSON 字符串。
 * @param {object} chart meta/input/resolved/pillars/yun/extras/reading
 * @returns {string} 2 空格缩进的 JSON，末尾一个换行
 */
export function render(chart) {
  if (!isPlainObject(chart)) throw new Error('E_CHART: render-json 需要 chart 对象');
  if (!Array.isArray(chart.pillars)) throw new Error('E_CHART: chart.pillars 必须是数组');
  return JSON.stringify(order(chart, 'root'), null, 2) + '\n';
}
