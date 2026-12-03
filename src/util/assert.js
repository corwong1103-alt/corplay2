// 极简断言（自测用，零依赖）
let n = 0, fail = 0;
export function assert(cond, msg) {
  n++;
  if (!cond) { fail++; console.error('  ✗ ' + msg); }
  else console.log('  ✓ ' + msg);
}
export function eq(actual, expected, msg) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  assert(a === e, `${msg} (期望 ${e} 实际 ${a})`);
}
export function done(name) {
  console.log(`\n[${name}] ${n - fail}/${n} 通过`);
  if (fail) { console.error(`${fail} 条失败`); process.exit(1); }
}
