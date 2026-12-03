# ChatGPT 接入 Wenzhen（自定义 MCP 服务器）

状态：**工程已就绪；公网 HTTPS 端点未部署（需用户授权）**。本文给出可直接执行的部署与填写步骤，以及验收标准。

## 一、为什么必须补 OAuth

ChatGPT「Plugins → + → Add custom MCP server」的连接方式（2026-11 文档）只有三类：

1. **OAuth**
2. **No authentication**
3. **OAuth 或无认证（混合）**

**没有 Bearer / API Key 输入框**。因此：

- 不能靠静态 Bearer 让 ChatGPT 直连；
- 也不能为了连通就开匿名访问（用户未授权）。

本轮在网关内实现了同源 OAuth 2.1 授权服务器：

| 能力 | 实现 | 测试 |
|---|---|---|
| 授权服务器元数据 | `GET /.well-known/oauth-authorization-server` | `gateway/oauth.test.mjs` |
| 受保护资源元数据 | `GET /.well-known/oauth-protected-resource` | 同上 |
| 401 带 `WWW-Authenticate: Bearer resource_metadata=…` | 网关 | 同上 |
| 动态客户端注册（DCR） | `POST /oauth/register`，redirect 必须 https 且在允许前缀内 | 同上 |
| 授权码 + PKCE S256 | `GET/POST /oauth/authorize`，一次性主人口令批准 | 同上 |
| 令牌与刷新 | `POST /oauth/token`，刷新即轮换，旧 refresh 立刻作废 | 同上 |
| 访问令牌访问四工具 | `POST /mcp` | 同上 + `mcp-smoke.mjs` |

明确边界：单用户、**内存态**——网关重启后客户端注册与令牌失效，需要重新授权；不签发 client_secret；口令只从文件/环境变量读，不写日志。

## 二、部署前置（三选一，均需你授权）

### 方案 A：Cloudflare 快速隧道（不买域名、不买服务器）

适合先做一次真实 ChatGPT 联调。代价：URL 每次重启都变，且这台 Mac 必须保持开机联网；不是生产方案。

```bash
# 1) 本机起网关（只监听回环）
node gateway/deployment/issue-token.mjs --out /tmp/wzh-tokens.json
printf '%s' '换成你自己的≥16位主人口令' > /tmp/wzh-owner-secret
export WZH_TOKENS_FILE=/tmp/wzh-tokens.json
export WZH_OAUTH_OWNER_SECRET_FILE=/tmp/wzh-owner-secret
# 第一次先起隧道拿到 URL，再带着该 URL 重启网关
cloudflared tunnel --url http://127.0.0.1:8080
# 假设拿到 https://xxxx-yyyy.trycloudflare.com
export WZH_OAUTH_PUBLIC_URL=https://xxxx-yyyy.trycloudflare.com
node gateway/server.mjs
```

> `WZH_OAUTH_PUBLIC_URL` 必须与隧道 URL **完全一致**，否则元数据里的 issuer 不对，ChatGPT 会在授权阶段失败。

### 方案 B：命名隧道 + 自有域名

需要 Cloudflare 账号与一个已托管域名（无服务器费用，但仍属对外公开部署，需授权）。

```bash
cloudflared tunnel create wenzhen
cloudflared tunnel route dns wenzhen wzh.example.com
# config.yml ingress 指向 http://127.0.0.1:8080
cloudflared tunnel run wenzhen
```

### 方案 C：自有主机 + Caddy（自动 HTTPS）

需要一台可开 80/443 的主机与已解析域名：

```bash
export WZH_DOMAIN=wzh.example.com
export WZH_TOKEN_FILE=/srv/wzh/secrets/tokens.json
export WZH_OWNER_SECRET_FILE=/srv/wzh/secrets/owner_secret
docker compose -f gateway/deployment/compose.public.yaml up -d --build
```

三种方案都不改变计算核心；容器仍是非 root、只读、去 npm、固定 digest。

## 三、ChatGPT 里的填写步骤

1. 打开 `chatgpt.com/plugins` → **+** → **Add custom MCP server**。
2. Name：`Wenzhen`；Description：`确定性八字排盘与已批准规则分析，只读`。
3. Connection：选 **Public endpoint**，URL 填 `https://<你的域名>/mcp`（必须带 `/mcp`）。
4. Authentication：选 **OAuth**。ChatGPT 会自动读取 `/.well-known/oauth-authorization-server` 并动态注册；一般不需要手填 client id/secret。
5. 确认风险提示 → **Create as a plugin** → 安装。
6. 首次调用会弹出授权页，输入你设置的**主人口令**批准。
7. 在 ChatGPT 里切到 **Work** 标签，输入 `@` 选择该插件。

## 四、验收标准（真实调用，不是模拟）

用公开合成命例（虚构，不含真实个人资料）：

```
出生：2020-01-15 00:00（公历）
性别：男
时区：+08:00，经度 120，真太阳时关，早晚子时关，节气源 lunar-js，参考年 2026
期望四柱：己亥 丁丑 丁巳 庚子
```

ChatGPT 侧必须实际调用 `wenzhen_paipan`，并核对：

- 四柱 = `己亥 丁丑 丁巳 庚子`
- `engine.fingerprint` 为 64 位十六进制，且与 `curl /healthz` 返回一致
- `facts` 的 SHA-256（facts digest）可复算
- `wenzhen_analyze` / `wenzhen_evidence` / `wenzhen_report` 均可调用

服务端侧用同一条命令自检（真实 HTTPS 请求）：

```bash
node gateway/deployment/mcp-smoke.mjs --url https://<你的域名> --discovery
node gateway/deployment/mcp-smoke.mjs --url https://<你的域名> --token <令牌>
```

`--discovery` 检查 OAuth 元数据与「匿名请求被拒且带 resource_metadata」；带令牌的那次跑完整 MCP 生命周期并核对 fingerprint / facts digest。

## 五、故障排查

| 现象 | 原因 | 处理 |
|---|---|---|
| ChatGPT 说无法连接 | URL 少了 `/mcp`，或隧道没起 | 用 `mcp-smoke --discovery` 先确认 |
| 授权页打不开 / 404 | `WZH_OAUTH_PUBLIC_URL` 与真实域名不一致 | 改成实际 https 源后重启 |
| 401 循环 | 元数据不可匿名读，或 issuer 不匹配 | `curl https://host/.well-known/oauth-authorization-server` 应返回 200 |
| 工具列表为空 | 令牌 scope 不含工具 | OAuth 默认给四个工具；静态令牌见 `issue-token.mjs --scopes` |
| 406 | 客户端没带 `Accept: application/json, text/event-stream` | 网关按 MCP 规范要求两个都要 |
| 409 | 客户端指纹头与服务器不一致 | 核对 `/healthz` 的 fingerprint |
| 429 | 单令牌每分钟超过 60 次 | 退避后重试 |

## 六、仍未完成

- 公网端点未部署：需要你从 A/B/C 中选一个并授权（见交付说明里的最小授权请求）。
- ChatGPT 真实调用未发生：只有端点就绪并由你完成插件创建后才可验收，当前状态是 `BLOCKED_DEPLOY_AUTH`，不是 `PASS`。
- 第二位真实 Agent 对照同样等待端点。
