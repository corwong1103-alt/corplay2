// src/index.test.mjs —— 集成层自测（node src/index.test.mjs）
// 覆盖：全链路组装、四柱黄金用例（两种口径）、可选模块降级、确定性、渲染可用、错误码。
import { cast, ENGINE, DEFAULT_REF_YEAR, prevNextJie } from './index.js';
import { assert, eq, done } from './util/assert.js';
import { render as renderJson } from './out/render-json.js';
import { render as renderText } from './out/render-text.js';
import { render as renderHtml } from './out/render-html.js';

const base = {
  mode: 'solar', solar: '1990-01-01 00:00', lunar: null, pillars: null,
  sex: 'male', lng: 120.0, tzOffsetMin: 480, truesolar: true, lateZi: false,
  jieqiSource: 'lunar-js', rysl: 'zipingzhenquan', refYear: 2026,
};
const withBase = (patch) => ({ ...base, ...patch });
const gz = (chart) => chart.pillars.map((p) => p.gz).join('/');

// ── 1. 全链路：黄金用例 T0007 ─────────────────────────────────────────
const c = cast(base);
eq(gz(c), '己巳/丙子/丙寅/戊子', 'T0007 四柱');
eq(c.meta.engine, ENGINE.name, 'meta.engine 是引擎名');
eq(c.meta.version, ENGINE.version, 'meta.version 是引擎版本');
eq(c.meta.jieqiSource, 'lunar-js', 'meta.jieqiSource 透传');
eq(c.meta.rysl, 'zipingzhenquan', 'meta.rysl 透传');
eq(c.meta.refYear, 2026, 'meta.refYear 透传');
assert(Array.isArray(c.meta.caveats) && c.meta.caveats.length >= 8, `meta.caveats 有内容（${c.meta.caveats.length} 条）`);
assert(Array.isArray(c.meta.warnings) && c.meta.warnings.length === 0, '正常盘无 warnings');
assert(Array.isArray(c.meta.data.rules) && c.meta.data.rules.length === 9, 'meta.data 台账列 9 份 rules（含 09 判据库）');
assert(c.meta.data.rules.some((p) => p.endsWith('09-朱鹊桥-解释判据.json')), '台账含解读包用的 09 判据库（HB-04/D-02）');
assert(!c.meta.caveats.some((x) => x.includes('≠ 台账')), '台账与实际文件数一致，无常驻警告（HB-04）');
eq(c.meta.data.overrides.used, false, 'lunar-js 口径不加载 wz 覆盖');
assert(c.meta.caveats.some((x) => x.includes('D6')), 'caveats 含 D6 口径声明');

// ── 2. 四柱派生已并入 pillars ─────────────────────────────────────────
eq(c.pillars[2].ss, '元男', '日柱主星按性别给元男');
eq(c.pillars[0].ss, '伤官', '年柱主星（己对丙）');
eq(c.pillars[1].cg.join(''), '癸', '月支子藏干');
eq(c.pillars[0].cg.join(''), '丙庚戊', '年支巳藏干本气在前');
eq(c.pillars[2].changSheng, '长生', '日主丙对日支寅为长生');
eq(c.pillars[0].kongWang, '戌亥', '年柱己巳旬空戌亥');
eq(c.pillars[2].nayin, '炉中火', '日柱丙寅纳音');
assert(c.pillars.every((p) => Array.isArray(p.shensha)), '四柱都带神煞数组');
assert(c.pillars[1].shensha.includes('天乙贵人'), '月柱神煞含天乙贵人');

// ── 3. resolved ────────────────────────────────────────────────────────
eq(c.resolved.civil, { y: 1990, m: 1, d: 1, h: 0, mi: 0, s: 0 }, 'resolved.civil 原样');
eq(c.resolved.trueSolar, c.resolved.civil, 'lng==120 时真太阳时等于民用（D9）');
assert(c.resolved.steps[0] && c.resolved.steps[0].skipped === 'lng==std', 'steps 标注 lng==std 跳过');
eq(c.resolved.lunar.cnYear, '一九八九年', '农历年汉字');
eq(c.resolved.jieqi.prev.name, '冬至', '前一个节气是冬至');
eq(c.resolved.jieqi.next.name, '小寒', '后一个节气是小寒');
assert(typeof c.resolved.dayBoundary.note === 'string' && c.resolved.dayBoundary.note.length > 0, '日界说明存在');
assert(c.resolved.notes.length >= 3, 'normalize 的 notes 进了 resolved.notes');

// ── 4. 运程 ────────────────────────────────────────────────────────────
eq(c.yun.direction, 'backward', '男命阴年逆排');
eq(c.yun.dayun.length, 12, '大运 12 步');
// HB-13：小运默认 child（童限）——1990 生、1998 交首运 → 1990–1998 共 9 步。
// 旧断言「110 步」是默认值，现迁移为 full 模式的期望（见下方三个新断言）。
eq(c.yun.xiaoyun.length, 9, '小运默认 child：1990–1998 共 9 步（HB-13）');
eq(c.yun.xiaoyun[c.yun.xiaoyun.length - 1].year, c.yun.dayun[0].startAt.y, 'child 末柱 = 交首运年 1998');

eq(c.yun.start.age.y, 8, '起运 8 岁（三天折一年）');
eq(c.yun.start.basis, '三天一年', '起运口径写法');
// HB-13：full 保留旧行为（110 柱）；样例盘 A（合成 1993-05-12）child 应为 3 条
const fullChart = cast(withBase({ xiaoyunMode: 'full' }));
eq(fullChart.yun.xiaoyun.length, 110, 'xiaoyunMode=full → 110 柱（旧行为保留）');
assert(fullChart.prov.yun.xiaoyun.value.includes('110 步'), 'full 的 prov 写 110 步');
const sampleA = cast(withBase({ solar: '1993-05-12 02:00' }));
eq(sampleA.yun.xiaoyun.map((x) => x.year).join('/'), '1993/1994/1995', '样例盘 A child → 1993/1994/1995 三条');
eq(sampleA.yun.xiaoyun.length, 3, '样例盘 A child 条数 = max(1, 1995−1993+1) = 3');
assert(c.prov.yun.xiaoyun.value.includes('9 步') && c.prov.yun.xiaoyun.value.includes('童限'), 'child 的 prov 写实际 9 步并标童限');
assert(typeof c.yun.jiaoYun === 'string' && c.yun.jiaoYun.includes('交大运'), '交运文本');
assert(c.yun.caveats.some((x) => x.includes('三天折一年')), '运程 caveats 说明粗略法');

// ── 5. 附加盘 ──────────────────────────────────────────────────────────
eq(c.extras.taiyuan.gz, '丁卯', '胎元 = 月干进一、月支进三');
eq(c.extras.taiyuan.nayin, '炉中火', '胎元纳音');
eq(c.extras.minggong.gz, '己巳', '命宫（月将加时）');
eq(c.extras.rysl.value, '癸', '人元司令：子月 24 天 → 癸');
eq(c.extras.minggua, null, 'minggua 无本地表 → null（不臆造）');
eq(c.extras.chengGu, null, 'chengGu 无本地表 → null（不臆造）');
assert(c.extras.jieqiText.includes('出生于大雪后'), '节气文本');

// ── 6. 解读 ────────────────────────────────────────────────────────────
eq(c.reading.geju.name, '正官格', '格局：月令子藏癸为丙之正官');
eq(c.reading.geju.basis, 'order-based', '格局判据是序判据');
eq(c.reading.tiaohou.yongshen.join(''), '壬戊己', '调候用神壬戊己');
assert(c.reading.relations.items.length > 0, '干支关系有命中');
assert(Array.isArray(c.reading.sixKin) && c.reading.sixKin.length > 0, '六亲落宫非空');
eq(c.reading.guji.length, 1, '穷通宝鉴「论丙生子月」命中 1 条');
eq(c.reading.guji[0].section, '论丙生子月', '古籍章节键');
assert(c.reading.notes.length >= 6, `断语 ≥ 6 条（实际 ${c.reading.notes.length}）`);
assert(c.reading.notes.every((n) => n && n.text && n.rule && n.source), '每条断语都有 text/rule/source');
eq(c.reading.order, ['格局', '用神', '喜忌', '十神落宫', '大运流年', '断语'], '解读顺序固定');
assert(c.reading.order.length === 6, 'order 6 段');
assert(c.reading.warnings.length === 0, '完整盘解读无 warning');

// ── 7. 确定性 ──────────────────────────────────────────────────────────
eq(JSON.stringify(cast(base)), JSON.stringify(cast(base)), '两次 cast 逐字节一致（无时间/随机）');
eq(JSON.stringify(cast(base).reading), JSON.stringify(cast(base).reading), '两次解读一致');

// ── 8. 农历入口 T0016（闰二月）────────────────────────────────────────
const lunarChart = cast(withBase({
  mode: 'lunar', solar: null,
  lunar: { y: 2023, m: 2, d: 25, isLeap: true, h: 16, mi: 28, s: 0 },
  sex: 'female', lng: 103.85, truesolar: true,
}));
eq(gz(lunarChart), '癸卯/丙辰/癸卯/庚申', 'T0016 农历闰二月');
eq(lunarChart.input.sex, 'female', 'input.sex 回显');
eq(lunarChart.input.solar, null, '农历入口 input.solar 为 null（公历时刻在 resolved.civil）');
eq(lunarChart.input.lunar, { y: 2023, m: 2, d: 25, isLeap: true, h: 16, mi: 28, s: 0 }, 'input.lunar 回显入参');
eq(lunarChart.resolved.civil, { y: 2023, m: 4, d: 15, h: 16, mi: 28, s: 0 }, '农历换出的公历在 resolved.civil');
eq(lunarChart.pillars[2].ss, '元女', '日柱主星给元女');
assert(lunarChart.resolved.offsetSec !== 0 || lunarChart.resolved.trueSolar.h !== 16, '非 120°E 做真太阳时修正');

// ── 9. 早晚子时 T0020 / T0021 ─────────────────────────────────────────
const guan = cast(withBase({
  solar: '2023-03-16 23:28', sex: 'female', lng: 103.85, truesolar: false, lateZi: false,
}));
eq(gz(guan), '癸卯/乙卯/甲戌/甲子', 'T0020 lateZi=false 23:00 起进次日');
const kai = cast(withBase({
  solar: '2023-03-16 23:28', sex: 'female', lng: 103.85, truesolar: false, lateZi: true,
}));
eq(gz(kai), '癸卯/乙卯/癸酉/甲子', 'T0021 lateZi=true 作当日夜子时');
assert(guan.resolved.dayBoundary.applied === true, 'lateZi=false 命中 23–24 特区');

// ── 10. truesolar=off T0019 ───────────────────────────────────────────
const noTs = cast(withBase({
  solar: '2023-03-16 17:28', sex: 'female', lng: 103.85, truesolar: false,
}));
eq(gz(noTs), '癸卯/乙卯/癸酉/辛酉', 'T0019 关闭真太阳时');
assert(noTs.resolved.steps[0].skipped === 'truesolar=false', 'steps 标注 truesolar=false');

// ── 11. 两种节气源：T0005/T0010 的已知口径差（D3）─────────────────────
const t0005wz = cast(withBase({ solar: '2024-02-04 16:26', jieqiSource: 'wz' }));
eq(gz(t0005wz), '甲辰/丙寅/戊戌/庚申', 'wz 口径 T0005 = 甲辰');
eq(t0005wz.meta.data.overrides.used, true, 'wz 口径加载覆盖');
assert(t0005wz.meta.data.overrides.applied.includes('立春@2024'), '台账记录 立春@2024 覆盖');
const t0005lj = cast(withBase({ solar: '2024-02-04 16:26' }));
eq(gz(t0005lj), '癸卯/乙丑/戊戌/庚申', 'lunar-js 口径 T0005 差一柱（D3 已知）');
assert(t0005lj.meta.caveats.some((x) => x.includes('16:27:07')), 'lunar-js caveats 写明立春时刻差');
assert(t0005lj.meta.caveats.some((x) => x.includes('wz')), 'caveats 给出 wz 备选');

// ── 12. 节气归一：中气 → 节（给 buildYun 吃真实天数）─────────────────
const jieOnly = prevNextJie(c.resolved.jieqi, 'lunar-js');
assert(jieOnly.prev.name === '大雪', `prev 归一到节：大雪（实际 ${jieOnly.prev.name}）`);
assert(jieOnly.next.name === '小寒', `next 归一到节：小寒（实际 ${jieOnly.next.name}）`);
eq(c.yun.start.daysToJie, 24.53, '起运按真实到节天数 24.53（非平均间距）');

// ── 13. refYear 缺省 ──────────────────────────────────────────────────
const noRef = cast(withBase({ refYear: undefined }));
eq(noRef.meta.refYear, DEFAULT_REF_YEAR, 'refYear 缺省取引擎冻结年');
assert(noRef.meta.caveats.some((x) => x.includes('refYear')), '缺省 refYear 写进 caveats');

// ── 14. 错误码 ────────────────────────────────────────────────────────
let err = null;
try { cast(withBase({ solar: '2023-02-30 00:00' })); } catch (e) { err = e.message; }
assert(err && err.startsWith('E_INVALID_DATE'), '2/30 → E_INVALID_DATE（实际 ' + err + '）');
err = null;
try { cast(withBase({ sex: 'x' })); } catch (e) { err = e.message; }
assert(err && err.startsWith('E_INVALID_SEX'), 'sex 非法 → E_INVALID_SEX');
err = null;
try { cast(withBase({ mode: 'pillars', solar: null, pillars: { year: '己巳', month: '丙子', day: '丙寅', hour: '戊子', sex: 'male' } })); } catch (e) { err = e.message; }
assert(err && err.startsWith('E_MODE_PILLARS'), 'mode=pillars → E_MODE_PILLARS（anticipate.js 未交付）');
err = null;
try { cast(null); } catch (e) { err = e.message; }
assert(err && err.startsWith('E_INVALID_INPUT'), 'cast(null) → E_INVALID_INPUT');

// ── 15. 渲染层可用（集成后的 chart 不缺字段）─────────────────────────
const json = renderJson(c);
let parsed = null;
try { parsed = JSON.parse(json); } catch (e) { parsed = null; }
assert(parsed !== null, 'render-json 输出可 JSON.parse');
eq(parsed.pillars.length, 4, 'json 里 4 柱');
assert(parsed.reading.notes.length >= 6, 'json 里断语 ≥ 6');
const text = renderText(c);
assert(text.includes('八字排盘') && text.includes('解读') && text.includes('关键出处'), 'render-text 含抬头/解读/出处');
assert(text.includes('正官格'), 'render-text 显示格局');
const html = renderHtml(c);
assert(html.includes('</html>'), 'render-html 是完整文档');
assert(!/https?:\/\//.test(html), 'render-html 无外链 URL');
assert(!/<link|<script|src=/i.test(html), 'render-html 无 link/script/src');
assert(html.includes('正官格'), 'render-html 有格局内容');

// ── 16. 小运/大运与闰年月：女性阳年顺排 ───────────────────────────────
eq(lunarChart.yun.direction, 'forward', '女命阴年（癸卯年干癸为阴）顺排');
eq(lunarChart.yun.dayun.length, 12, '农历盘大运 12 步');

done('index');
