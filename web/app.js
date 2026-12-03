const byId = id => document.getElementById(id);
const token = document.querySelector('meta[name=corplay-session]').content;
const tool = byId('tool');
const result = byId('result');
const readout = byId('readout');
const readView = byId('read-view');
const viewLabel = byId('view-label');
const status = byId('status');
const next = byId('next');
const save = byId('save');
const packet = byId('packet');
const form = byId('request');
const run = byId('run');
const topicSelect = byId('topic');
const topicLoad = byId('topic-load');
const topicResult = byId('topic-result');
const topicStatus = byId('topic-status');
const viewLabels = {sections:'报告章节',claims:'事实与已核条件',timeline:'岁运',reasoning:'条件与反证',
  evidence_pack:'证据包记录',knowledge:'朱鹊桥候选',research:'研究视图'};
const labels = {
  corplay_paipan:'八字排盘', corplay_analyze:'八字分析', corplay_report:'八字报告',
  corplay_evidence:'已核规则证据', corplay_ziwei:'紫微排盘', corplay_compare:'八字与紫微对照',
  corplay_divination:'易经与问事', corplay_knowledge:'知识检索',
  birth_datetime:'出生日期时间', calendar:'历法', sex:'性别', analysis_school:'流派',
  true_solar_time:'真太阳时', late_zi:'晚子时口径', longitude:'经度',
  ref_year:'参考年', time_precision:'时间精度', leap_month_policy:'闰月口径',
  lunar_is_leap:'是否闰月', rysl:'人元司令口径', analysis_mode:'分析模式',
  birth:'出生资料（JSON）', method:'起卦方式', sequence:'卦序',
  timezone_offset_minutes:'时区偏移（分钟）', jieqi_source:'节气依据',
  date:'日期', reference_date:'参考日期', time_index:'时辰序号', term:'搜索词',
  system:'体系', school:'流派', domain:'领域', question:'想了解的问题', rule_ids:'规则 ID 列表（JSON）',
};
const valueLabels = {solar:'公历', lunar:'农历', male:'男', female:'女', on:'启用', off:'关闭',
  second:'秒',minute:'分钟',true:'是',false:'否',strict:'严格',research:'研究'};
const defaults = {true_solar_time:'off',late_zi:'off',calendar:'solar',time_precision:'second',
  timezone_offset_minutes:480,jieqi_source:'lunar-js',analysis_mode:'strict',leap_month_policy:'split'};
let definitions = [];
let session;
let controls;

function add(parent, tag, value) {
  const node = document.createElement(tag);
  node.textContent = value;
  parent.append(node);
  return node;
}

async function api(path, input) {
  const response = await fetch('/api/'+path, {method:'POST', headers:{
    'content-type':'application/json','x-corplay-session':token,
  }, body:JSON.stringify(input)});
  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message ?? data.error ?? '请求未完成');
  return data;
}

function uiRow(host, text) {
  const row = document.createElement('div');
  row.className = 'row';
  const label = document.createElement('span');
  label.className = 'row-label';
  label.textContent = text;
  const ctl = document.createElement('div');
  ctl.className = 'row-ctl';
  row.append(label, ctl);
  host.append(row);
  return {row, label, ctl};
}

function hiddenSelect(options, value) {
  const select = document.createElement('select');
  select.className = 'hidden-select';
  for (const option of options) add(select, 'option', valueLabels[option] ?? option).value = option;
  select.value = value;
  return select;
}

function buildPills(host, name, schema) {
  const current = String(schema.default ?? defaults[name] ?? schema.enum[0]);
  const {row, label, ctl} = uiRow(host, labels[name] ?? name);
  const pills = document.createElement('div');
  pills.className = 'pills';
  const select = hiddenSelect(schema.enum, current);
  select.hidden = true;
  for (const value of schema.enum) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = valueLabels[value] ?? value;
    if (value === current) button.classList.add('on');
    button.addEventListener('click', () => {
      select.value = value;
      for (const other of pills.children) other.classList.toggle('on', other === button);
      select.dispatchEvent(new Event('change'));
    });
    pills.append(button);
  }
  ctl.append(pills, select);
  return {row, label, ctl, field: select, type: 'string'};
}

function buildSwitch(host, name, schema) {
  const current = String(schema.default ?? defaults[name] ?? (schema.type === 'boolean' ? 'false' : schema.enum?.[0] ?? ''));
  const options = schema.type === 'boolean' ? ['false', 'true'] : schema.enum;
  const {row, label, ctl} = uiRow(host, labels[name] ?? name);
  const select = hiddenSelect(options, current);
  select.hidden = true;
  const sw = document.createElement('button');
  sw.type = 'button';
  sw.className = 'switch';
  sw.setAttribute('role', 'switch');
  const on = () => select.value === 'true' || select.value === 'on';
  const paint = () => {
    sw.classList.toggle('on', on());
    sw.setAttribute('aria-checked', String(on()));
    if (schema.type === 'boolean') sw.textContent = on() ? '是' : '否';
    else sw.textContent = valueLabels[select.value] ?? select.value;
  };
  sw.addEventListener('click', () => {
    if (schema.type === 'boolean') select.value = on() ? 'false' : 'true';
    else select.value = select.value === 'on' ? 'off' : 'on';
    paint();
    select.dispatchEvent(new Event('change'));
  });
  paint();
  ctl.append(sw, select);
  return {row, label, ctl, field: select, type: schema.type === 'boolean' ? 'boolean' : 'string'};
}

function buildDateTime(host) {
  const {row, label, ctl} = uiRow(host, '出生时间');
  label.classList.add('required');
  const display = document.createElement('button');
  display.type = 'button';
  display.className = 'picker-open';
  display.textContent = '请选择日期与时间';
  ctl.append(display);
  const control = {composite: 'datetime', values: null, unknown: false, display};
  display.addEventListener('click', () => openPicker(control));
  return {row, control};
}

const pad2 = (n) => String(n).padStart(2, '0');

function openPicker(control) {
  document.getElementById('picker')?.remove();
  const v = control.values ?? {y: 1990, m: 1, d: 1, h: 0, mi: 0};
  const dialog = document.createElement('dialog');
  dialog.id = 'picker';
  dialog.className = 'picker';
  const head = document.createElement('div');
  head.className = 'picker-head';
  add(head, 'strong', '选择出生时间');
  const cols = document.createElement('div');
  cols.className = 'picker-cols';
  const column = (text, values, selected) => {
    const label = document.createElement('label');
    label.className = 'picker-col';
    add(label, 'span', text);
    const select = document.createElement('select');
    for (const value of values) add(select, 'option', String(value)).value = String(value);
    select.value = String(selected);
    label.append(select);
    cols.append(label);
    return select;
  };
  const year = column('年', Array.from({length: 161}, (_, i) => 1900 + i), v.y);
  const month = column('月', Array.from({length: 12}, (_, i) => i + 1), v.m);
  const daysIn = (y, m) => new Date(y, m, 0).getDate();
  let day = column('日', Array.from({length: daysIn(v.y, v.m)}, (_, i) => i + 1), v.d);
  const hour = column('时', Array.from({length: 24}, (_, i) => i), v.h);
  const minute = column('分', Array.from({length: 60}, (_, i) => i), v.mi);
  const rebuildDays = () => {
    const keep = Number(day.value);
    const n = daysIn(Number(year.value), Number(month.value));
    day.replaceChildren();
    for (let i = 1; i <= n; i++) add(day, 'option', String(i)).value = String(i);
    day.value = String(Math.min(keep, n));
  };
  year.addEventListener('change', rebuildDays);
  month.addEventListener('change', rebuildDays);
  const unknownRow = document.createElement('label');
  unknownRow.className = 'unknown-time';
  const box = document.createElement('input');
  box.type = 'checkbox';
  box.checked = control.unknown;
  const note = document.createElement('p');
  note.className = 'field-note';
  note.textContent = '本机引擎拒绝未知时辰排盘（E_UNKNOWN_TIME），不会把未知当 00:00。';
  note.hidden = !box.checked;
  box.addEventListener('change', () => { note.hidden = !box.checked; });
  unknownRow.append(box, document.createTextNode(' 时辰不确定'));
  const actions = document.createElement('div');
  actions.className = 'picker-actions';
  const cancel = add(actions, 'button', '取消');
  cancel.type = 'button';
  const confirm = add(actions, 'button', '确定');
  confirm.type = 'button';
  confirm.className = 'primary';
  cancel.addEventListener('click', () => dialog.close());
  confirm.addEventListener('click', () => {
    control.values = {y: Number(year.value), m: Number(month.value), d: Number(day.value),
      h: Number(hour.value), mi: Number(minute.value)};
    control.unknown = box.checked;
    control.display.textContent = box.checked
      ? '时辰不确定'
      : `${year.value}-${pad2(month.value)}-${pad2(day.value)} ${pad2(hour.value)}:${pad2(minute.value)}`;
    dialog.close();
  });
  dialog.append(head, cols, unknownRow, note, actions);
  document.body.append(dialog);
  dialog.showModal();
}

function buildForm() {
  const definition = definitions.find(item => item.name === tool.value);
  byId('description').textContent = definition.description;
  byId('fields').replaceChildren();
  const advancedHost = byId('advanced-fields');
  if (advancedHost) advancedHost.replaceChildren();
  byId('advanced').open = false;
  byId('json').value = '';
  result.replaceChildren();
  readout.replaceChildren();
  viewLabel.hidden = true;
  status.textContent = '等待输入';
  next.hidden = save.hidden = packet.hidden = true;
  session = null;
  const {properties = {}, required = []} = definition.inputSchema;
  const ADVANCED = new Set(['analysis_school','true_solar_time','late_zi','longitude','ref_year',
    'time_precision','leap_month_policy','lunar_is_leap','rysl','analysis_mode',
    'timezone_offset_minutes','jieqi_source']);
  controls = new Map();
  for (const [name, schema] of Object.entries(properties)) {
    if (['delivery','index_version'].includes(name)) continue;
    if (Object.hasOwn(schema, 'const')) {
      controls.set(name, {fixed: schema.const});
      continue;
    }
    const host = ADVANCED.has(name) ? advancedHost : byId('fields');
    if (name === 'birth_datetime') {
      const {control} = buildDateTime(host);
      controls.set(name, control);
      continue;
    }
    if (['true_solar_time','late_zi'].includes(name) && schema.enum) {
      const control = buildSwitch(host, name, schema);
      controls.set(name, control);
      continue;
    }
    if (schema.enum && schema.enum.length >= 2 && schema.enum.length <= 4 && !schema.enum.includes('')) {
      const control = buildPills(host, name, schema);
      controls.set(name, control);
      continue;
    }
    if (schema.type === 'boolean') {
      const control = buildSwitch(host, name, schema);
      controls.set(name, control);
      continue;
    }
    if (schema.type === 'object' || schema.type === 'array') {
      const {row: fieldRow, ctl} = uiRow(host, labels[name] ?? name);
      const area = document.createElement('textarea');
      area.rows = 3;
      area.autocomplete = 'off';
      area.value = schema.default ?? defaults[name] ?? '';
      ctl.append(area);
      controls.set(name, {field: area, type: schema.type, row: fieldRow});
      continue;
    }
    const {row: fieldRow, ctl} = uiRow(host, labels[name] ?? name);
    const field = document.createElement('input');
    field.autocomplete = 'off';
    if (schema.type === 'number' || schema.type === 'integer') {
      field.type = 'number';
      field.step = schema.type === 'integer' ? '1' : 'any';
      if (schema.minimum !== undefined) field.min = schema.minimum;
      if (schema.maximum !== undefined) field.max = schema.maximum;
    }
    if (schema.maxLength) field.maxLength = schema.maxLength;
    if (schema.pattern) field.pattern = schema.pattern;
    field.required = required.includes(name);
    field.value = schema.default ?? defaults[name] ?? '';
    ctl.append(field);
    controls.set(name, {field, type: schema.type, row: fieldRow});
  }
  const solar = controls.get('true_solar_time');
  const longitude = controls.get('longitude');
  if (solar && longitude) {
    const syncLongitude = () => {
      const on = solar.field.value === 'on';
      longitude.field.disabled = !on;
      longitude.row.hidden = !on;
    };
    solar.field.addEventListener('change', syncLongitude);
    syncLongitude();
  }
  byId('run').textContent = tool.value === 'corplay_paipan' || tool.value === 'corplay_report' ? '开始排盘' : '运行';
}

function requestArgs() {
  const override = byId('json').value.trim();
  if (override) return JSON.parse(override);
  if (!form.reportValidity()) return null;
  const entries = [];
  for (const [name, control] of controls) {
    if ('fixed' in control) entries.push([name,control.fixed]);
    else if (control.composite === 'datetime') {
      if (control.unknown) {
        status.textContent = '已选择「时辰不确定」：本机引擎拒绝未知时辰排盘（E_UNKNOWN_TIME），不会用 00:00 冒充。请改为具体时辰。';
        return null;
      }
      if (!control.values) {
        status.textContent = '请先点「出生时间」选择日期与时间。';
        return null;
      }
      const {y, m, d, h, mi} = control.values;
      entries.push([name, `${y}-${pad2(m)}-${pad2(d)}T${pad2(h)}:${pad2(mi)}:00`]);
    }
    else if (control.field.value.trim()) {
      const raw = control.field.value.trim();
      const value = ['number','integer'].includes(control.type) ? Number(raw)
        : ['array','object','boolean'].includes(control.type) ? JSON.parse(raw) : raw;
      entries.push([name,value]);
    }
  }
  return Object.fromEntries(entries);
}

function jsonView(record, parent = result) {
  add(parent,'pre',JSON.stringify(record,null,2));
}

function appendRecord(record, parent = result) {
  const article = add(parent,'article','');
  if (record.title ?? record.id) add(article,'h3',record.title ?? record.id);
  if (record.text) add(article,'p',record.text);
  else jsonView(record,article);
  const origins = record.origins ?? [{url:record.url ?? record.source?.url ?? record.candidate_source?.url,
    locator:record.locator ?? record.source?.locator ?? record.candidate_source?.locator}];
  for (const source of origins) {
    if (typeof source.url !== 'string' || !source.url.startsWith('https://')) continue;
    const link = add(article,'a',source.locator ?? '查看来源');
    link.href = source.url;
    link.target = '_blank';
    link.rel = 'noreferrer noopener';
  }
}

function renderClassical(evidence, parent = result) {
  if (!evidence) return;
  const selected = evidence.topic?.selected ?? [];
  const quotes = new Map([...selected,...(evidence.quotes ?? [])].map(quote=>[quote.quote_id,quote]));
  if (!quotes.size) return;
  const section = add(parent,'section','');
  add(section,'h3',selected.length ? '问题相关正文与方法依据' : '古籍正文');
  if (evidence.conditions) add(section,'p',evidence.conditions);
  for (const quote of quotes.values()) {
    appendRecord({
      title:quote.title,text:quote.paras.join('\n'),
      origins:[{url:quote.document_url,locator:[quote.locator?.section,quote.locator?.anchor,quote.quote_id]
        .filter(Boolean).join(' · ')}],
    },section);
  }
}

function renderPillars(pillars) {
  const table = add(result,'table','');
  add(table,'caption','四柱');
  const head = add(add(table,'thead',''),'tr','');
  for (const label of ['柱','干支','天干十神','藏干']) add(head,'th',label).scope = 'col';
  const body = add(table,'tbody','');
  for (const [i,pillar] of pillars.entries()) {
    const row = add(body,'tr','');
    add(row,'th',['年','月','日','时'][i]).scope = 'row';
    for (const value of [pillar.gz,pillar.ss,(pillar.cg ?? []).join('、')]) add(row,'td',value ?? '—');
  }
}

function renderPalaces(data, request) {
  add(result,'h3','紫微十二宫');
  const grid = add(result,'div','');
  grid.className = 'palaces';
  const detail = document.createElement('article');
  for (const palace of data.palaces) {
    const label = palace.name+' · '+palace.heavenlyStem+palace.earthlyBranch;
    if (!request) { add(grid,'p',label); continue; }
    const button = add(grid,'button',label);
    button.addEventListener('click', () => withBusy(async () => {
      const selected = await api('tool',{tool:'corplay_ziwei',args:{...request,palace_index:palace.index}});
      detail.replaceChildren();
      add(detail,'h3',label);
      for (const [key,heading] of [['majorStars','主星'],['minorStars','辅煞曜']]) {
        add(detail,'h4',heading);
        const names = selected.palace[key].map(star=>[star.name,star.brightness,star.mutagen].filter(Boolean).join(' · '));
        add(detail,'p',names.join('、') || '—');
      }
      jsonView(selected.palace,detail);
      status.textContent = selected.scope;
    }));
  }
  if (request) result.append(detail);
}

function renderToolData(data, args) {
  const pillars = data.facts?.pillars ?? data.bazi?.pillars;
  const ziwei = data.ziwei ?? (Array.isArray(data.palaces) ? data : null);
  if (pillars) renderPillars(pillars);
  if (ziwei) renderPalaces(ziwei,data.ziwei ? null : args);
  renderClassical(data.question_scope?.classical ?? data.comparison?.question_scope?.ziwei_evidence);
  if (data.comparison) {
    for (const domain of data.comparison.domains) {
      appendRecord({title:domain.domain_label,
        text:[domain.bazi.observations.join('、'),domain.ziwei.major_stars.join('、'),'状态 · '+domain.status]
          .filter(Boolean).join('\n')});
    }
  }
  const details = add(result,'details','');
  add(details,'summary','盘面与条件数据');
  jsonView(data,details);
}

async function withBusy(callback) {
  run.disabled = next.disabled = tool.disabled = packet.disabled = readView.disabled = true;
  status.textContent = '正在读取';
  try { await callback(); }
  catch (error) { status.textContent = error.message; }
  finally { run.disabled = next.disabled = tool.disabled = packet.disabled = readView.disabled = false; }
}

form.noValidate = true;
form.addEventListener('submit', event => {
  event.preventDefault();
  withBusy(async () => {
    const args = requestArgs();
    if (args === null) { status.textContent = '请检查输入'; return; }
    session = null;
    result.replaceChildren();
    readout.replaceChildren();
    viewLabel.hidden = true;
    next.hidden = save.hidden = packet.hidden = true;
    const data = await api('tool',{tool:tool.value,args});
    session = {tool:tool.value,args,data,records:[],parts:new Map(),cursor:null};
    if (data.view === 'summary') {
      add(result,'p',data.summary);
      for (const record of data.observations ?? []) appendRecord({...record,title:record.school});
      readView.replaceChildren();
      for (const view of data.available_views) {
        if (viewLabels[view]) add(readView,'option',viewLabels[view]).value = view;
      }
      viewLabel.hidden = false;
      next.hidden = packet.hidden = false;
    } else if (Array.isArray(data.items) && !data.pagination) {
      for (const record of data.items) appendRecord(record);
      if (!data.items.length) add(result,'p','没有匹配结果');
      next.hidden = data.next_offset == null;
    } else if (Array.isArray(data.report?.sections)) {
      for (const record of data.report.sections) {
        if (record.id==='classical') renderClassical(record);
        else appendRecord(record);
      }
      const details = add(result,'details','');
      add(details,'summary','盘面数据');
      jsonView(data,details);
    } else {
      renderToolData(data,args);
    }
    status.textContent = data.status ?? data.scope ?? '已完成';
    save.hidden = false;
  });
});

next.addEventListener('click', () => withBusy(async () => {
  if (session.tool === 'corplay_knowledge') {
    const data = await api('tool',{tool:session.tool,args:{...session.args,offset:session.data.next_offset,index_version:session.data.index_version}});
    for (const record of data.items) appendRecord(record);
    session.records.push(...data.items);
    session.data.next_offset = data.next_offset;
    next.hidden = data.next_offset == null;
    status.textContent = next.hidden ? '已读完检索结果' : '可继续阅读';
    return;
  }
  const delivery = {view:readView.value,page_size:3,...(session.cursor ? {cursor:session.cursor} : {})};
  const data = await api('tool',{tool:session.tool,args:{...session.args,delivery}});
  if (JSON.stringify(data.identity) !== JSON.stringify(session.data.identity)) throw new Error('报告身份已变化，请重新运行。');
  for (const part of data.items) {
    const fragments = session.parts.get(part.record_id) ?? [];
    if (part.part !== fragments.length) throw new Error('报告分段次序异常');
    fragments.push(part.data);
    if (fragments.length === part.parts) {
      const record = JSON.parse(fragments.join(''));
      session.records.push(record);
      appendRecord(record,readout);
      session.parts.delete(part.record_id);
    } else session.parts.set(part.record_id, fragments);
  }
  session.cursor = data.pagination.next_cursor;
  next.hidden = data.pagination.complete;
  status.textContent = next.hidden ? '已读完当前内容' : '可继续阅读';
}));

readView.addEventListener('change', () => {
  readout.replaceChildren();
  session.records = [];
  session.parts.clear();
  session.cursor = null;
  next.hidden = false;
  status.textContent = '可继续阅读';
});

function downloadJson(data, filename) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url),1000);
}

save.addEventListener('click', () => {
  downloadJson({response:session.data,additional_records:session.records,
    complete:next.hidden && session.parts.size === 0},'corplay-result.json');
});

packet.addEventListener('click', () => withBusy(async () => {
  const request = session.args;
  const pack = await api('evidence/export',request);
  downloadJson({request,pack},'corplay-evidence.json');
  status.textContent = '完整证据包已生成';
}));

byId('verify').addEventListener('click', async () => {
  const verification = byId('verification');
  const file = byId('packet-file').files[0];
  if (!file || file.size > 4 * 1024 * 1024) {
    verification.textContent = '请选择 4 MiB 以内的证据包 JSON。';
    return;
  }
  byId('verify').disabled = true;
  try {
    const content = JSON.parse(await file.text());
    const input = content.pack ? content : {request:session?.args,pack:content};
    const checked = await api('evidence/verify',input);
    verification.textContent = checked.valid ? '输入、版本及证据内容均与本机重算一致。' : '核对未通过 · '+checked.reason;
  } catch (error) { verification.textContent = error.message; }
  finally { byId('verify').disabled = false; }
});

async function loadTopicList() {
  try {
    const data = await api('tool',{tool:'corplay_knowledge',args:{topic:'list'}});
    const catalog = data.topics?.catalog ?? [];
    topicSelect.replaceChildren();
    add(topicSelect,'option','请选择').value = '';
    for (const item of catalog) add(topicSelect,'option',item.topic+'（'+item.entries+' 段）').value = item.topic;
    topicStatus.textContent = '共 '+catalog.length+' 个主题，均来自已校对原文段。';
  } catch (error) { topicStatus.textContent = '主题目录不可用：'+error.message; }
}

topicLoad.addEventListener('click', async () => {
  if (!topicSelect.value) return;
  topicLoad.disabled = true;
  topicResult.replaceChildren();
  try {
    const data = await api('tool',{tool:'corplay_knowledge',args:{topic:topicSelect.value}});
    const entries = data.topic_index?.entries ?? [];
    topicStatus.textContent = topicSelect.value+'：'+entries.length+' 段原文';
    for (const entry of entries) {
      const article = document.createElement('article');
      add(article,'h3',entry.book+' · '+entry.id);
      add(article,'p','定位：'+entry.locator);
      add(article,'p',entry.text);
      topicResult.append(article);
    }
  } catch (error) { topicStatus.textContent = error.message; }
  finally { topicLoad.disabled = false; }
});

tool.addEventListener('change',buildForm);

withBusy(async () => {
  const {version,tools,systems} = await api('capabilities',{});
  definitions = tools;
  for (const entry of systems) {
    const availability = entry.available ? '可运行' : entry.tool ? '本安装不可用' : '研究登记';
    add(byId('coverage'),'li',entry.label+' · '+availability+' · '+entry.scope);
  }
  for (const definition of tools) add(tool,'option',labels[definition.name] ?? definition.name).value = definition.name;
  tool.value = 'corplay_report';
  byId('version').textContent = version + ' · 本地运行';
  buildForm();
  loadTopicList();
});
