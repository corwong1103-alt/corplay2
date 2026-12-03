// Integrity of tool-produced reports, not an independent validation of traditional predictions.
import {createHash} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {callTool} from './service.mjs';
import {SYNTHETIC_CASES} from './synthetic-cases.mjs';
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function auditReport(request,report) {
 let expected;try{expected=callTool('wenzhen_report',request);}catch{return {pass:false,checks:[{id:'request',pass:false}]};}
 const r=report||{},checks=[
  {id:'api-format-status',pass:r.api_version==='wenzhen.report.v1'&&r.format==='markdown'&&r.status==='partial'},
  {id:'input-identity',pass:equal(r.chart?.input,expected.chart.input)},
  {id:'deterministic-core-facts',pass:equal(r.chart?.facts,expected.chart.facts)},
  {id:'engine-identity',pass:equal(r.chart?.engine,expected.chart.engine)},
  {id:'approved-conditional-decisions',pass:equal(r.analysis,expected.analysis)&&equal(r.rule_evaluations,expected.rule_evaluations)&&r.knowledge_commit===expected.knowledge_commit&&equal(r.knowledge_conflicts,expected.knowledge_conflicts)},
  {id:'explicit-limitations',pass:equal(r.unresolved,expected.unresolved)&&equal(r.chart?.caveats,expected.chart.caveats)},
  {id:'complete-unmodified-markdown',pass:typeof r.markdown==='string'&&r.markdown===expected.markdown}
 ];
 return {pass:checks.every(x=>x.pass),checks,report_sha256:createHash('sha256').update(JSON.stringify(r)).digest('hex'),validation_scope:'trusted deterministic tool output integrity; not independent prediction/scientific/human prose validation'};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 if(process.argv.length!==2||!process.env.GITHUB_ACTIONS)throw Error('E_CLOUD_SYNTHETIC_ONLY');
 const samples=Object.entries(SYNTHETIC_CASES).map(([case_id,request])=>{const report=callTool('wenzhen_report',request);return {case_id,kind:'public_synthetic',audit:auditReport(request,report),report};});
 writeFileSync('tool-report-samples.json',JSON.stringify({task:'WZ-MASTER-001',status:samples.every(x=>x.audit.pass)?'PASS':'FAIL',samples},null,2)+'\n',{mode:0o600});
 console.log(JSON.stringify({synthetic_tool_reports:samples.length,pass:samples.every(x=>x.audit.pass)}));
 process.exit(samples.every(x=>x.audit.pass)?0:1);
}
