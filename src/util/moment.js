// 时间模型：民用墙钟 {y,m,d,h,mi,s}，无时区语义。全部纯函数。
export const pad = (n, w = 2) => String(n).padStart(w, '0');

export function mk(y, m, d, h = 0, mi = 0, s = 0) {
  return { y, m, d, h, mi, s };
}
export function clone(t) { return { y: t.y, m: t.m, d: t.d, h: t.h, mi: t.mi, s: t.s }; }
export function fmt(t) {
  return `${t.y}-${pad(t.m)}-${pad(t.d)} ${pad(t.h)}:${pad(t.mi)}:${pad(t.s)}`;
}
export function fmtMin(t) { return `${t.y}-${pad(t.m)}-${pad(t.d)} ${pad(t.h)}:${pad(t.mi)}`; }
export function parse(str) {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?$/.exec(String(str).trim());
  if (!m) throw new Error('E_INVALID_DATE: ' + str);
  return mk(+m[1], +m[2], +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
}
// 分钟粒度键（本站口径：节气判定与日期比较都按分钟）
export function minuteKey(t) {
  return t.y * 1e8 + t.m * 1e6 + t.d * 1e4 + t.h * 100 + t.mi;
}
export function epochSec(t) {
  return Math.floor(Date.UTC(t.y, t.m - 1, t.d, t.h, t.mi, t.s) / 1000);
}
export function epochDay(t) {
  return Math.floor(Date.UTC(t.y, t.m - 1, t.d) / 86400000);
}
export function fromEpochSec(sec) {
  const d = new Date(sec * 1000);
  return mk(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds());
}
export function addSec(t, delta) { return fromEpochSec(epochSec(t) + Math.round(delta)); }
export function addMinutes(t, delta) { return addSec(t, delta * 60); }
export function diffMin(a, b) { return Math.round((epochSec(a) - epochSec(b)) / 60); }
export function cmpMin(a, b) { return minuteKey(a) - minuteKey(b); }
export function inYear(t, y) { return t.y === y; }
export const DAYS = ['日', '一', '二', '三', '四', '五', '六'];
export function weekday(t) { return DAYS[new Date(Date.UTC(t.y, t.m - 1, t.d)).getUTCDay()]; }
