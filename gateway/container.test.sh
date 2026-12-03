#!/usr/bin/env bash
# Ephemeral GitHub runner only; no image push or public deployment.
set -euo pipefail
umask 077
docker build -f gateway/Dockerfile -t wenzhen-test .
WZH_TEST_TOKEN="$(node --input-type=module -e "import{randomBytes}from'node:crypto';console.log(randomBytes(32).toString('hex'))")"
WZH_HEALTH_TOKEN="$(node --input-type=module -e "import{randomBytes}from'node:crypto';console.log(randomBytes(32).toString('hex'))")"
WZH_TEST_TOKENS="$(node --input-type=module -e 'console.log(JSON.stringify([{token:process.argv[1],scopes:["wenzhen_paipan","wenzhen_analyze","wenzhen_report","wenzhen_evidence"]},{token:process.argv[2],scopes:[]}]))' "$WZH_TEST_TOKEN" "$WZH_HEALTH_TOKEN")"
container="$(docker run -d --read-only --cap-drop ALL --security-opt no-new-privileges --pids-limit 64 --memory 256m --cpus 1 -e WZH_TOKENS="$WZH_TEST_TOKENS" -p 127.0.0.1::8080 wenzhen-test)"
trap 'docker rm -f "$container" >/dev/null' EXIT
port="$(docker port "$container" 8080/tcp | cut -d: -f2)"
for i in $(seq 1 30); do
 if curl -fsS -H "Authorization: Bearer $WZH_HEALTH_TOKEN" "http://127.0.0.1:$port/healthz" >/dev/null; then break;fi
 sleep 1
done
test "$(docker exec "$container" id -u)" != "0"
test "$(docker exec "$container" node --version)" = "v22.23.5"
test "$(docker exec "$container" dpkg-query -W -f '${Version}' zlib1g)" = "1:1.3.dfsg+really1.3.1-1+deb13u1"
if docker exec "$container" sh -c 'command -v npm >/dev/null || command -v yarn >/dev/null'; then
 echo "FAIL: unnecessary package manager present in runtime"; exit 1
fi
if docker exec "$container" touch /app/WZH_READONLY_PROBE 2>/dev/null; then
 echo "FAIL: container root filesystem is writable"; exit 1
fi
WZH_TEST_TOKEN="$WZH_TEST_TOKEN" WZH_TEST_PORT="$port" node --input-type=module - <<'JS'
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SYNTHETIC_CASES} from './gateway/synthetic-cases.mjs';
import {callTool} from './gateway/service.mjs';
const url='http://127.0.0.1:'+process.env.WZH_TEST_PORT;
const headers={'Content-Type':'application/json',Authorization:'Bearer '+process.env.WZH_TEST_TOKEN,Accept:'application/json, text/event-stream','MCP-Protocol-Version':'2025-06-18'};
const post=(path,args)=>fetch(url+path,{method:'POST',headers,body:JSON.stringify(args)});
assert.equal((await fetch(url+'/healthz')).status,401);
const request=SYNTHETIC_CASES['synthetic-2020-male-001'];
for(const name of ['paipan','analyze','report','evidence']){
 const args=name==='evidence'?{rule_ids:['BZ-RULE-000013']}:request,result=await post('/v1/'+name,args);
 assert.equal(result.status,200);assert.deepEqual(await result.json(),callTool('wenzhen_'+name,args));
}
let parity=0;
for(const file of ['public-reference-2026-11-12.json','boundary-reference-2026-11-12.json']){
 const fixture=JSON.parse(readFileSync('gateway/fixtures/'+file));
 for(const c of fixture.cases){
  const args={...request,birth_datetime:c.birth_datetime,sex:c.sex,late_zi:c.late_zi,jieqi_source:'wz'};
  const response=await post('/v1/paipan',args);assert.equal(response.status,200);
  const p=await response.json();
  assert.equal(p.facts.pillars.map(x=>x.gz).join(''),c.pillars,c.id);
  assert.deepEqual(p.facts.yun.dayun.map(x=>x.gz),c.dayun,c.id);
  assert.equal(p.facts.yun.jiaoYun,c.jiaoyun,c.id);
  assert.deepEqual([p.facts.yun.start.age.y,p.facts.yun.start.age.m,p.facts.yun.start.age.d],c.qiyunarr.slice(0,3),c.id);
  parity++;
 }
}
const rpc=async(method,params)=>{const r=await post('/mcp',{jsonrpc:'2.0',id:1,method,params});assert.equal(r.status,200);return r.json();};
assert.equal((await rpc('initialize',{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'SIMULATED-container',version:'1'}})).result.protocolVersion,'2025-06-18');
assert.equal((await rpc('tools/list',{})).result.tools.length,4);
assert.deepEqual((await rpc('tools/call',{name:'wenzhen_paipan',arguments:request})).result.structuredContent,callTool('wenzhen_paipan',request));
assert.equal(parity,52);
console.log('non-root/read-only/resource-restricted container: four API tools, MCP and 52/52 independent reference cases PASS; SIMULATED');
JS
docker inspect "$container" --format '{"image_id":{{json .Image}},"user":{{json .Config.User}},"read_only":{{json .HostConfig.ReadonlyRootfs}},"privileged":{{json .HostConfig.Privileged}},"cap_drop":{{json .HostConfig.CapDrop}},"security_opt":{{json .HostConfig.SecurityOpt}},"memory_bytes":{{.HostConfig.Memory}},"nano_cpus":{{.HostConfig.NanoCpus}},"pids_limit":{{.HostConfig.PidsLimit}}}' > container-runtime.json
docker exec "$container" node --version
docker image inspect wenzhen-test --format '{{.Id}}'
