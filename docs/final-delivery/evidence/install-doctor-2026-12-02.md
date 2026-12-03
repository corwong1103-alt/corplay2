# 隔离安装 / doctor / MCP / 卸载实测（2026-12-02）

Node：v22.23.5（~/.local/toolchains/node-v22.23.5-darwin-arm64）
前缀：`/tmp/corplay-final-check`（测试用，已删）

## 1. 安装

```
node tools/install-local.mjs --prefix /tmp/corplay-final-check
→ exit 0；产物 bin/ + corplay-3.0.0/ + installed.json；占用 11MB
```

## 2. doctor

```
node tools/doctor-local.mjs --prefix /tmp/corplay-final-check
→ exit 0（逐文件 SHA256SUMS 校验通过；输出 MCP 启动命令）
```

## 3. 安装后 MCP stdio 实测

对 `corplay-3.0.0/gateway/mcp-stdio.mjs` 发送 JSON-RPC：

- initialize → serverInfo.name = `corplay`
- tools/list → `corplay_paipan, corplay_analyze, corplay_report, corplay_evidence, corplay_divination, corplay_knowledge`
- tools/call `corplay_knowledge`
  `{question:"紫微斗数里命宫主星怎么看", pillars:["甲辰","癸酉","甲午","辛未"], system:"ziwei", limit:3}`
  → `classics.status=hit`，hits=3，首条 `紫微斗数全书`

结论：安装后的运行时能加载 9 部古籍语料并完成「按盘按题」取证。

## 4. 卸载

```
node corplay-3.0.0/uninstall.mjs
→ {"uninstalled":true,"version":"3.0.0","prefix":"/tmp/corplay-final-check", ...} exit 0
```

## 5. 未覆盖

- Web 浏览器端（本轮未跑）
- 真实注册客户端（NOT_RUN，需用户启动）
- 紫微依赖安装路径（本轮未用 `--ziwei`）
