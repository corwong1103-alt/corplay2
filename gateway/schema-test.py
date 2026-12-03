"""Real Draft2020-12 validation on synthetic fixtures; never print chart payloads."""
import json, pathlib, subprocess, copy
from jsonschema import Draft202012Validator
from referencing import Registry, Resource
root=pathlib.Path(__file__).resolve().parent.parent
req=json.loads((root/'contracts/v1/paipan.request.schema.json').read_text())
res=json.loads((root/'contracts/v1/paipan.response.schema.json').read_text())
registry=Registry().with_resource(req['$id'],Resource.from_contents(req))
request_validator=Draft202012Validator(req)
response_validator=Draft202012Validator(res,registry=registry)
code="""import {paipan} from './gateway/paipan.mjs';import {SYNTHETIC_CASES} from './gateway/synthetic-cases.mjs';const r=Object.values(SYNTHETIC_CASES);console.log(JSON.stringify(r.map(x=>({request:x,response:paipan(x)}))));"""
cases=json.loads(subprocess.check_output(['node','--input-type=module','-e',code],cwd=root))
for c in cases:
    request_validator.validate(c['request'])
    response_validator.validate(c['response'])
    for mutate in [
        lambda x:x['input'].pop('api_version'),
        lambda x:x['facts']['pillars'].pop(),
        lambda x:x['facts']['yun']['dayun'].pop(),
        lambda x:x['facts']['yun']['start'].update(s=60),
        lambda x:x['engine'].update(fingerprint='bad'),
        lambda x:x['facts'].pop('provenance'),
    ]:
        broken=copy.deepcopy(c['response']); mutate(broken)
        assert not response_validator.is_valid(broken), 'mutation escaped response validator'
    for patch in [{'time_precision':'unknown'},{'timezone_offset_minutes':0},{'calendar':'lunar'},{'x':'private'}]:
        assert not request_validator.is_valid(dict(c['request'],**patch))
print('Draft202012 schema: positive and mutation tests PASS')

registry=registry.with_resource(res['$id'],Resource.from_contents(res))
knowledge=json.loads((root/'contracts/v1/knowledge.defs.schema.json').read_text())
Draft202012Validator.check_schema(knowledge)
registry=registry.with_resource(knowledge['$id'],Resource.from_contents(knowledge))
code="""import {callTool} from './gateway/service.mjs';import {SYNTHETIC_CASES} from './gateway/synthetic-cases.mjs';const r=Object.values(SYNTHETIC_CASES)[0];console.log(JSON.stringify(['analyze','report','evidence'].map(n=>({name:n,value:callTool('wenzhen_'+n,n==='evidence'?{rule_ids:['BZ-RULE-000013']}:r)}))));"""
for sample in json.loads(subprocess.check_output(['node','--input-type=module','-e',code],cwd=root)):
    schema=json.loads((root/('contracts/v1/'+sample['name']+'.response.schema.json')).read_text())
    Draft202012Validator.check_schema(schema)
    validator=Draft202012Validator(schema,registry=registry)
    validator.validate(sample['value'])
    broken=copy.deepcopy(sample['value']);broken['api_version']='wrong'
    assert not validator.is_valid(broken)
    unknown=copy.deepcopy(sample['value']);unknown['invented_life_prediction']='must reject'
    assert not validator.is_valid(unknown), 'unknown response field escaped schema'
    if sample['name'] in ['analyze','report']:
        for mutation_index,mutate in enumerate([
            lambda x:x['analysis'][0].update(rule_id='BZ-RULE-999999'),
            lambda x:x['analysis'][0].update(source_sha256='0'*64),
            lambda x:x['analysis'][0].update(pages=['pdf:999999']),
            lambda x:x['analysis'][0].update(condition_result='excluded'),
            lambda x:x['rule_evaluations'].pop(),
            lambda x:x['rule_evaluations'][0]['checks'][0].update(result='invented'),
        ]):
            bad=copy.deepcopy(sample['value']);mutate(bad)
            assert not validator.is_valid(bad), sample['name']+' mutation '+str(mutation_index)+' escaped schema'
print('analyze/report/evidence real response schemas and approved-rule mutation tests PASS')

# Evidence request contract: documented "exactly one selector" is validated for real,
# not just referenced by the OpenAPI file.
evreq=json.loads((root/'contracts/v1/evidence.request.schema.json').read_text())
Draft202012Validator.check_schema(evreq)
evv=Draft202012Validator(evreq)
evv.validate({'rule_ids':['BZ-RULE-000013']})
evv.validate({'corpus_ids':['WZ-CLS-000001']})
for bad in [
    {'rule_ids':['BZ-RULE-000013'],'corpus_ids':['WZ-CLS-000001']},
    {'rule_ids':['BZ-RULE-000013','BZ-RULE-000013']},
    {'rule_ids':['bad-id']},
    {'rule_ids':['BZ-RULE-000013'],'x':1},
    {},
]:
    assert not evv.is_valid(bad), 'evidence request negative escaped: '+repr(bad)
print('evidence request schema: exactly-one-selector and negative cases PASS')
