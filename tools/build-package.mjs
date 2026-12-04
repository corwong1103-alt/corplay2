#!/usr/bin/env node
// 构建可安装运行时包（只含运行所需文件）。
// 用法：node tools/build-package.mjs [--out /tmp/corplay-2.0.0.tar.gz]
// 产物：tar.gz + 包内 SHA256SUMS + 包内 README/SKILL/install/uninstall。
// 不打包：测试、研究资料、Docker、日志、私人命例、非公版古籍全文。
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync, rmSync, statSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { buildSource, assertTrackedInputs } from './build-source.mjs';
import { canonicalArchive } from './canonical-archive.mjs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const ROOT = path.resolve(import.meta.dirname, '..');
let out = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : null;
const engine = (await import(pathToFileURL(path.join(ROOT, 'src/index.js')).href)).ENGINE;
const {PRODUCT_VERSION:VERSION} = await import(pathToFileURL(path.join(ROOT,'gateway/product.mjs')).href);
out ||= path.join(tmpdir(), `corplay-${VERSION}.tar.gz`);
const source = buildSource(ROOT);

const include = [
  'bin/corplay.mjs',
  'gateway/service.mjs', 'gateway/paipan.mjs', 'gateway/complete.mjs', 'gateway/rule-evaluator.mjs',
  'gateway/errors.mjs', 'gateway/version.mjs', 'gateway/runtime-inputs.mjs', 'gateway/adapters.mjs', 'gateway/product.mjs', 'gateway/reading.mjs', 'gateway/reading-quality.mjs', 'gateway/reading-pages.mjs', 'gateway/reading-timeline.mjs', 'gateway/reading-response.schema.json', 'gateway/product-errors.mjs', 'gateway/reading-export.mjs', 'gateway/reading-conditions.mjs', 'gateway/reading-retrieval.mjs', 'gateway/reading-knowledge.mjs', 'gateway/mcp-stdio.mjs',
  'gateway/knowledge-lock.json', 'gateway/conflict-lock.json', 'gateway/corpus-lock.json',
  'data/eqtime.json', 'data/jieqi/jieqi-1900-2100.json', 'data/jieqi/overrides-wz.json',
  'data/classics/qiongtong.json', 'data/classics/catalog.json', 'data/topics/topic-index.v1.json',
  ...['yuanhai','ditiansui','sanming','wuxing-dayi','meihua','zengshan','liuren-daquan','qimen-baojian','ziwei-quanshu']
    .map(id => 'data/classics/' + id + '.json'),
  'vendor/lunar.js', 'vendor/lunar.js.LICENSE',
  'skill/corplay/SKILL.md', 'gateway/divination-research.mjs', 'gateway/knowledge-research.mjs', 'gateway/classic-search.mjs', 'gateway/decision-brief.mjs', 'knowledge/search.mjs', 'knowledge/intake.mjs', 'knowledge/public-segments.jsonl',
  'docs/knowledge/MIGRATION-INVENTORY.jsonl',
  'gateway/worker-pool.mjs', 'gateway/worker.mjs',
  'web/server.mjs', 'web/index.html', 'web/style.css', 'web/app.js',
  ...['cast.mjs','reference-data.mjs','cli.mjs','input.schema.json','README.md','LICENSE-METAPHYSICS-ENGINE.txt']
    .map(file => 'systems/yijing/' + file),
  ...['cast.mjs','reference-data.mjs','LICENSE-METAPHYSICS-ENGINE.txt','README.md','input.schema.json'].map(file => 'systems/qimen/' + file),
  'systems/liuren/cast.mjs','systems/liuren/README.md','systems/liuren/input.schema.json', 'gateway/ziwei-research.mjs', 'gateway/compare-domains.mjs', 'gateway/classical-links.mjs', 'knowledge/rules.mjs', 'knowledge/rule.schema.json',
  'data/quotes/meihua-juan1.json', 'data/quotes/meihua-juan2.json', 'data/quotes/yuanhai-officer.json', 'data/quotes/geju-conditions.json', 'data/quotes/zengshan-yongshen.json', 'data/quotes/daliuren-zhinan1.json',
  'data/quotes/zhouyi.json', 'data/quotes/qimen-song.json', 'data/quotes/yuxia-liuke.json', 'data/quotes/ziwei-verses.json',
  ...['ziwei.mjs','oracle.mjs','ziwei-book-tables.json','patterns.mjs','rules.json','volume-one.mjs','volume-one.json','cli.mjs','input.schema.json','package.json','package-lock.json','README.md']
    .map(file => 'systems/ziwei/' + file),
  ...readdirSync(path.join(ROOT,'systems/ziwei/licenses')).map(file => 'systems/ziwei/licenses/' + file),
];
for (const d of ['data/rules', 'data/wenzhen', 'contracts/v1']) {
  for (const f of readdirSync(path.join(ROOT, d))) if (f.endsWith('.json')) include.push(`${d}/${f}`);
}
const srcFiles = [];
(function walk(rel) {
  for (const f of readdirSync(path.join(ROOT, rel))) {
    const p = rel + '/' + f;
    const st = statSync(path.join(ROOT, p));
    if (st.isDirectory()) walk(p);
    else if (f.endsWith('.js') && !f.endsWith('.test.mjs')) srcFiles.push(p);
  }
})('src');
include.push(...srcFiles);
assertTrackedInputs(ROOT,[...include,'tools/package/install.mjs','tools/package/uninstall.mjs','tools/package/README-PACKAGE.md','tools/extract-package.mjs','INSTALL_FOR_AGENT.md']);

const stage = mkdtempSync(path.join(tmpdir(), 'wzh-pkg-'));
const pkg = path.join(stage, `corplay-${VERSION}`);
try {
  for (const rel of include) {
    const dst = path.join(pkg, rel);
    mkdirSync(path.dirname(dst), { recursive: true });
    cpSync(path.join(ROOT, rel), dst);
  }
  // 包内 SKILL.md 放到根，并同时提供标准发现布局 skills/corplay/SKILL.md。
  cpSync(path.join(ROOT, 'skill/corplay/SKILL.md'), path.join(pkg, 'SKILL.md'));
  mkdirSync(path.join(pkg, 'skills/corplay'), { recursive: true });
  cpSync(path.join(ROOT, 'skill/corplay/SKILL.md'), path.join(pkg, 'skills/corplay/SKILL.md'));
  cpSync(path.join(ROOT, 'INSTALL_FOR_AGENT.md'), path.join(pkg, 'INSTALL_FOR_AGENT.md'));
  cpSync(path.join(ROOT, 'tools/package/install.mjs'), path.join(pkg, 'install.mjs'));
  cpSync(path.join(ROOT, 'tools/package/uninstall.mjs'), path.join(pkg, 'uninstall.mjs'));
  cpSync(path.join(ROOT, 'tools/package/README-PACKAGE.md'), path.join(pkg, 'README.md'));
  // vendor/lunar.js 是 UMD（CJS），根 package.json 声明 type=module 会把它当 ESM，必须单独标回。
  writeFileSync(path.join(pkg, 'vendor/package.json'), JSON.stringify({ type: 'commonjs' }, null, 2) + '\n');
  writeFileSync(path.join(pkg, 'package.json'), JSON.stringify({
    name: 'corplay', version: VERSION, type: 'module', private: true,
    bin: { corplay: 'bin/corplay.mjs' }, engines: { node: '>=22' },
  }, null, 2) + '\n');
  writeFileSync(path.join(pkg, 'SOURCE.json'), JSON.stringify({schema_version:1, ...source, product_name:'corplay',product_version:VERSION,engine_version:engine.version, archive_format:'canonical-pax-ustar-gzip-v1', node_required:'>=22', build_node:process.version, build_zlib:process.versions.zlib}, null, 2) + '\n');
  // 计算包内校验和
  const files = [];
  (function walk(dir) {
    for (const f of readdirSync(dir)) {
      const p = path.join(dir, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (f !== 'SHA256SUMS') files.push(path.relative(pkg, p).split(path.sep).join('/'));
    }
  })(pkg);
  files.sort();
  const sums = files.map((f) => `${createHash('sha256').update(readFileSync(path.join(pkg, f))).digest('hex')}  ${f}`).join('\n') + '\n';
  writeFileSync(path.join(pkg, 'SHA256SUMS'), sums);

  mkdirSync(path.dirname(out), { recursive: true });
  writeFileSync(out, canonicalArchive(stage, `corplay-${VERSION}`));
  const bytes = statSync(out).size;
  const digest = createHash('sha256').update(readFileSync(out)).digest('hex');
  console.log(JSON.stringify({
    package: path.basename(out), product_name:'corplay', version: VERSION, engine_version:engine.version, ...source, node:process.version, zlib:process.versions.zlib,
    extractor_sha256:createHash('sha256').update(readFileSync(path.join(ROOT,'tools/extract-package.mjs'))).digest('hex'),
    files: files.length + 1,
    installed_bytes: [...files, 'SHA256SUMS'].reduce((n,f)=>n+statSync(path.join(pkg,f)).size,0),
    file_manifest: [...files, 'SHA256SUMS'].map(f=>({path:f,bytes:statSync(path.join(pkg,f)).size,sha256:createHash('sha256').update(readFileSync(path.join(pkg,f))).digest('hex')})),
    packed_bytes: bytes, packed_kb: Math.round(bytes / 1024), sha256: digest,
    excluded: ['tests', 'gateway/server|oauth|deployment', 'data/classics/*（除公版穷通宝鉴）', 'docs', 'out', '.git', 'Docker'],
  }, null, 2));
} finally {
  rmSync(stage, { recursive: true, force: true });
}
