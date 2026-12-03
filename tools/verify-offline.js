// tools/verify-offline.js —— 离线可验证性三查（CI / 发布前门槛）
//
// 用法：
//   node tools/verify-offline.js            只校验，任一失败退出码 1
//   node tools/verify-offline.js --write    重新生成 data/manifest.sha256 后再校验
//   node tools/verify-offline.js --root .   指定仓库根（默认本文件上一级）
//
// 三项检查（对应 CONTRACT §0 铁律 1 / 铁律 2 与数据只读本地）：
//   a) 网络 API：src 与 bin 下无 http/https/http2/net/tls/dgram/dns/axios/node-fetch 等
//      模块的 require/import，且无 fetch( 调用（含 XMLHttpRequest/WebSocket/sendBeacon）
//   b) 数据清单：data/manifest.sha256 覆盖 data 下每个文件，且哈希逐一一致
//   c) 确定性：src 与 bin 下无 Date.now()、无参 new Date()、Math.random()、toLocaleString()
//
// 为什么自己实现 SHA-256：铁律 1 的模块白名单是 node:fs / node:path / node:url / node:module。
// 校验器是工具而非运行时，但仍按同一纪律写，避免「工具能引 node:crypto、运行时不能」的双标。
// 启动时先用两条已知向量自检哈希实现，实现有错会立刻报错而不是给出假 PASS。
//
// 已知局限（写在输出里，不装作没看见）：字符串拼接出来的模块名（require('node:' + 'http')）
// 无法静态识别；本检查是"静态红线"，不是沙箱。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i > -1 && args[i + 1] ? args[i + 1] : d; };
const ROOT = path.resolve(opt('root', path.join(HERE, '..')));
const WRITE = args.includes('--write');
const QUIET = args.includes('--quiet');

// ─────────────────────────────── SHA-256（纯 JS） ───────────────────────────────
const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);
const rotr = (x, n) => ((x >>> n) | (x << (32 - n))) >>> 0;

function sha256Hex(input) {
  const bytes = typeof input === 'string' ? Buffer.from(input, 'utf8') : input;
  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  const len = bytes.length;
  const total = ((len + 9 + 63) >> 6) << 6;
  const buf = new Uint8Array(total);
  buf.set(bytes);
  buf[len] = 0x80;
  const dv = new DataView(buf.buffer);
  dv.setUint32(total - 8, Math.floor((len * 8) / 4294967296));
  dv.setUint32(total - 4, (len * 8) >>> 0);

  const w = new Uint32Array(64);
  for (let off = 0; off < total; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const x = w[i - 15];
      const y = w[i - 2];
      const s0 = (rotr(x, 7) ^ rotr(x, 18) ^ (x >>> 3)) >>> 0;
      const s1 = (rotr(y, 17) ^ rotr(y, 19) ^ (y >>> 10)) >>> 0;
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let a = H[0]; let b = H[1]; let c = H[2]; let d = H[3];
    let e = H[4]; let f = H[5]; let g = H[6]; let h = H[7];
    for (let i = 0; i < 64; i++) {
      const S1 = (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) >>> 0;
      const ch = ((e & f) ^ (~e & g)) >>> 0;
      const t1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = (rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) >>> 0;
      const maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
      const t2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e;
      e = (d + t1) >>> 0;
      d = c; c = b; b = a;
      a = (t1 + t2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
  }
  let out = '';
  for (let i = 0; i < 8; i++) out += H[i].toString(16).padStart(8, '0');
  return out;
}

// 哈希实现自检：错了就别往下走（否则清单校验会给出假 PASS）
const SHA_VECTORS = [
  ['', 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'],
  ['abc', 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'],
  ['abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq', '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1'],
];
for (const [msg, want] of SHA_VECTORS) {
  const got = sha256Hex(msg);
  if (got !== want) {
    console.error(`FATAL: SHA-256 自检失败（"${msg.slice(0, 8)}…" → ${got}，期望 ${want}）`);
    process.exit(1);
  }
}

// ─────────────────────────────── 文件枚举 / 源码剥离 ───────────────────────────────
const SKIP_DIRS = new Set(['node_modules', '.git', '.cache', 'coverage']);
const ALL_EXTS = '*';   // listFiles 的通配哨兵：不按扩展名过滤

function listFiles(dir, exts, out = []) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch (e) {
    return out;
  }
  for (const ent of entries) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (SKIP_DIRS.has(ent.name)) continue;
      listFiles(p, exts, out);
    } else if (ent.isFile() && (exts === ALL_EXTS || exts.includes(path.extname(ent.name)))) {
      out.push(p);
    }
  }
  return out;
}

const rel = (p) => path.relative(ROOT, p).split(path.sep).join('/');

// 扫描源码：注释替换成等长空白（保留换行与列位置，行号可直接报），
// 同时返回「哪些位置落在字符串字面量内部」的掩码 —— 用来区分
//   import x from 'node:https'   ← 真的引了模块（specifier 的引号在代码里）
//   "文中写着 require('http')"    ← 只是字符串内容（引号在字符串里），不该算命中
function scanSource(src) {
  const n = src.length;
  const out = new Array(n);
  const inString = new Uint8Array(n);
  let i = 0;
  while (i < n) {
    const c = src[i];
    const c2 = src[i + 1];
    if (c === '/' && c2 === '/') {
      while (i < n && src[i] !== '\n') { out[i] = ' '; i++; }
      continue;
    }
    if (c === '/' && c2 === '*') {
      out[i] = ' '; out[i + 1] = ' '; i += 2;
      while (i < n && !(src[i] === '*' && src[i + 1] === '/')) {
        out[i] = src[i] === '\n' ? '\n' : ' ';
        i++;
      }
      if (i < n) { out[i] = ' '; out[i + 1] = ' '; i += 2; }
      continue;
    }
    if (c === "'" || c === '"' || c === '`') {
      const q = c;
      out[i] = c; i++;
      while (i < n) {
        if (src[i] === '\\') {
          inString[i] = 1; inString[i + 1] = 1;
          out[i] = src[i]; out[i + 1] = src[i + 1];
          i += 2;
          continue;
        }
        if (src[i] === q) { out[i] = q; i++; break; }
        inString[i] = 1;
        out[i] = src[i];
        i++;
      }
      continue;
    }
    out[i] = c;
    i++;
  }
  return { code: out.join(''), inString };
}

const stripComments = (src) => scanSource(src).code;

// 再把字符串内容替换成空白（保留引号），用于查「代码里真的调用了什么」
function stripStrings(code) {
  const n = code.length;
  const out = new Array(n);
  let i = 0;
  while (i < n) {
    const c = code[i];
    if (c === "'" || c === '"' || c === '`') {
      const q = c;
      out[i] = q; i++;
      while (i < n) {
        if (code[i] === '\\') { out[i] = ' '; out[i + 1] = ' '; i += 2; continue; }
        if (code[i] === q) { out[i] = q; i++; break; }
        out[i] = code[i] === '\n' ? '\n' : ' ';
        i++;
      }
      continue;
    }
    out[i] = c;
    i++;
  }
  return out.join('');
}

const lineOf = (text, idx) => text.slice(0, idx).split('\n').length;
const snippet = (text, idx) => text.split('\n')[lineOf(text, idx) - 1].trim().slice(0, 120);

// ─────────────────────────────── 检查 a：网络 API ───────────────────────────────
// 模块名精确比对（允许 node: 前缀与子路径），比纯正则更少误报
const NET_MODS = [
  'http', 'https', 'http2', 'net', 'tls', 'dgram', 'dns', 'dns/promises',
  'axios', 'node-fetch', 'cross-fetch', 'isomorphic-fetch', 'undici',
  'got', 'superagent', 'request', 'needle', 'ky', 'ws', 'socket.io',
  'pusher', 'mqtt', 'ioredis', 'redis',
];
const NET_CALLS = [
  { re: /\bfetch\s*\(/g, name: 'fetch(' },
  { re: /\bXMLHttpRequest\b/g, name: 'XMLHttpRequest' },
  { re: /\bnew\s+WebSocket\b/g, name: 'new WebSocket' },
  { re: /\bsendBeacon\s*\(/g, name: 'sendBeacon(' },
];
// 模块引用：require('x') / import ... from 'x' / import('x') / import 'x'
const MOD_REF = /(?:require\s*\(\s*|from\s+|import\s*\(\s*|import\s+)['"`]([^'"`\s]+)['"`]/g;

function isNetModule(spec) {
  const bare = String(spec).replace(/^node:/, '');
  return NET_MODS.some((m) => bare === m || bare.startsWith(m + '/'));
}

function checkNetwork(files) {
  const hits = [];
  for (const f of files) {
    const raw = fs.readFileSync(f, 'utf8');
    const { code: codeOnly, inString } = scanSource(raw); // 保留字符串：模块名在字符串里
    const bare = stripStrings(codeOnly);                  // 去掉字符串：只看真实调用
    MOD_REF.lastIndex = 0;
    let m;
    while ((m = MOD_REF.exec(codeOnly)) !== null) {
      if (!isNetModule(m[1])) continue;
      // specifier 的开引号若落在另一个字符串内部，说明这段文字只是字符串内容
      const quoteAt = m.index + m[0].indexOf(m[1]) - 1;
      if (inString[quoteAt]) continue;
      hits.push({ file: rel(f), line: lineOf(codeOnly, m.index), what: `import/require ${m[1]}`, src: snippet(codeOnly, m.index) });
    }
    for (const { re, name } of NET_CALLS) {
      re.lastIndex = 0;
      while ((m = re.exec(bare)) !== null) {
        hits.push({ file: rel(f), line: lineOf(bare, m.index), what: name, src: snippet(codeOnly, m.index) });
      }
    }
  }
  return hits;
}

// ─────────────────────────────── 检查 c：确定性 ───────────────────────────────
const DET_PATTERNS = [
  { re: /\bDate\s*\.\s*now\s*\(/g, name: 'Date.now()' },
  { re: /\bnew\s+Date\s*\(\s*\)/g, name: 'new Date()（无参）' },
  { re: /\bMath\s*\.\s*random\s*\(/g, name: 'Math.random()' },
  { re: /\btoLocaleString\s*\(/g, name: 'toLocaleString()' },
  { re: /\btoLocaleDateString\s*\(/g, name: 'toLocaleDateString()' },
  { re: /\btoLocaleTimeString\s*\(/g, name: 'toLocaleTimeString()' },
];

function checkDeterminism(files) {
  const hits = [];
  for (const f of files) {
    const raw = fs.readFileSync(f, 'utf8');
    const { code } = scanSource(raw);
    const bare = stripStrings(code);
    for (const { re, name } of DET_PATTERNS) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(bare)) !== null) {
        hits.push({ file: rel(f), line: lineOf(bare, m.index), what: name, src: snippet(bare, m.index) });
      }
    }
  }
  return hits;
}

// ─────────────────────────────── 检查 b：data 清单 ───────────────────────────────
const MANIFEST_REL = 'data/manifest.sha256';

function dataFiles() {
  // 「data 下每个文件」按字面执行：只要不是清单自身、不是隐藏文件（.DS_Store 之类），
  // 不论扩展名都必须入册 —— 扩展名白名单会漏掉 .bin/.db 这类文件。
  const dir = path.join(ROOT, 'data');
  return listFiles(dir, ALL_EXTS)
    .filter((f) => rel(f) !== MANIFEST_REL && !path.basename(f).startsWith('.'))
    .sort((a, b) => rel(a).localeCompare(rel(b)));
}

function writeManifest() {
  const lines = dataFiles().map((f) => `${sha256Hex(fs.readFileSync(f))}  ${rel(f)}`);
  const out = path.join(ROOT, MANIFEST_REL);
  fs.writeFileSync(out, lines.join('\n') + '\n', 'utf8');
  return { count: lines.length, file: out };
}

function checkManifest() {
  const files = dataFiles();
  const out = path.join(ROOT, MANIFEST_REL);
  const problems = [];
  if (!fs.existsSync(out)) {
    problems.push({ what: '清单缺失', detail: `${MANIFEST_REL} 不存在，先跑 node tools/verify-offline.js --write` });
    return { problems, count: files.length, listed: 0 };
  }
  const listed = new Map();
  const lines = fs.readFileSync(out, 'utf8').split('\n').filter((l) => l.trim() !== '');
  for (const [i, line] of lines.entries()) {
    const m = /^([0-9a-f]{64})\s{1,2}(.+)$/.exec(line.trim());
    if (!m) {
      problems.push({ what: '清单格式', detail: `${MANIFEST_REL}:${i + 1} 不是「<sha256>  <path>」` });
      continue;
    }
    listed.set(m[2].trim(), m[1]);
  }
  // 1) 每个数据文件都在册且哈希一致
  for (const f of files) {
    const r = rel(f);
    if (!listed.has(r)) {
      problems.push({ what: '未在册', detail: `${r} 不在 ${MANIFEST_REL}（清单未覆盖）` });
      continue;
    }
    const got = sha256Hex(fs.readFileSync(f));
    if (got !== listed.get(r)) {
      problems.push({ what: '哈希不符', detail: `${r}: 清单 ${listed.get(r).slice(0, 12)}… 实际 ${got.slice(0, 12)}…` });
    }
  }
  // 2) 清单里不得有幽灵条目
  const have = new Set(files.map(rel));
  for (const r of listed.keys()) {
    if (!have.has(r)) problems.push({ what: '幽灵条目', detail: `${MANIFEST_REL} 列了 ${r}，但文件不存在` });
  }
  return { problems, count: files.length, listed: listed.size };
}

// ─────────────────────────────── 主流程 ───────────────────────────────
const srcBin = [
  ...listFiles(path.join(ROOT, 'src'), ['.js', '.mjs']),
  ...listFiles(path.join(ROOT, 'bin'), ['.js', '.mjs']),
];

if (WRITE) {
  const w = writeManifest();
  if (!QUIET) console.log(`已写入 ${MANIFEST_REL}（${w.count} 个文件）\n`);
}

const netHits = checkNetwork(srcBin);
const man = checkManifest();
const detHits = checkDeterminism(srcBin);

const results = [
  { key: 'a', label: '网络 API（src, bin）', ok: netHits.length === 0, hits: netHits, summary: `扫描 ${srcBin.length} 个文件，${netHits.length} 处命中` },
  { key: 'b', label: `数据清单（${MANIFEST_REL}）`, ok: man.problems.length === 0, hits: man.problems.map((p) => ({ file: MANIFEST_REL, line: '-', what: p.what, src: p.detail })), summary: `${man.count} 个数据文件 / 清单 ${man.listed} 条，${man.problems.length} 处问题` },
  { key: 'c', label: '确定性 API（src, bin）', ok: detHits.length === 0, hits: detHits, summary: `扫描 ${srcBin.length} 个文件，${detHits.length} 处命中` },
];

if (!QUIET) {
  console.log(`离线可验证性检查  root=${ROOT}`);
  console.log(`node ${process.version} · 只用 node:fs / node:path 实现（含纯 JS SHA-256，启动自检通过）`);
  console.log('─'.repeat(78));
  results.forEach((r, i) => {
    console.log(`[${i + 1}/3] ${r.label.padEnd(34)} ${r.ok ? 'PASS' : 'FAIL'}  ${r.summary}`);
    for (const h of r.hits.slice(0, 20)) {
      console.log(`        ✗ ${h.file}:${h.line}  ${h.what}`);
      if (h.src) console.log(`           ${h.src}`);
    }
    if (r.hits.length > 20) console.log(`        …另有 ${r.hits.length - 20} 处`);
  });
  console.log('─'.repeat(78));
  const ok = results.every((r) => r.ok);
  console.log(ok
    ? '结论：PASS（3/3）—— src/bin 无网络依赖、data 清单一致、无时间/随机源'
    : `结论：FAIL（${results.filter((r) => r.ok).length}/3）—— 见上方 ✗`);
  console.log('注：静态红线，不是沙箱；拼接出的模块名无法识别。断网实跑见 docs/EVIDENCE.md。');
}

process.exit(results.every((r) => r.ok) ? 0 : 1);
