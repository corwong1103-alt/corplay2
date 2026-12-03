// 能力注册与 dispatch 合同（业务调用链第 1 步，2026-11-30 ZCode）。
// routeIntent 把自然语言请求映射到现有工具与参数契约；缺参返回 ask_user（缺什么列什么，
// 绝不造数）。关键词互斥由独占词表保证：梅花词永不路由到六爻/八字，反之亦然。
export const CAPABILITIES = Object.freeze([
  { system:'bazi', tool:'corplay_analyze', triggers:['八字','四柱','命盘','排盘','生辰','生日看','日主','流年','大运'],
    required:['birth_datetime','sex'], ask_when_missing:['出生年月日时（精确到分钟）','性别'],
    notes:'固定东八区；未知时辰拒绝，不以 00:00 冒充。' },
  { system:'ziwei', tool:'corplay_ziwei', triggers:['紫微','紫斗','命宫主星','十二宫'],
    required:['date','time_index','sex'], ask_when_missing:['出生公历年月日','时辰（子时0/丑时1…或钟点换算）','性别'],
    notes:'需安装锁定的紫微可选模块；晚子时 time_index=12。' },
  { system:'hecan', tool:'corplay_compare', triggers:['合参','八字加紫微','双盘对照'],
    required:['birth(公历)','reference_date','leap_month_policy'], ask_when_missing:['出生公历年月日时','性别'],
    notes:'两侧分别独立计算，证据隔离；对照状态如实返回。' },
  { system:'meihua', tool:'corplay_divination', args:{system:'meihua',method:'object_count'},
    triggers:['梅花','梅花易数','物数起卦','见物起卦'],
    exclusive:['六爻','纳甲','掷钱','铜钱起卦','八字','四柱','奇门','六壬','紫微'],
    required:['count','hour_number'], ask_when_missing:['所观察物件的数目','起卦当时的时辰（子时1…亥时12 或钟点换算）'],
    notes:'物数为上卦、时数为下卦；缺数只询问，不代编。' },
  { system:'liuyao', tool:'corplay_divination', args:{system:'liuyao',method:'supplied_lines'},
    triggers:['六爻','纳甲','掷出','铜钱','三个铜钱','摇卦'],
    exclusive:['梅花','物数','八字','四柱'],
    required:['lines','day_stem'], ask_when_missing:['六爻自下而上的爻值（6/7/8/9 或老阴少阳少阴老阳）','起卦当日的天干'],
    notes:'爻值必须用户实际给出；不代掷。' },
  { system:'yijing', tool:'corplay_divination', args:{system:'yijing',method:'hexagram_number'},
    triggers:['周易','卦序','第几卦','卦名查询'],
    required:['sequence'], ask_when_missing:['1–64 的卦序号'],
    notes:'按通行卦序查询卦象事实。' },
  { system:'qimen', tool:'corplay_divination', args:{system:'qimen',method:'chaibu_rotating'},
    triggers:['奇门','奇门遁甲','拆补','转盘'],
    required:['cast_datetime','jieqi_source'], ask_when_missing:['起局时间（精确到分钟，东八区）'],
    notes:'拆补转盘限定口径；按盘及问题检索已入库的相关正文。' },
  { system:'daliuren', tool:'corplay_divination', args:{system:'daliuren',method:'supplied_calendar'},
    triggers:['大六壬','六壬','月将','三传四课','四课三传'],
    exclusive:['小六壬','梅花'],
    required:['month_general','day_ganzhi','hour_branch'], ask_when_missing:['月将','当日干支','时支'],
    notes:'月将与干支须由用户/上一工具给出，不代推历。' },
  { system:'xiaoliuren', tool:'corplay_divination', args:{system:'xiaoliuren',method:'yuxia_month_day_hour'},
    triggers:['小六壬','速喜','大安小吉','李淳风'],
    exclusive:['大六壬','月将'],
    required:['lunar_month','lunar_day','hour_branch'], ask_when_missing:['农历月','农历日','时支'],
    notes:'本入口不做农历换算与闰月变例。' },
]);

export function routeIntent(text) {
  const query = String(text ?? '');
  if (/梅花/.test(query) && /六爻|納甲|纳甲/.test(query)) {
    return {status:'clarify',reason:'请求同时提到梅花和六爻。',candidates:['meihua','liuyao']};
  }
  const combined = /合参|双盘对照|八字加紫微|(?:八字|四柱).{0,12}(?:和|与|跟|及)紫微.{0,15}(?:对照|比较)/.test(query);
  const candidates = combined ? CAPABILITIES.filter(cap=>cap.system==='hecan') : CAPABILITIES;
  const scored = candidates.map(cap => {
    const hit = combined ? ['明确要求八字与紫微合参'] : cap.triggers.filter(word => query.includes(word));
    const exclusiveHit = (cap.exclusive ?? []).filter(word => query.includes(word));
    return { cap, score: hit.length, hit, exclusiveHit };
  }).filter(x => x.score > 0 && x.exclusiveHit.length === 0)
    .sort((a,b) => b.score - a.score);
  const hasExplicitTrigger = CAPABILITIES.some(cap=>cap.triggers.some(word=>query.includes(word)));
  if (!scored.length && !hasExplicitTrigger && /(?:数到|数了|數到|數了)[^，。！？]{1,30}/.test(query) &&
      /起(?:一|个|個)?[卦课課]/.test(query)) {
    scored.push({cap:CAPABILITIES.find(cap=>cap.system==='meihua'),score:1,hit:['物数与起卦意图']});
  }
  if (!scored.length) {
    return { status:'clarify', reason:'未能唯一识别术数意图；请用户明确体系或补充关键词。',
      candidates:CAPABILITIES.map(c=>c.system) };
  }
  const top = scored[0];
  if (scored.length > 1 && scored[1].score === top.score) {
    return { status:'clarify', reason:'多个体系得分并列，须用户澄清。',
      candidates:scored.map(x=>x.cap.system) };
  }
  return {
    status:'routed', system:top.cap.system, tool:top.cap.tool,
    ...(top.cap.args ? {args:top.cap.args} : {}),
    matched_keywords:top.hit,
    required_params:top.cap.required,
    ask_when_missing:top.cap.ask_when_missing,
    notes:top.cap.notes,
  };
}
