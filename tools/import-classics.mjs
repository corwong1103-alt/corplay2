#!/usr/bin/env node
// import-classics.mjs —— 把公版古籍正文按「段落」切分入库（可检索、可定位、可复算）
//
// 输入：data/sources/classics/*.txt（来源 garychowcmu/daizhigev20，固定 commit）
// 输出：
//   data/classics/<id>.json    每本书的段落库（一行/一段 + 源行定位 + 最近标题）
//   data/classics/catalog.json 书目清单（book/sha256/段数/系统/许可）
//
// 设计取舍：
//   1) 不做脆弱的章节标题识别——古籍排版差异极大。以「一行/一段」为最小证据单位，
//      标题只作为最近上下文（chapter），不参与切分。
//   2) 每个段落带 locator（源行号）与 id（book#序号），可逐条回查原文。
//   3) 命例表格残片（时日月年 / 纯干支行 / 含 TAB 的合并单元格）不是正文证据，导入时剔除。
//   4) 校验底本字节 SHA-256：与登记的 expected_sha256 不符即失败（fail-closed），
//      不允许「换掉文件仍宣称固定 commit」。
//   5) 幂等：同输入重复执行输出逐字节一致；先写临时文件再原子替换。
//
// 用法：node tools/import-classics.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_DIR = path.join(ROOT, 'data/sources/classics');
const OUT_DIR = path.join(ROOT, 'data/classics');
const SOURCE_COMMIT = 'c61030e1fd08c296cb56560e730b1ca1da1d0919';
const SOURCE_REPO = 'garychowcmu/daizhigev20';
const URL_BASE = `https://github.com/${SOURCE_REPO}/blob/master/易藏/术数/`;

// 书目清单：id / 文件 / 书名 / 作者 / 系统 / 用途 / 底本 SHA-256 / 需剔除的非正文
const BOOKS = [
  { id: 'yuanhai', file: '渊海子平.txt', book: '渊海子平', author: '宋·徐大升（传）', system: 'bazi', role: '子平法总纲：十神、格局、六亲、赋诀',
    sha256: '247dcf36bb948714abe3bf8a014267dddc6970bef0c35a47cb7f2becdab82af4' },
  { id: 'ditiansui', file: '滴天髓阐微.txt', book: '滴天髓阐微', author: '宋·京图；明·刘基注；清·任铁樵增注', system: 'bazi', role: '天道、理气、干支性情、用神',
    sha256: '5af7b5d1ecd6118b055dab9361040a6d22f53ec7878ccf92e4c969b39f7e76c9',
    skip: [/^滴天髓目录$/, /中国传统命理学中最重要的典籍/, /滴天髓全文终$/, /^通神论六亲论$/] },
  { id: 'sanming', file: '三命通会.txt', book: '三命通会', author: '明·万民英', system: 'bazi', role: '三命总汇：神煞、格局、岁运、六亲',
    sha256: '78f0a710804892700edf06ddfa1e2345bdd1bdac69e6c9f81c898201b00da588' },
  { id: 'wuxing-dayi', file: '五行大义.txt', book: '五行大义', author: '隋·萧吉', system: 'bazi', role: '五行释名、干支体性、配属',
    sha256: '00e29feaa702583077d7dffe5dcbdf7a4b2048ded95bac10088ca03cf2fbaa34' },
  { id: 'meihua', file: '梅花易数.txt', book: '梅花易数', author: '宋·邵雍（传）', system: 'meihua', role: '体用、互变、象数、占例',
    sha256: '3ca14c164ebaab01aa32dffdedefdd6fa757add817ad6c56be0bd811823335d5' },
  { id: 'zengshan', file: '增删卜易.txt', book: '增删卜易', author: '清·野鹤老人', system: 'liuyao', role: '六爻用神、旺衰、应期、占例',
    sha256: '81d73e4aaf29a1a591250db9e43bb5d815b5ef4a06555c42c1087e9a3f3a3fa7' },
  { id: 'liuren-daquan', file: '六壬大全.txt', book: '六壬大全', author: '明·郭载騋 校（四库全书本）', system: 'daliuren', role: '六壬起例、四课三传、十二天将',
    sha256: '9791e9fbb37233b94eea2cf8831d1032c2af52824e60d8b02e4394e82f5a7211' },
  { id: 'ziwei-quanshu', file: '紫微斗数全书.txt', book: '紫微斗数全书', author: '宋·陈抟（传）；明·罗洪先序', system: 'ziwei', role: '紫微斗数星曜、宫位、格局、诸星问答',
    sha256: 'a1c8beeec13f3bce9c77ebfb4366631815d655744f3560659a80b592b8dc038e' },
  { id: 'qimen-baojian', file: '奇门宝鉴御定.txt', book: '奇门宝鉴御定', author: '清·御定', system: 'qimen', role: '奇门起局、八门九星、烟波钓叟歌',
    sha256: 'd9117e833bf98b5f93710fa9723a1c152768e0e8aa39819ad2589afeddf3628d' },
];

const GAN = '甲乙丙丁戊己庚辛壬癸';
const ZHI = '子丑寅卯辰巳午未申酉戌亥';
const RE_GANZHI_ROW = new RegExp(`^([${GAN}][${ZHI}][\\s\\t]*){1,4}$`);
const isTableDebris = (t) =>
  /^时日月年$/.test(t) ||
  RE_GANZHI_ROW.test(t.replace(/\s+/g, '')) ||
  (t.length <= 8 && [...t].every((c) => GAN.includes(c) || ZHI.includes(c)));

function splitLong(text, limit = 700) {
  if (text.length <= limit) return [text];
  const out = [];
  let rest = text;
  while (rest.length > limit) {
    let cut = -1;
    for (let i = Math.min(limit, rest.length - 1); i >= limit * 0.5; i--) {
      if ('。！？；'.includes(rest[i])) { cut = i + 1; break; }
    }
    if (cut < 0) cut = limit;
    out.push(rest.slice(0, cut));
    rest = rest.slice(cut);
  }
  if (rest) out.push(rest);
  return out;
}

function isProbablyHeading(t) {
  const s = t.replace(/[\s　]+/g, '');
  if (!s || s.length > 26) return false;
  if (/[。，；、！？：”』」）】]$/.test(s)) return false;
  return /^(卷|第[一二三四五六七八九十百]+|论|序|凡例|目录|提要|总论|歌|赋|诀|局|格|例|按|附)/.test(s) ||
    /^[一二三四五六七八九十]+[．.、]/.test(s) ||
    /(论|赋|歌|诀|篇|例|法|局|格|序|提要)$/.test(s);
}

function assertSource(spec) {
  const src = path.join(SRC_DIR, spec.file);
  if (!fs.existsSync(src)) throw new Error(`E_SOURCE_MISSING: ${spec.file}`);
  const raw = fs.readFileSync(src);
  const sha = crypto.createHash('sha256').update(raw).digest('hex');
  if (sha !== spec.sha256) {
    throw new Error(`E_SOURCE_SHA256: ${spec.file} 实际 ${sha} ≠ 登记 ${spec.sha256}（拒绝以固定 commit 名义导入未核对文本）`);
  }
  return raw.toString('utf8');
}

function importBook(spec) {
  const raw = assertSource(spec);
  const lines = raw.split(/\r?\n/);
  const paragraphs = [];
  let lastHeading = '';
  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].trim();
    if (!t) continue;
    // 剔除命例表格残片；含 TAB 的行拆段处理，避免把评语与下一张表头粘成一段
    const segments = t.split('\t').map((x) => x.trim()).filter((x) => x && !isTableDebris(x));
    if (!segments.length) continue;
    const text = segments.join(' ');
    if ((spec.skip || []).some((re) => re.test(text))) continue;
    const flat = text.replace(/[\s　]+/g, '');
    const heading = isProbablyHeading(flat);
    if (heading) lastHeading = flat;
    for (const piece of splitLong(text)) {
      paragraphs.push({
        id: `${spec.id}#${paragraphs.length + 1}`,
        line_from: i + 1,
        line_to: i + 1,
        chapter: lastHeading || spec.book,
        heading,
        text: piece,
      });
    }
  }

  return {
    meta: {
      book: spec.book,
      author: spec.author,
      system: spec.system,
      role: spec.role,
      edition: '公版古籍正文（传统刊本/四库本电子转录）',
      source: `${SOURCE_REPO} · 易藏/术数/${spec.file}`,
      source_url: URL_BASE + encodeURIComponent(spec.file),
      source_commit: SOURCE_COMMIT,
      source_sha256: spec.sha256,
      rights_note: '原著公版；转录与标点分段来自公共文献库电子本，可能含现代整理痕迹，未含现代评注（滴天髓卷首现代简介已剔除）。',
      checked: false,
      generated_by: 'tools/import-classics.mjs',
    },
    book: spec.book,
    paragraphs,
  };
}

function writeAtomic(file, content) {
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, content, 'utf8');
  fs.renameSync(tmp, file);
}

fs.mkdirSync(OUT_DIR, { recursive: true });
const catalog = [];
for (const spec of BOOKS) {
  const data = importBook(spec);
  writeAtomic(path.join(OUT_DIR, `${spec.id}.json`), JSON.stringify(data) + '\n');
  catalog.push({
    id: spec.id,
    book: spec.book,
    author: spec.author,
    system: spec.system,
    role: spec.role,
    paragraphs: data.paragraphs.length,
    source_url: data.meta.source_url,
    source_commit: SOURCE_COMMIT,
    source_sha256: spec.sha256,
    source_file: spec.file,
    license: 'public-domain（原著已过保护期；电子转录可能含现代标点/分段，未含现代评注）',
    checked: false,
    file: `data/classics/${spec.id}.json`,
  });
  console.log(`${spec.id.padEnd(18)} ${String(data.paragraphs.length).padStart(6)} 段  ${spec.book}`);
}

const catalogOut = {
  meta: {
    generated_by: 'tools/import-classics.mjs',
    source_repo: SOURCE_REPO,
    source_commit: SOURCE_COMMIT,
    note: '一行/一段为证据单位；chapter 为最近标题上下文；正文逐字来自源文件（SHA-256 校验），命例表格残片已剔除。',
    checked: false,
  },
  books: catalog,
  total_paragraphs: catalog.reduce((a, b) => a + b.paragraphs, 0),
};
writeAtomic(path.join(OUT_DIR, 'catalog.json'), JSON.stringify(catalogOut, null, 1) + '\n');
console.log(JSON.stringify({ books: catalog.length, total_paragraphs: catalogOut.total_paragraphs }, null, 2));
