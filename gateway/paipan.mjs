// Wenzhen Agent Tool v1: strict, zero-dependency adapter around the offline engine.
// It cannot and must not invent missing birth hours. A time-zone name and DST
// support require a separate verified release; v1 accepts fixed UTC+08 only.
import { assertComplete } from './complete.mjs';
import { fingerprint } from './version.mjs';
import { cast, ENGINE } from '../src/index.js';

const FIELDS = new Set([
  'api_version', 'calendar', 'birth_datetime', 'time_precision', 'sex',
  'timezone_offset_minutes', 'longitude', 'true_solar_time', 'late_zi',
  'jieqi_source', 'ref_year', 'lunar_is_leap', 'rysl', 'analysis_school',
]);
const REQUIRED = [
  'api_version', 'calendar', 'birth_datetime', 'time_precision', 'sex',
  'timezone_offset_minutes', 'longitude', 'true_solar_time', 'late_zi',
  'jieqi_source', 'ref_year',
];
const sets = {
  calendar: ['solar','lunar'], time_precision: ['minute','second'],
  sex: ['male','female'], true_solar_time: ['on','off'],
  late_zi: ['on','off'], jieqi_source: ['lunar-js','wz'],
};

export class WenzhenToolError extends Error {
  constructor(code, detail) {
    super(detail); this.code = code; this.name = 'WenzhenToolError';
  }
}
const fail = (code, message) => { throw new WenzhenToolError(code, message); };
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

export function normalizePaipanRequest(r) {
  if (!r || typeof r !== 'object' || Array.isArray(r)) fail('E_INVALID_REQUEST', '必须提供 JSON 对象');
  for (const k of Object.keys(r)) if (!FIELDS.has(k)) fail('E_UNKNOWN_FIELD', '存在不支持的字段');
  for (const k of REQUIRED) if (!has(r, k)) fail('E_MISSING_FIELD', `缺少: ${k}`);
  if (r.api_version !== 'wenzhen.paipan.v1') fail('E_UNSUPPORTED_VERSION', '只支持 wenzhen.paipan.v1');
  for (const [k, valid] of Object.entries(sets)) {
    if (!valid.includes(r[k])) {
      if (k === 'time_precision') fail('E_UNSUPPORTED_TIME_PRECISION', 'v1 需要确定的时分；不能将未知时辰当作 00:00');
      fail('E_INVALID_FIELD', `${k} 必须是 ${valid.join(' / ')}`);
    }
  }
  if (r.rysl !== undefined && !["zipingzhenquan","sanmingtonghui","yuanhaiziping","shenfengtongkao","xingpinghuihai","wanyuwu"].includes(r.rysl)) fail('E_INVALID_FIELD','不支持的人元司令流派');
  if (r.analysis_school !== undefined && !["渊海子平","五行大义","朱鹊桥","子平真诠","梁湘润","all","李顺祥","沈氏子平真诠"].includes(r.analysis_school)) fail('E_INVALID_FIELD','不支持的分析流派');
  if (r.timezone_offset_minutes !== 480) fail('E_UNSUPPORTED_TIMEZONE', 'v1 仅支持 UTC+08 固定偏移，无历史 DST/IANA 口径');
  if (typeof r.longitude !== 'number' || !Number.isFinite(r.longitude) || r.longitude < -180 || r.longitude > 180) {
    fail('E_INVALID_FIELD', 'longitude 必须是 -180..180 范围内有限数值');
  }
  if (!Number.isInteger(r.ref_year) || r.ref_year < 1900 || r.ref_year > 2100) {
    fail('E_INVALID_FIELD', 'ref_year 必须是 1900..2100 整数');
  }
  if (r.calendar === 'lunar') {
    if (!has(r, 'lunar_is_leap') || typeof r.lunar_is_leap !== 'boolean')
      fail('E_MISSING_FIELD', '农历必须显式提供 lunar_is_leap 布尔值');
  } else if (has(r, 'lunar_is_leap')) {
    fail('E_UNKNOWN_FIELD', '公历不能提供 lunar_is_leap');
  }
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})$/.exec(r.birth_datetime);
  if (!m) fail('E_INVALID_DATETIME', 'birth_datetime 必须是无时区后缀的 YYYY-MM-DDTHH:mm:ss');
  const [y, mo, d, h, mi, s] = m.slice(1).map(Number);
  if (r.time_precision === 'minute' && s !== 0) fail('E_INVALID_PRECISION', '分钟精度下秒数必须为00');
  if (h > 23 || mi > 59 || s > 59) fail('E_INVALID_DATETIME', '时分秒超出合法范围');
  const t = { y, m:mo, d, h, mi, s };
  // The engine independently validates calendar dates and leap months.
  return Object.freeze({
    mode: r.calendar,
    solar: r.calendar === 'solar' ? t : null,
    lunar: r.calendar === 'lunar' ? { ...t, isLeap:r.lunar_is_leap } : null,
    sex:r.sex, tzOffsetMin:r.timezone_offset_minutes, lng:r.longitude,
    truesolar:r.true_solar_time === 'on', lateZi:r.late_zi === 'on',
    jieqiSource:r.jieqi_source, rysl:r.rysl || 'zipingzhenquan',
    caliber:'wenzhen', xiaoyunMode:'child', refYear:r.ref_year,
  });
}

export function paipan(request) {
  const normalized = normalizePaipanRequest(request);
  let chart;
  try {
    chart = cast(normalized);
  } catch (error) {
    // Errors contain no user-supplied data. Do not echo private birth details.
    if (error?.code && /^E_/.test(error.code)) throw error;
    const known = /^E_[A-Z_]+/.exec(String(error?.message || ''));
    if (known) fail(known[0], '输入不符合当前计算引擎支持范围');
    fail('E_ENGINE_CALCULATION', '计算失败；请检查输入和系统版本');
  }
  if (!Array.isArray(chart?.pillars) || chart.pillars.length !== 4 ||
      !chart.yun || !Array.isArray(chart.yun.dayun) || chart.yun.dayun.length !== 12) {
    fail('E_INCOMPLETE_CHART', '缺少完整四柱或十二步大运，不得返回成功');
  }
  const warnings = (chart.meta?.warnings || []).map(() => 'E_OPTIONAL_MODULE: 可选模块失败');
  const facts=assertComplete({pillars:chart.pillars,yun:chart.yun,extras:chart.extras,resolved:chart.resolved,provenance:chart.prov});
  return {
    api_version:'wenzhen.paipan.v1',
    status:warnings.length ? 'partial' : 'ok',
    engine:{ name:ENGINE.name, version:ENGINE.version, fingerprint:fingerprint() },
    input: {
      api_version:request.api_version,
      ...(request.rysl !== undefined ? {rysl:request.rysl}:{}),
      ...(request.analysis_school !== undefined ? {analysis_school:request.analysis_school}:{}),
      calendar:request.calendar, birth_datetime:request.birth_datetime,
      time_precision:request.time_precision, sex:request.sex,
      timezone_offset_minutes:request.timezone_offset_minutes,
      longitude:request.longitude, true_solar_time:request.true_solar_time,
      late_zi:request.late_zi, jieqi_source:request.jieqi_source, ref_year:request.ref_year,
      ...(request.calendar === 'lunar' ? { lunar_is_leap:request.lunar_is_leap } : {}),
    },
    facts,
    warnings,
    caveats:chart.meta?.caveats || [],
    scope: {
      status:'mvp',
      parity_reference:'144 frozen 2020 male cases plus 52 public synthetic multi-year/sex/boundary observations; coverage limited to frozen fields',
      start_second_validation:'computed_not_independently_verified',
      full_product_release:false,
      timezone:'fixed UTC+08, not historical DST/IANA',
      traditional_interpretation_validated:false,
    },
  };
}
