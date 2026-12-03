> **已被取代（2026-11-12，V5.0）**：产品正式变更为「GitHub 分发的可安装 Agent 工具」（MCP stdio + CLI + SKILL.md），不再需要公网托管、域名或付费云。本文件仅作历史记录，**不是当前交付前提**，也不再推荐部署。当前方案见 `PRODUCT-V5-LOCAL-TOOL.md`。

# Wenzhen Staging 托管方案（首选与理由）

日期：2026-11-12｜执行者：ZCode｜状态：**方案已定，未部署（等待用户授权）**

> 价格来自各平台官方定价页（2026-11-12 读取）；价格与政策会变，部署前需以当时页面为准。
> 本方案不购买、不创建任何收费资源。

## 1. 实测资源（决定规格的唯一依据）

| 指标 | 本机（darwin/arm64, Node 26） | 云端 Runner（linux/x64, Node 20） |
|---|---|---|
| 启动耗时（spawn → WZH_READY） | 89–142 ms | **79 ms** |
| 峰值 RSS | 197.7–206.4 MB | **186 MB** |
| 串行请求 p95 | 79–94 ms | **142 ms** |
| 并发 4 p95 | 138–139 ms | **369 ms** |
| 并发 8 状态 | 全 200 | 全 200 |
| 重启后启动 | 85–127 ms | **80 ms** |
| 重启后旧 OAuth 令牌 | 401（内存态失效） | 同 |

结论：

- **最低内存 256 MB 可行但只剩约 25% 余量**（186 MB 峰值），并发升高容易 OOM。
- **推荐 512 MB**：给 worker 峰值与系统开销留一倍余量。
- 1 个共享 vCPU 足够：并发 8 仍全 200，p95 未失控。
- 不需要数据库、不需要持久卷（服务无状态，OAuth 为内存态）。
- 启动 <100 ms，冷启动代价可接受；但**冷启动会让 OAuth 令牌全部失效**，因此 staging 应常驻。

## 2. 候选对比（官方价格，2026-11-12）

| 维度 | **Fly.io**（shared-cpu-1x 512MB） | Render（Free / $7 档） | Hetzner Cloud（VPS） |
|---|---|---|---|
| 月费 | **$3.69**（512MB，Ashburn/Secaucus 价） | Free / $7（512MB，0.5 CPU） | 官方页仅给「起价 €5.99/月，不含 VAT」，未给出具体机型规格 |
| 是否需要域名 | **不需要**，自带 `*.fly.dev` | 不需要，自带 `*.onrender.com` | 需要自备域名 + 自管 Caddy |
| HTTPS | 自动 | 自动 | 自己配（Caddy/certbot） |
| Docker 镜像 | **支持**（直接 `fly deploy`） | 支持 Docker 构建 | 支持（自己装 Docker） |
| Secrets | `fly secrets set` | 环境变量/Secret | 自己管 |
| 常驻 | 支持关闭 auto-stop，`min_machines_running=1` | Free 档 **15 分钟无流量即休眠，冷启动约 1 分钟**；付费档常驻 | 常驻 |
| 信用卡 | **必须**（新账号可先试用，之后要卡） | 免费档不强制（超限会被暂停） | 需卡/PayPal |
| 停止/删除 | 删机器即停计费；`fly apps destroy` | 删服务 | `poweroff` + 删除 |
| 低账单政策 | **个人组织账单 < $5 会豁免**（官方页写明），512MB 方案约 $3.69，落在豁免区间 | 免费档有休眠 | 无 |
| 主要风险 | 政策变化；绑卡；共享 IP | Free 档休眠会让 MCP 首调等 1 分钟、OAuth 令牌失效 | 运维成本最高，需要自己维护系统与证书 |

补充事实（原文）：

- Fly：「New organizations don't have a free tier or a monthly free usage allowance」「Bills under $5 for personal orgs are waived」「Shared IPv4 and IPv6: free」。
- Render：「spins down a Free web service that goes 15 minutes without receiving any inbound traffic」「takes about one minute」。
- Hetzner：官方云页面只显示「€ 5.99 per month, excl. VAT」起价，未列具体机型；因此不把它当首选，避免按猜测报价。

## 3. 首选：Fly.io `shared-cpu-1x` / 512 MB / `hkg`

**为什么是它**

1. 现有 `gateway/Dockerfile` 可直接部署，不用改计算核心，也不用在本机装 Docker。
2. 自带 HTTPS 与 `*.fly.dev` 主机名，**不需要买域名**。
3. 支持常驻（关 auto-stop），正好规避 OAuth 内存态在休眠后失效的问题。
4. 512 MB 对实测 186 MB 峰值有一倍余量；1 共享 CPU 足够当前并发。
5. 官方明确「个人组织账单 < $5 豁免」，$3.69 落在豁免区间——**大概率实际 $0，但必须绑卡，且政策可能变**。
6. 停止与删除都是一条命令，适合 staging。

**为什么不选另外两个**

- Render Free：15 分钟休眠 + 约 1 分钟冷启动，ChatGPT 首次调用会超时或体验极差；且休眠必丢 OAuth 令牌。$7 档可用但比 Fly 贵。
- Hetzner：长期更便宜，但要自己装 Docker、配 Caddy、管证书与系统更新；对一个 staging 端点属于过度运维，且官方页没给准确机型价格。

## 4. 部署步骤（获得授权后执行）

```bash
# 1) 登录（用户本人完成一次）
fly auth login

# 2) 创建应用（名字必须全局唯一；若被占用改 app 名）
fly apps create wenzhen-staging

# 3) 写 secrets（值不要出现在命令行历史里，用 stdin）
fly secrets set --app wenzhen-staging WZH_OAUTH_OWNER_SECRET="$(cat /secure/owner_secret)"
fly secrets set --app wenzhen-staging WZH_TOKENS_FILE=/run/secrets/tokens   # 或用 fly secrets 注入整份 JSON

# 4) 部署（在仓库根目录）
fly deploy --config gateway/deployment/fly.toml

# 5) 验收
node gateway/deployment/mcp-smoke.mjs --url https://wenzhen-staging.fly.dev --discovery
node gateway/deployment/mcp-smoke.mjs --url https://wenzhen-staging.fly.dev --token <令牌>
```

说明：容器当前从 `WZH_TOKENS_FILE` 读取令牌文件；Fly 的 secrets 是环境变量，部署时需要把令牌 JSON 写到容器内的只读路径（entrypoint 或 `WZH_TOKENS` 直接注入）。这一点在首次部署时要按实际镜像能力确认，不能假设。

## 5. 停止、撤销与回滚

| 动作 | 命令 | 影响 |
|---|---|---|
| 停止计费 | `fly apps destroy wenzhen-staging` | 应用与机器删除，端点立即失效 |
| 暂停但保留 | `fly machines stop <id>` | 停止计费（根文件系统仍按 $0.15/GB/月） |
| 撤销 OAuth | 删除应用或重启机器 | 内存态令牌全部失效，需重新授权 |
| 回滚 | `fly deploy --image <上一版镜像>` | 版本指纹会变；客户端需重新核对 fingerprint |

## 6. 授权后 ChatGPT 怎么连

1. 端点：`https://wenzhen-staging.fly.dev/mcp`
2. ChatGPT → Plugins → **+** → Add custom MCP server
3. Name `Wenzhen`；Connection 选 Public endpoint；URL 填上面的地址
4. Authentication 选 **OAuth**（客户端自动读元数据并动态注册）
5. 创建 → 安装 → 首次调用输入主人口令
6. 测试命例：`2020-01-15 00:00` 男，+08:00，经度 120；期望四柱 `己亥 丁丑 丁巳 庚子`
7. 核对 `engine.fingerprint` 与 `facts` digest（用 `mcp-smoke` 同一条命令）

## 7. 已验证 / 未验证

| 项 | 状态 |
|---|---|
| 容器可构建（云端 Runner） | PASS（既有 container 作业） |
| 启动/内存/并发实测 | PASS（本机 + 云端 Runner） |
| OAuth 全流程与负例 | PASS（本机与云端测试） |
| `mcp-smoke` 11 项 | PASS（本机回环） |
| 公网 HTTPS 端点 | **NOT_RUN**（未部署） |
| ChatGPT 真实调用 | **NOT_RUN** |
| 第二位真实 Agent | **NOT_RUN** |
| 生产级认证持久化 | **未实现**（内存态，重启失效；仅 staging 可接受） |

## 8. 一次性最小授权申请

需要用户批准的事项（只此一次）：

1. 注册/使用 **Fly.io** 账号并**绑定信用卡**（平台要求）。
2. 创建 1 台 `shared-cpu-1x` / 512 MB 机器，区域 `hkg`，常驻。
3. 费用：按官方价约 **$3.69/月**；个人组织账单 < $5 按官方政策豁免，可能实际 $0；不含出网流量（预计可忽略）。
4. 允许我把 staging 端点设为**公网可访问**，但**仅 OAuth 保护**、**仅公开合成命例**，不接真实出生资料。
5. 联调结束我执行 `fly apps destroy`，端点立即失效。

不批准也完全可以：其余工程已全部完成，只有「公网端点 / ChatGPT 真实调用 / 第二 Agent」三项保持 BLOCKED。
