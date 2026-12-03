// Selected MIT tables from qilaidev/metaphysics-engine. See README.md.

export const PALACES = [
  { index: 1, cn: '坎一宫', direction: '北', element: 'Water' },
  { index: 2, cn: '坤二宫', direction: '西南', element: 'Earth' },
  { index: 3, cn: '震三宫', direction: '东', element: 'Wood' },
  { index: 4, cn: '巽四宫', direction: '东南', element: 'Wood' },
  { index: 5, cn: '中五宫', direction: '中', element: 'Earth' },
  { index: 6, cn: '乾六宫', direction: '西北', element: 'Metal' },
  { index: 7, cn: '兑七宫', direction: '西', element: 'Metal' },
  { index: 8, cn: '艮八宫', direction: '东北', element: 'Earth' },
  { index: 9, cn: '离九宫', direction: '南', element: 'Fire' },
];

export const YIQI_ORDER = ['戊', '己', '庚', '辛', '壬', '癸', '丁', '丙', '乙'];

export const NINE_STARS = {
  1: { key: 'tianpeng', cn: '天蓬', element: 'Water' },
  2: { key: 'tianrui', cn: '天芮', element: 'Earth' },
  3: { key: 'tianchong', cn: '天冲', element: 'Wood' },
  4: { key: 'tianfu', cn: '天辅', element: 'Wood' },
  5: { key: 'tianqin', cn: '天禽', element: 'Earth' },
  6: { key: 'tianxin', cn: '天心', element: 'Metal' },
  7: { key: 'tianzhu', cn: '天柱', element: 'Metal' },
  8: { key: 'tianren', cn: '天任', element: 'Earth' },
  9: { key: 'tianying', cn: '天英', element: 'Fire' },
};

export const EIGHT_GATES = {
  1: { key: 'xiu', cn: '休门', element: 'Water' },
  2: { key: 'si', cn: '死门', element: 'Earth' },
  3: { key: 'shang', cn: '伤门', element: 'Wood' },
  4: { key: 'du', cn: '杜门', element: 'Wood' },
  6: { key: 'kai', cn: '开门', element: 'Metal' },
  7: { key: 'jing', cn: '惊门', element: 'Metal' },
  8: { key: 'sheng', cn: '生门', element: 'Earth' },
  9: { key: 'jingView', cn: '景门', element: 'Fire' },
};

export const EIGHT_GODS = [
  { key: 'zhifu', cn: '值符' },
  { key: 'tengshe', cn: '螣蛇' },
  { key: 'taiyin', cn: '太阴' },
  { key: 'liuhe', cn: '六合' },
  { key: 'baihu', cn: '白虎' },
  { key: 'xuanwu', cn: '玄武' },
  { key: 'jiudi', cn: '九地' },
  { key: 'jiutian', cn: '九天' },
];

export const XUNSHOU_TO_YI = {
  甲子: '戊',
  甲戌: '己',
  甲申: '庚',
  甲午: '辛',
  甲辰: '壬',
  甲寅: '癸',
};

export const JIEQI_JU = {
  冬至: { yang: true, ju: [1, 7, 4] },
  小寒: { yang: true, ju: [2, 8, 5] },
  大寒: { yang: true, ju: [3, 9, 6] },
  立春: { yang: true, ju: [8, 5, 2] },
  雨水: { yang: true, ju: [9, 6, 3] },
  惊蛰: { yang: true, ju: [1, 7, 4] },
  春分: { yang: true, ju: [3, 9, 6] },
  清明: { yang: true, ju: [4, 1, 7] },
  谷雨: { yang: true, ju: [5, 2, 8] },
  立夏: { yang: true, ju: [4, 1, 7] },
  小满: { yang: true, ju: [5, 2, 8] },
  芒种: { yang: true, ju: [6, 3, 9] },
  夏至: { yang: false, ju: [9, 3, 6] },
  小暑: { yang: false, ju: [8, 2, 5] },
  大暑: { yang: false, ju: [7, 1, 4] },
  立秋: { yang: false, ju: [2, 5, 8] },
  处暑: { yang: false, ju: [1, 4, 7] },
  白露: { yang: false, ju: [9, 3, 6] },
  秋分: { yang: false, ju: [7, 1, 4] },
  寒露: { yang: false, ju: [6, 9, 3] },
  霜降: { yang: false, ju: [5, 8, 2] },
  立冬: { yang: false, ju: [6, 9, 3] },
  小雪: { yang: false, ju: [5, 8, 2] },
  大雪: { yang: false, ju: [4, 7, 1] },
};

export const YUAN_BY_FUTOU_BRANCH = {
  子: 0,
  午: 0,
  卯: 0,
  酉: 0,
  寅: 1,
  申: 1,
  巳: 1,
  亥: 1,
  辰: 2,
  戌: 2,
  丑: 2,
  未: 2,
};

export const YUAN_NAMES = ['上元', '中元', '下元'];
