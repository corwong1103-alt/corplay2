import {execFileSync} from 'node:child_process';
import {performance} from 'node:perf_hooks';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {SYNTHETIC_CASES} from '../gateway/synthetic-cases.mjs';

const runtime = resolve(process.argv[2] ?? '.');
const {callTool,toolDefinitions} = await import(pathToFileURL(resolve(runtime,'gateway/product.mjs')));
const {startWeb} = await import(pathToFileURL(resolve(runtime,'web/server.mjs')));
const args = SYNTHETIC_CASES['synthetic-2020-male-001'];
const samples = [
  ['paipan',args],
  ['report',args],
  ['knowledge',{term:'正官',system:'bazi',limit:3}],
  ['divination',{system:'daliuren',method:'supplied_calendar',month_general:'亥',day_ganzhi:'甲子',hour_branch:'卯'}],
  ['ziwei',{calendar:'solar',date:'2024-06-04',time_index:9,sex:'male',leap_month_policy:'split',reference_date:'2026-06-15'}],
];
const discoverable=new Set(toolDefinitions().map(tool=>tool.name));
const measured = [];
const rounded = value=>Math.round(value*10)/10;
for (const [name,input] of samples) {
  const tool = 'corplay_'+name;
  if (!discoverable.has(tool)) continue;
  const first = performance.now();
  const out = execFileSync(process.execPath,[resolve(runtime,'bin/corplay.mjs'),name],{
    input:JSON.stringify(input),stdio:['pipe','pipe','pipe'],
  });
  const cold = performance.now()-first;
  const repeated = [];
  for (let i=0;i<12;i++) {
    const start = performance.now();
    callTool(tool,input);
    repeated.push(performance.now()-start);
  }
  repeated.sort((a,b)=>a-b);
  measured.push({tool,cold_process_ms:rounded(cold),warm_median_ms:rounded((repeated[5]+repeated[6])/2),stdout_bytes:out.length});
}

const {url,server} = await startWeb();
let concurrent;
try {
  const index = await (await fetch(url)).text();
  const token = index.match(/name="corplay-session" content="([a-f0-9]{64})"/)[1];
  const request = async () => {
    const response = await fetch(url+'/api/tool',{
      method:'POST',headers:{'content-type':'application/json','x-corplay-session':token,origin:url},
      body:JSON.stringify({tool:'corplay_report',args}),
    });
    return {status:response.status,digest:(await response.json()).identity?.facts_sha256};
  };
  const start = performance.now();
  const reads = await Promise.all(Array.from({length:4},request));
  concurrent = {
    loopback_requests:reads.length,total_ms:rounded(performance.now()-start),
    status:reads.map(response=>response.status),
    identical_facts:reads.every(response=>response.digest && response.digest===reads[0].digest),
  };
  if (!concurrent.identical_facts) throw new Error('Repeated requests produced different facts.');
} finally {
  await new Promise(resolve=>server.close(resolve));
}
console.log(JSON.stringify({
  node:process.version,platform:process.platform,arch:process.arch,
  measured,concurrent,rss_mib:rounded(process.memoryUsage.rss()/2**20),
},null,2));
