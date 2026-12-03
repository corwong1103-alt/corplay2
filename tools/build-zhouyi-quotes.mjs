#!/usr/bin/env node
// 周易引文层构建管线（可复现；2026-11-30 ZCode）。
// 输入：维基文库 64 卦子页，按每页 revid 钉定快照（action=raw&oldid=）。
// 解析：每页取「易經：」段的卦辞（-{X}-：…）与初九…用九/用六爻辞行。
// 输出：data/quotes/zhouyi.json（sections 按卦序，含卦辞+爻辞；meta 记录逐页
// page/revid/timestamp/sha256 的 pin 表）。运行：node tools/build-zhouyi-quotes.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const NAMES = ['乾','坤','屯','蒙','需','訟','師','比','小畜','履','泰','否','同人','大有','謙','豫','隨','蠱','臨','觀','噬嗑','賁','剝','復','无妄','大畜','頤','大過','坎','離','咸','恆','遯','大壯','晉','明夷','家人','睽','蹇','解','損','益','夬','姤','萃','升','困','井','革','鼎','震','艮','漸','歸妹','豐','旅','巽','兌','渙','節','中孚','小過','既濟','未濟'];
const PAGE_NAME = { 恆: '恒' }; // 该页在文库为简体标题
const fetch = (url, args, depth = 0) => {
  const out = execFileSync('curl', ['-s', '-m', '40', '-H', 'User-Agent: Mozilla/5.0 (corplay-quote-intake)', '-G', url, ...args.flatMap(a => ['--data-urlencode', a])], { encoding: 'utf8', maxBuffer: 2e7 });
  const looksJson = out.trimStart().startsWith('{');
  if ((!looksJson || out.includes('too many requests')) && depth < 6) {
    execFileSync('sleep', ['8']);
    return fetch(url, args, depth + 1);
  }
  return out;
};
const wait = () => execFileSync('sleep', ['0.4']);
const strip = t => t.replace(/-\{([^}]*)\}-/g, '$1').replace(/'''/g, '').replace(/<span[^>]*>|<\/span>/g, '').replace(/\[\[([^|\]]*)(?:\|([^]]*))?\]\]/g, '$1$2').replace(/&[a-z]+;/g, '');

const pages = [];
for (const name of NAMES) {
  const title = '周易/' + (PAGE_NAME[name] ?? name);
  wait();
  const q = fetch('https://zh.wikisource.org/w/api.php', ['action=query', 'titles=' + title, 'prop=revisions', 'rvprop=ids|timestamp', 'format=json', 'redirects=1']);
  const j = JSON.parse(q);
  const pageKey = Object.keys(j.query.pages).find(k => j.query.pages[k].revisions);
  if (!pageKey) throw new Error('no revision for ' + title);
  const { revid, timestamp } = j.query.pages[pageKey].revisions[0];
  wait();
  wait();
  const raw = fetch('https://zh.wikisource.org/w/index.php', ['title=' + title, 'action=raw', 'oldid=' + revid]);
  const sha256 = createHash('sha256').update(raw).digest('hex');
  const text = strip(raw);
  const guaLine = text.match(/易經：\s*\n?\*\*([^\n]*)/);
  let guaBody = guaLine ? guaLine[1].trim() : '';
  const guaCi = guaBody ? [null, name, guaBody] : null;
  const beforeTuan = text.split(/彖曰/)[0];
  const LABEL = /^(初[六九]|[九六][二三四五]|上[六九]|用[六九])\s*[:：,，]/;
  const lineParas = [...beforeTuan.matchAll(/^\*#((?:初|九|六|上|用)[^\n]*)$/gm)]
    .map(m => m[1].trim()).filter(l => LABEL.test(l));
  if (!guaCi || lineParas.length < 6) throw new Error('parse failed for ' + name + ' gua=' + !!guaCi + ' lines=' + lineParas.length);
  pages.push({ name, revid, timestamp, sha256, guaci: guaCi[2].trim(), lines: lineParas });
  console.error(name, 'revid=' + revid, '卦辞=' + guaCi[2].trim().slice(0, 12), '爻辞=' + lineParas.length);
}
const sections = pages.map((p, i) => ({
  key: 'YY-G' + String(i + 1).padStart(2, '0'),
  title: '周易・' + p.name + '（第' + (i + 1) + '卦）',
  paras: [p.guaci, ...p.lines],
  locator: { hexagram: p.name, sequence: i + 1, page_revid: p.revid, page_sha256: p.sha256 },
}));
const layer = {
  book: '周易（引文层）',
  meta: {
    source_id: 'YY-ZY-WIKISOURCE-REVIDS',
    system: 'yijing',
    edition: '维基文库 64 卦子页，逐页按 revid 钉定快照',
    document_url: 'https://zh.wikisource.org/wiki/周易',
    license: 'public_domain_classical_text',
    note: '原文层：卦辞+爻辞逐条；每个 hexagram 记录 page_revid 与 page_sha256（快照指纹）。爻辞行含初九…用九/用六，供六爻动爻按位取引。',
    page_pins: pages.map(p => ({ hexagram: p.name, revid: p.revid, timestamp: p.timestamp, sha256: p.sha256 })),
  },
  sections,
};
layer.meta.stored_sha256 = createHash('sha256').update(JSON.stringify({ ...layer, meta: { ...layer.meta, stored_sha256: undefined } })).digest('hex');
mkdirSync(new URL('../data/quotes/', import.meta.url), { recursive: true });
writeFileSync(new URL('../data/quotes/zhouyi.json', import.meta.url), JSON.stringify(layer, null, 1) + '\n');
console.log('zhouyi layer written:', sections.length, 'hexagrams');
