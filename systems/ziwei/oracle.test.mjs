import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { castZiwei } from './ziwei.mjs';
import { oraclePlace } from './oracle.mjs';

const tables = JSON.parse(readFileSync(new URL('./ziwei-book-tables.json', import.meta.url), 'utf8'));
const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

test('placement tables keep the 30-day bijection and verse anchors', () => {
  const anchors = {
    水二局: { 1: '丑', 2: '寅' }, // 坎水宫中二岁行，初一起丑初二寅
    木三局: { 1: '辰', 2: '丑' }, // 初一起龙初二牛
    金四局: { 1: '亥', 2: '辰' }, // 初一寻猪初二龙
    土五局: { 1: '午', 2: '亥' }, // 初一午上二亥宫
    火六局: { 2: '午', 4: '辰' }, // 初二骑马初四龙
  };
  for (const [bureau, map] of Object.entries(tables.tables)) {
    const days = Object.keys(map).map(Number).sort((a, b) => a - b);
    assert.deepEqual(days, Array.from({ length: 30 }, (_, i) => i + 1), bureau + ' covers days 1..30 exactly');
    for (const [day, branch] of Object.entries(anchors[bureau] ?? {})) {
      assert.equal(map[day], branch, bureau + ' day ' + day + ' verse anchor');
    }
  }
  assert.ok(tables.corrections.length >= 1, 'electronic-edition defects stay on record');
});

const MAIN_STARS = ['紫微', '天机', '太阳', '武曲', '天同', '廉贞', '天府', '太阴', '贪狼', '巨门', '天相', '天梁', '七杀', '破军'];

function compare(request) {
  const result = castZiwei(request);
  const c = result.chart;
  const lunar = c.rawDates.lunarDate;
  if (lunar.isLeap) return null; // 闰月口径由专项测试覆盖
  const yearly = c.rawDates.chineseDate.yearly;
  const oracle = oraclePlace({
    lunarMonth: lunar.lunarMonth, lunarDay: lunar.lunarDay, lunarYearStem: yearly[0],
    yearBranch: yearly[1], isLeapMonth: lunar.isLeap, timeIndex: request.time_index,
  });
  const mutagenStar = {};
  for (const palace of c.palaces) {
    for (const star of [...(palace.majorStars ?? []), ...(palace.minorStars ?? [])]) {
      if (star.mutagen) mutagenStar[star.mutagen] = star.name;
    }
  }
  const diffs = [];
  if (oracle.soul_palace.branch !== c.earthlyBranchOfSoulPalace) diffs.push('soul ' + oracle.soul_palace.branch + '<>' + c.earthlyBranchOfSoulPalace);
  if (oracle.body_palace.branch !== c.earthlyBranchOfBodyPalace) diffs.push('body ' + oracle.body_palace.branch + '<>' + c.earthlyBranchOfBodyPalace);
  if (oracle.bureau.name !== c.fiveElementsClass) diffs.push('bureau ' + oracle.bureau.name + '<>' + c.fiveElementsClass);
  for (const star of MAIN_STARS) {
    if (oracle.star_branches[star] !== c.palaces.find(p => p.majorStars?.some(s => s.name === star))?.earthlyBranch) {
      diffs.push(star + ' ' + oracle.star_branches[star] + '<>' + c.palaces.find(p => p.majorStars?.some(s => s.name === star))?.earthlyBranch);
    }
  }
  const fireBellDiffs = [];
  for (const [star, expected] of Object.entries(oracle.affliction_starts.huoling_forward ?? {})) {
    const observed = c.palaces.find(p=>p.minorStars?.some(item=>item.name===star))?.earthlyBranch;
    if (observed!==expected) fireBellDiffs.push(star+':'+expected+'<>'+observed);
  }
  const sihuaDiffs = [];
  for (const [kind, star] of Object.entries(oracle.sihua)) {
    if (mutagenStar[kind] !== star) sihuaDiffs.push(kind + ':' + star + '<>' + (mutagenStar[kind] ?? '无'));
  }
  return { result, oracle, diffs, sihuaDiffs, fireBellDiffs, mutagenStar };
}

test('oracle reproduces iztro placements on a non-leap grid', () => {
  const years = [1970, 1979, 1988, 2001, 2023, 2024];
  const days = [1, 8, 15, 22, 28];
  const times = [0, 6, 12];
  let checked = 0;
  const fireStarts = new Set();
  const sihuaDivergence = new Map();
  for (const year of years) {
    for (let month = 1; month <= 12; month++) {
      for (const day of days) {
        for (const time of times) {
          const date = year + '-' + String(month).padStart(2, '0') + '-' + String(day).padStart(2, '0');
          const request = { calendar: 'solar', date, time_index: time, sex: 'male', leap_month_policy: 'split', reference_date: year + '-06-15' };
          const outcome = compare(request);
          if (!outcome) continue; // leap-month sample: dedicated test
          const { diffs, sihuaDiffs, fireBellDiffs, oracle } = outcome;
          assert.deepEqual(diffs, [], 'chart ' + date + ' t' + time);
          assert.deepEqual(fireBellDiffs, [], 'fire/bell '+date+' t'+time);
          fireStarts.add(oracle.affliction_starts.huoxing_start);
          checked++;
          for (const d of sihuaDiffs) sihuaDivergence.set(d, (sihuaDivergence.get(d) ?? 0) + 1);
          assert.ok(oracle.affliction_starts.lucun && oracle.affliction_starts.dijie, 'affliction starts present');
        }
      }
    }
  }
  assert.ok(checked >= 900, 'grid size ' + checked);
  assert.deepEqual([...fireStarts].sort(),['丑','卯','寅','酉']);
  for (const [time,fire,bell] of [[0,'丑','卯'],[1,'寅','辰'],[6,'未','酉'],[12,'丑','卯']]) {
    const oracle=oraclePlace({lunarMonth:1,lunarDay:1,lunarYearStem:'甲',yearBranch:'午',timeIndex:time});
    assert.deepEqual(oracle.affliction_starts.huoling_forward,{火星:fire,铃星:bell});
  }
  // 壬干化科：《全书》口诀作天府，iztro 2.6.5 默认用左辅——这是流派口径分歧，逐格记录。
  const documented = ['科:天府<>左辅'];
  for (const [key, count] of sihuaDivergence) {
    assert.ok(documented.includes(key), 'undocumented sihua divergence: ' + key + ' x' + count);
  }
  assert.ok((sihuaDivergence.get('科:天府<>左辅') ?? 0) > 0, 'Ren-year Ke divergence actually observed');
});

test('leap-month charts differ only through the documented month convention', () => {
  // 全书例：闰月依次月起安身命。iztro split 口径按上下半月归属月份。
  // 断言：iztro 的结果必须落在全书两种月计口径之一（闰月按原月 / 闰月按次月），不出现第三种。
  const requests = [
    { calendar: 'lunar', date: '1979-06-14', is_leap_month: true }, // 闰六月十四（上半）
    { calendar: 'lunar', date: '1979-06-16', is_leap_month: true }, // 闰六月十六（下半）
    { calendar: 'lunar', date: '2023-02-20', is_leap_month: true }, // 闰二月二十
    { calendar: 'lunar', date: '2023-02-25', is_leap_month: true }, // 闰二月廿五
  ];
  for (const partial of requests) {
    const request = { ...partial, time_index: 6, sex: 'male', leap_month_policy: 'split', reference_date: '2026-06-15' };
    const c = castZiwei(request).chart;
    const lunar = c.rawDates.lunarDate;
    const yearly = c.rawDates.chineseDate.yearly;
    assert.equal(lunar.isLeap, true, 'leap round-trip ' + partial.date);
    const sameMonth = oraclePlace({ lunarMonth: lunar.lunarMonth, lunarDay: lunar.lunarDay, lunarYearStem: yearly[0], yearBranch: yearly[1], isLeapMonth: false, timeIndex: 6 });
    const nextMonth = oraclePlace({ lunarMonth: lunar.lunarMonth, lunarDay: lunar.lunarDay, lunarYearStem: yearly[0], yearBranch: yearly[1], isLeapMonth: true, timeIndex: 6 });
    const soulMatchesSame = sameMonth.soul_palace.branch === c.earthlyBranchOfSoulPalace;
    const soulMatchesNext = nextMonth.soul_palace.branch === c.earthlyBranchOfSoulPalace;
    assert.ok(soulMatchesSame || soulMatchesNext, 'leap chart ' + partial.date + ' must follow one of the two month conventions');
    const followed = soulMatchesSame ? sameMonth : nextMonth;
    assert.equal(followed.body_palace.branch, c.earthlyBranchOfBodyPalace, 'leap chart ' + partial.date + ' body palace follows the same convention');
    assert.equal(followed.bureau.name, c.fiveElementsClass, 'leap chart ' + partial.date + ' bureau follows the same convention');
  }
});

test('late-zi boundary follows the advanced chart date', () => {
  for (const date of ['2024-03-05', '2024-06-11', '2024-09-17']) {
    const request = { calendar: 'solar', date, time_index: 12, sex: 'female', leap_month_policy: 'split', reference_date: '2026-06-15' };
    const { diffs } = compare(request);
    assert.deepEqual(diffs, [], 'late-zi ' + date);
  }
});
test('leisure-palace caliber is recorded with the iztro divergence', () => {
  // 卷二「定十二宫星辰落闲」的 8 组枚举为口径数据；iztro 2.6.5 亮度不按此口径
  // （实测见下表断言），两侧分歧记录、不调和。亮度按 (星,支) 确定，冻结实测值。
  const IZTRO_BRIGHTNESS = {
    '七杀@辰': '庙', '七杀@亥': '平', '紫微@子': '平', '紫微@辰': '得', '紫微@亥': '旺',
    '天机@巳': '平', '破军@巳': '平', '破军@申': '得', '武曲@申': '得',
    '天相@辰': '得', '天相@戌': '得', '天梁@巳': '陷', '天梁@酉': '得',
    '贪狼@寅': '平', '贪狼@辰': '庙',
  };
  for (const date of ['1970-03-15', '1979-08-21', '2024-06-04']) {
    for (const time of [0, 6]) {
      const request = { calendar: 'solar', date, time_index: time, sex: 'male', leap_month_policy: 'split', reference_date: '2026-06-15' };
      const c = castZiwei(request).chart;
      const oracle = oraclePlace({
        lunarMonth: c.rawDates.lunarDate.lunarMonth, lunarDay: c.rawDates.lunarDate.lunarDay,
        lunarYearStem: c.rawDates.chineseDate.yearly[0], yearBranch: c.rawDates.chineseDate.yearly[1],
        isLeapMonth: c.rawDates.lunarDate.isLeap, timeIndex: time,
      });
      for (const hit of oracle.xian_palaces.hits) {
        const key = hit.star + '@' + hit.branch;
        assert.ok(key in IZTRO_BRIGHTNESS, 'pair in frozen probe: ' + key);
        const palace = c.palaces.find(p => p.majorStars?.some(s => s.name === hit.star && p.earthlyBranch === hit.branch));
        const star = palace?.majorStars.find(s => s.name === hit.star);
        assert.equal(star.brightness, IZTRO_BRIGHTNESS[key], 'iztro brightness for ' + key);
        assert.notEqual(IZTRO_BRIGHTNESS[key], '闲', 'iztro has no leisure level: ' + key);
      }
    }
  }
});
