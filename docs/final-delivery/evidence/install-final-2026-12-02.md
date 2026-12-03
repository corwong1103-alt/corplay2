# 判断层接入后的安装与证据链复验（2026-12-02）

Node v22.23.5。

## 1. 隔离安装 / doctor

```
node tools/install-local.mjs --prefix /tmp/corplay-final2   → exit 0（11MB）
node tools/doctor-local.mjs --prefix /tmp/corplay-final2    → exit 0
```

## 2. 安装后 MCP 加载判断层记录

对安装包 `gateway/mcp-stdio.mjs` 调用 `corplay_analyze`（evidence_pack / section=decision-brief）：
返回 `record_id=decision-brief` 的分页条目，说明安装包能加载新增判断层与
`data/quotes/geju-conditions.json`。

## 3. 安装包内分页完整性（本次已实测）

直接 import 安装包 `corplay-3.0.0/gateway/reading.mjs`，按 cursor 循环拉取
`decision-brief`：**10 页取完（complete=true）**，内容包含
`claim_checklist`、`zhuqiao-strength`、`qiyun-caliber`。
（首轮测试因请求缺 `calendar` 字段报 E_MISSING_FIELD，补齐后通过；不是产品缺陷。）

## 4. 卸载

上一轮已实测 `uninstall.mjs → {"uninstalled":true} exit 0`；本轮前缀已清理。
