// 独立安星 oracle：按《紫微斗數全書》卷二（维基文库 oldid 1963110）的口诀独立重算。
// 输入沿用排盘引擎自己的历法事实（农历年月日、年干、时辰序号），
// 因此与 iztro 的对照只隔离「安星规则」本身，不混入历法换算差异。
// 口诀原文与页内位置见 docs/wz-master/evidence/local-multisystem/i-ziwei-oracle/。
// 安紫微五局表由 tools/parse-ziwei-tables.mjs 从原文图解析（含 3 处电子版缺陷的
// 逐格修正记录），与 iztro 2.6.5 实测 150/150 一致。
import { readFileSync } from 'node:fs';

const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const tables = JSON.parse(readFileSync(new URL('./ziwei-book-tables.json', import.meta.url), 'utf8'));

// 五虎遁（卷二：「甲己之岁起丙寅，乙庚之岁起戊寅，丙辛之岁起庚寅，丁壬之岁起壬寅，戊癸之岁起甲寅。」）
const WUHU_DUN = { 甲: '丙', 乙: '戊', 丙: '庚', 丁: '壬', 戊: '甲', 己: '丙', 庚: '戊', 辛: '庚', 壬: '壬', 癸: '甲' };

// 六十甲子纳音（卷二「六十花甲子纳音歌」原文逐联；末字为五行）
const NAYIN_COUPLETS = Object.freeze([
  ['甲子', '乙丑', '海中金'], ['丙寅', '丁卯', '炉中火'], ['戊辰', '己巳', '大林木'],
  ['庚午', '辛未', '路旁土'], ['壬申', '癸酉', '剑锋金'], ['甲戌', '乙亥', '山头火'],
  ['丙子', '丁丑', '涧下水'], ['戊寅', '己卯', '城头土'], ['庚辰', '辛巳', '白蜡金'],
  ['壬午', '癸未', '杨柳木'], ['甲申', '乙酉', '泉中水'], ['丙戌', '丁亥', '屋上土'],
  ['戊子', '己丑', '霹雳火'], ['庚寅', '辛卯', '松柏木'], ['壬辰', '癸巳', '长流水'],
  ['甲午', '乙未', '沙中金'], ['丙申', '丁酉', '山下火'], ['戊戌', '己亥', '平地木'],
  ['庚子', '辛丑', '壁上土'], ['壬寅', '癸卯', '金箔金'], ['甲辰', '乙巳', '覆灯火'],
  ['丙午', '丁未', '天河水'], ['戊申', '己酉', '大驿土'], ['庚戌', '辛亥', '钗钏金'],
  ['壬子', '癸丑', '桑拓木'], ['甲寅', '乙卯', '大溪水'], ['丙辰', '丁巳', '沙中土'],
  ['戊午', '己未', '天上火'], ['庚申', '辛酉', '石榴木'], ['壬戌', '癸亥', '大海水'],
]);
const NAYIN = new Map(NAYIN_COUPLETS.flatMap(([a, b, n]) => [[a, n], [b, n]]));
const BUREAU_OF_ELEMENT = { 金: '金四局', 木: '木三局', 水: '水二局', 土: '土五局', 火: '火六局' };
const BUREAU_DAYS = { 水二局: 2, 木三局: 3, 金四局: 4, 土五局: 5, 火六局: 6 };

// 生年四化（卷二「安禄权科忌四星变化诀」：甲廉破武阳…癸破巨阴贪狼停）
const SIHUA = Object.freeze({
  甲: { 禄: '廉贞', 权: '破军', 科: '武曲', 忌: '太阳' },
  乙: { 禄: '天机', 权: '天梁', 科: '紫微', 忌: '太阴' },
  丙: { 禄: '天同', 权: '天机', 科: '文昌', 忌: '廉贞' },
  丁: { 禄: '太阴', 权: '天同', 科: '天机', 忌: '巨门' },
  戊: { 禄: '贪狼', 权: '太阴', 科: '右弼', 忌: '天机' },
  己: { 禄: '武曲', 权: '贪狼', 科: '天梁', 忌: '文曲' },
  庚: { 禄: '太阳', 权: '武曲', 科: '太阴', 忌: '天同' },
  辛: { 禄: '巨门', 权: '太阳', 科: '文曲', 忌: '文昌' },
  壬: { 禄: '天梁', 权: '紫微', 科: '天府', 忌: '武曲' },
  癸: { 禄: '破军', 权: '巨门', 科: '太阴', 忌: '贪狼' },
});

// 禄存（卷二：「甲生禄存在寅宫，乙生在卯丙戊巳，丁己禄存停午方，庚禄居申辛禄酉，壬禄在亥癸禄子。」）
const LUCUN = { 甲: '寅', 乙: '卯', 丙: '巳', 戊: '巳', 丁: '午', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子' };

// 火星铃星起宫（卷二：「寅午戌人丑卯方，申子辰人寅戌扬，巳酉丑人卯戌位，亥卯未人酉戌房。」）
const HUOLING_START = {
  寅: { 火: '丑', 铃: '卯' }, 午: { 火: '丑', 铃: '卯' }, 戌: { 火: '丑', 铃: '卯' },
  申: { 火: '寅', 铃: '戌' }, 子: { 火: '寅', 铃: '戌' }, 辰: { 火: '寅', 铃: '戌' },
  巳: { 火: '卯', 铃: '戌' }, 酉: { 火: '卯', 铃: '戌' }, 丑: { 火: '卯', 铃: '戌' },
  亥: { 火: '酉', 铃: '戌' }, 卯: { 火: '酉', 铃: '戌' }, 未: { 火: '酉', 铃: '戌' },
};

// 落闲口径（卷二「定十二宫星辰落闲」原文枚举）。实测：iztro 2.6.5 的亮度表不按此口径
// （如七杀@辰 iztro 给「庙」），两侧均为流派数据，不强行调和，见对照测试。
const XIAN_PALACES = Object.freeze([
  ['紫微', ['子', '辰', '亥']], ['贪狼', ['寅', '辰']], ['天相', ['辰', '戌']],
  ['七杀', ['辰', '亥']], ['天梁', ['巳', '酉']], ['天机', ['巳']],
  ['破军', ['巳', '申']], ['武曲', ['申']],
]);

const at = index => ZHI[((index % 12) + 12) % 12];

export function oraclePlace({ lunarMonth, lunarDay, lunarYearStem, yearBranch, isLeapMonth, timeIndex }) {
  if (!Number.isInteger(lunarMonth) || !Number.isInteger(lunarDay) ||
      !Number.isInteger(timeIndex) || timeIndex < 0 || timeIndex > 12 ||
      !GAN.includes(lunarYearStem)) {
    throw Object.assign(new Error('oraclePlace needs integer lunar month/day, year stem and time index 0..12.'), { code: 'E_ZIWEI_INPUT' });
  }
  const leapShift = isLeapMonth ? 1 : 0;
  const countingMonth = lunarMonth + leapShift; // 卷二安身命例：闰月依次月起安身命
  const monthPos = 2 + (countingMonth - 1); // 寅起正月，顺数至生月
  const soulBranch = at(monthPos - timeIndex); // 逆数生时安命宫
  const bodyBranch = at(monthPos + timeIndex); // 顺数生时安身宫

  const soulStemStart = GAN.indexOf(WUHU_DUN[lunarYearStem]);
  const soulBranchOffset = (((monthPos - timeIndex) - 2) % 12 + 12) % 12; // 距寅的支数
  const soulStem = GAN[(soulStemStart + soulBranchOffset) % 10];
  const soulGanzhi = soulStem + soulBranch;
  const nayin = NAYIN.get(soulGanzhi);
  const element = nayin ? nayin.slice(-1) : undefined;
  const bureau = element ? BUREAU_OF_ELEMENT[element] : undefined;
  if (!bureau) throw Object.assign(new Error('纳音未覆盖命宫干支 ' + soulGanzhi), { code: 'E_ZIWEI_ORACLE' });

  const ziweiIndex = ZHI.indexOf(tables.tables[bureau][String(lunarDay)]);
  const sequence = {};
  // 紫微系（卷二：「紫微天机逆行旁，隔一阳武天同当，又隔二位廉贞地，空三复见紫微郎。」）
  [['紫微', 0], ['天机', -1], ['太阳', -3], ['武曲', -4], ['天同', -5], ['廉贞', -8]]
    .forEach(([name, off]) => { sequence[name] = at(ziweiIndex + off); });
  // 天府系（卷二：「天府太阴与贪狼，巨门天相及天梁，七杀空三破军位，八星顺数细推详。」；安天府图：紫府寅申同宫，余互填对宫）
  const tianfuIndex = ((4 - ziweiIndex) % 12 + 12) % 12;
  [['天府', 0], ['太阴', 1], ['贪狼', 2], ['巨门', 3], ['天相', 4], ['天梁', 5], ['七杀', 6], ['破军', 10]]
    .forEach(([name, off]) => { sequence[name] = at(tianfuIndex + off); });

  const sihua = SIHUA[lunarYearStem];
  const lucun = LUCUN[lunarYearStem];
  const qingyang = at(ZHI.indexOf(lucun) + 1); // 禄前擎羊
  const tuoluo = at(ZHI.indexOf(lucun) - 1); // 禄后陀罗
  const huoling = HUOLING_START[yearBranch] ?? null;
  // 以卷二各年组三合起宫为基准，再按两星同向顺数的补充口径数至生时。
  const huolingForward = huoling ? {
    火星: at(ZHI.indexOf(huoling.火) + timeIndex),
    铃星: at(ZHI.indexOf(huoling.铃) + timeIndex),
  } : null;
  const dijie = at(11 + timeIndex); // 亥上起子顺安劫
  const tiankong = at(11 - timeIndex); // 逆向便是天空乡
  const xianHits = XIAN_PALACES.filter(([name, branches]) => branches.includes(sequence[name]))
    .map(([name, branches]) => ({ star: name, branch: sequence[name], listed_branches: branches }));

  return {
    api_version: 'corplay.ziwei.oracle.v1',
    basis: '紫微斗數全書 卷二 oldid 1963110（口诀）+ 解析五局表',
    inputs: { lunarMonth, lunarDay, lunarYearStem, yearBranch, isLeapMonth: !!isLeapMonth, timeIndex },
    soul_palace: { branch: soulBranch, ganzhi: soulGanzhi },
    body_palace: { branch: bodyBranch },
    bureau: { name: bureau, days: BUREAU_DAYS[bureau], nayin, element },
    star_branches: sequence,
    sihua,
    xian_palaces: { entries: XIAN_PALACES, hits: xianHits, limitation: '卷二电子版落闲枚举；iztro 2.6.5 亮度不按此口径，两侧分歧记录不调和' },
    affliction_starts: {
      lucun, qingyang, tuoluo,
      huoxing_start: huoling?.火 ?? null, lingxing_start: huoling?.铃 ?? null,
      dijie, tiankong,
      huoling_forward: huolingForward,
      scope: '起宫依据卷二；顺数比较另采用两星同顺口径，异派与庙旺不作等同',
    },
    conventions: { leap_month: '全书例：闰月依次月起安身命（与 iztro split 口径可能不同，见对照记录）', time_index: '0 早子 .. 12 晚子' },
  };
}
