// Independent 60-cycle oracle for the 12-step DaYun acceptance gate.
// Never infer the expected order from chart.yun.dayun itself.
const GAN = [...'甲乙丙丁戊己庚辛壬癸'];
const ZHI = [...'子丑寅卯辰巳午未申酉戌亥'];
const GZ60 = Array.from({ length: 60 }, (_, i) => GAN[i % 10] + ZHI[i % 12]);
const mod = (i, n) => ((i % n) + n) % n;

export function verifyDayunCase(chart, reference) {
  const errors = [];
  const pillars = typeof reference?.bz === 'string' ? reference.bz.match(/.{2}/gu) : null;
  if (!pillars || pillars.length !== 4) return { ok: false, errors: ['missing reference four pillars'] };
  const sex = reference.sex;
  if (!['male', 'female'].includes(sex)) errors.push('missing reference sex');
  const yearGan = GAN.indexOf(pillars[0][0]);
  const monthIndex = GZ60.indexOf(pillars[1]);
  if (yearGan < 0 || monthIndex < 0) return { ok: false, errors: ['invalid reference year/month'] };
  const forward = ((yearGan % 2 === 0) && sex === 'male') || ((yearGan % 2 === 1) && sex === 'female');
  const direction = forward ? 'forward' : 'backward';
  const yun = chart?.yun;
  if (!yun || !Array.isArray(yun.dayun)) return { ok: false, errors: ['missing structured yun.dayun'] };
  if (yun.direction !== direction) errors.push(`direction: expected ${direction}, got ${yun.direction}`);
  if (yun.dayun.length !== 12) errors.push(`dayun count: expected 12, got ${yun.dayun.length}`);
  const age = reference.qiyunarr?.[0];
  if (!Number.isInteger(age)) errors.push('reference qiyun starting age missing');
  const start = yun.start;
  if (!start || !Number.isInteger(start.y)) errors.push('structured start moment missing');
  for (let k = 0; k < 12; k++) {
    const got = yun.dayun[k];
    const want = GZ60[mod(monthIndex + (forward ? k + 1 : -(k + 1)), 60)];
    if (!got || got.gz !== want) errors.push(`step ${k + 1} gz: expected ${want}, got ${got?.gz}`);
    if (Number.isInteger(age) && (got?.startAge !== age + 10 * k || got?.endAge !== age + 10 * (k + 1))) {
      errors.push(`step ${k + 1} ages do not match reference qiyun age ${age}`);
    }
    if (start && Number.isInteger(start.y) && got?.startAt?.y !== start.y + 10 * k) {
      errors.push(`step ${k + 1} startAt year mismatches first start`);
    }
  }
  return { ok: errors.length === 0, errors };
}
