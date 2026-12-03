import iztro from 'iztro';
import { ziweiPatternChecks } from './patterns.mjs';

const keys = new Set(['calendar', 'date', 'time_index', 'sex', 'leap_month_policy', 'is_leap_month', 'reference_date']);
const config = Object.freeze({
  algorithm: 'default',
  yearDivide: 'normal',
  horoscopeDivide: 'normal',
  ageDivide: 'normal',
  dayDivide: 'forward',
});

function invalid(message) {
  return Object.assign(new Error(message), { code: 'E_ZIWEI_INPUT' });
}

function dateParts(value, calendar) {
  const match = typeof value === 'string' && /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) throw invalid('Dates must use YYYY-MM-DD.');
  const [year, month, day] = match.slice(1).map(Number);
  if (year < 1901 || year > 2099 || month < 1 || month > 12 || day < 1 || day > 31) {
    throw invalid('Date is outside supported calendar bounds.');
  }
  if (calendar === 'solar' && new Date(Date.UTC(year, month - 1, day)).getUTCMonth() !== month - 1) {
    throw invalid('Invalid solar date.');
  }
  return {year,month,day};
}

export function castZiwei(request) {
  if (!request || typeof request !== 'object' || Array.isArray(request) ||
      Object.keys(request).some(key => !keys.has(key))) throw invalid('Unknown Ziwei input field.');
  const { calendar, date, time_index: timeIndex, sex, leap_month_policy: policy,
    is_leap_month: leap, reference_date: referenceDate } = request;
  if (!['solar', 'lunar'].includes(calendar) || !['male', 'female'].includes(sex) ||
      !['split', 'same_month'].includes(policy) || !Number.isInteger(timeIndex) || timeIndex < 0 || timeIndex > 12 ||
      (calendar === 'lunar' ? typeof leap !== 'boolean' : leap !== undefined)) {
    throw invalid('Calendar, sex, time index and explicit leap-month options are required.');
  }
  const birth = dateParts(date, calendar);
  dateParts(referenceDate, 'solar');
  let result;
  try {
    result = iztro.astro.withOptions({
      type: calendar, dateStr: date, timeIndex, gender: sex === 'male' ? '男' : '女',
      isLeapMonth: leap, fixLeap: policy === 'split', language: 'zh-CN',
      astroType: 'heaven', config,
    });
  } catch (error) {
    if (error.message.startsWith('invalid ')) throw invalid('Invalid date for the selected lunar calendar or time index.');
    throw error;
  }
  if (calendar === 'lunar') {
    // At late Zi the chart's lunar date advances. Validate the input against
    // the unshifted civil date so real leap dates remain valid at that boundary.
    const civilDate = timeIndex === 12
      ? iztro.astro.bySolar(result.solarDate, 0, sex === 'male' ? '男' : '女', policy === 'split', 'zh-CN')
      : result;
    const {lunarYear, lunarMonth, lunarDay, isLeap} = civilDate.rawDates.lunarDate;
    if (birth.year !== lunarYear || birth.month !== lunarMonth || birth.day !== lunarDay || leap !== isLeap) {
      throw invalid('Lunar date and leap-month flag did not round-trip.');
    }
  }
  const chart = result.toJSON();
  const { decadal, yearly } = result.horoscope(referenceDate, 6).toJSON();
  const soul = chart.palaces.find(p => p.earthlyBranch === chart.earthlyBranchOfSoulPalace);
  const triad = [0, 4, 6, 8].map(offset => chart.palaces[(soul.index + offset) % 12].earthlyBranch);
  return {
    api_version: 'corplay.ziwei.research.v1',
    engine: { name: 'iztro', version: '2.6.5' },
    scope: 'research_chart',
    traditional_review: 'NOT_RUN',
    conventions: { ...config, chart: 'heaven', time_input: 'traditional_time_index', reference_time_index: 6 },
    chart,
    rule_checks: ziweiPatternChecks(chart),
    timing: { decadal, yearly },
    soul_trine_and_opposition: triad,
  };
}
