# 证据包 CLI 校验实测（2026-12-02）

Node v22.23.5；合成盘 synthetic-2020-male-001。

## 1. 生成并校验

```
node --input-type=module -e 'exportEvidencePack(req) → /tmp/pack.json'
# records=95, pack_sha256=9a8daee01d9e…
cat /tmp/pack.json | node bin/corplay.mjs verify-evidence
# → {"valid":true, identity:{facts_sha256:39791d12…, core_fingerprint:5ed213f4…, analysis_sha256:066dfc59…, knowledge_commit:7f38012…}}，exit 0
```

## 2. 篡改必须被拒

```
把 pack.identity.facts_sha256 改成 64 个 0
cat /tmp/pack-tampered.json | node bin/corplay.mjs verify-evidence
# → {"valid":false,"reason":"DIGEST_MISMATCH"}，exit 1
```

## 结论

CLI 侧证据包「导出 → 重算 → 校验」闭环成立；篡改输入会被 digest 校验拒绝。
Web 侧同一接口此前已实测 valid=true（93→95 记录随判断层记录增加而变化，属预期）。
