// Public synthetic cases only: never inject a real user's birth details into Actions.
export const SYNTHETIC_CASES = Object.freeze({
  'synthetic-2020-male-001': Object.freeze({
    api_version:'wenzhen.paipan.v1',calendar:'solar',
    birth_datetime:'2020-01-15T00:00:00',time_precision:'second',
    sex:'male',timezone_offset_minutes:480,longitude:120,
    true_solar_time:'off',late_zi:'off',jieqi_source:'lunar-js',ref_year:2026,
  }),
  'synthetic-2020-male-002': Object.freeze({
    api_version:'wenzhen.paipan.v1',calendar:'solar',
    birth_datetime:'2020-07-15T02:00:00',time_precision:'second',
    sex:'male',timezone_offset_minutes:480,longitude:120,
    true_solar_time:'off',late_zi:'off',jieqi_source:'lunar-js',ref_year:2026,
  }),
});
