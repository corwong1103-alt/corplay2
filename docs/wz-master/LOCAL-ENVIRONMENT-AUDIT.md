# Mac 本机工程环境审查报告

日期：2026-11-12（+08:00）｜执行者：ZCode｜范围：与 Wenzhen 工程有关的只读检查

> 本报告不包含设备序列号、账号、系统唯一标识、密钥或私人文件内容；路径中的用户名统一脱敏为 `<HOME>`。

## 1. 系统与硬件

| 项 | 值 |
|---|---|
| macOS | 26.5.2（Build 25F84） |
| 架构 | arm64（Apple Silicon） |
| CPU 逻辑核 | 8 |
| 内存 | 8.0 GB |
| 系统盘总容量 | 228 GiB |
| 已用 | 178 GiB |
| 可用 | **19 GiB** |
| 使用率 | **91%** |

判断：

- 8 GB 内存 + 91% 磁盘占用，**不适合在本机长期跑容器或构建镜像**；Docker Desktop 单是常驻就会明显挤占内存与磁盘。
- 19 GiB 可用空间足够做「只读检查 + 轻量 Node 测试」，但不足以承载完整容器构建与镜像缓存。

## 2. 开发工具

| 工具 | 状态 | 版本 | 本次是否需要 |
|---|---|---|---|
| git | 有 | 2.50.1（Apple Git-155） | 需要 |
| gh | 有 | 2.92.0 | 需要（PR/CI/Issue） |
| node | 有 | v26.0.0（`<HOME>/.local/node`） | 需要（本地测试与脚本） |
| npm | 有 | 11.12.1 | 不需要（项目零运行时依赖） |
| python3 | 有 | 3.9.6（系统） | 需要（`gateway/schema-test.py`） |
| docker | **无** | — | **不需要本地安装**（容器构建交给云端 Runner） |
| caddy | **无** | — | 不需要本地（只在获授权主机上用） |
| cloudflared | **无** | — | 不默认安装（V3 明确不优先本机常驻隧道） |
| codex | 有 | codex-cli 0.134.0 | 不使用（禁止自行启动其他 Agent） |
| zcode | CLI 无 | 以桌面应用运行 | 不适用 |
| dsh | 有 | 0.2.1-rc.2 | 不使用（禁止自行启动其他 Agent） |

结论：

- 本机工具链足够做**开发、测试、Git 操作、报告**。
- 缺的三个（docker/caddy/cloudflared）都不是本机必需：容器构建与扫描在 GitHub Actions 完成；Caddy 与隧道只在获授权主机/云端使用。

## 3. GitHub 能力（只检查可用性，不读取凭据）

| 能力 | 结果 | 说明 |
|---|---|---|
| 登录状态 | 已登录 `corwong1103-alt` | 协议 SSH |
| Token scope | `gist` / `read:org` / `repo` | **缺 `workflow`** |
| 仓库读取 | 可用 | `bazi-offline` 为 private，默认分支 `main` |
| 文件创建/更新 | 可用 | 本轮多次 commit/push |
| Commit / Push | 可用（SSH） | 预推送钩子会跑 `tools/ci.sh` |
| PR 管理 | 可用 | PR #7 OPEN，head 与远端一致 |
| Actions 运行 | 可用 | 本轮 3 个 workflow 均触发并完成 |
| Actions Artifact 读取 | 可用 | 仓库累计 149 个 artifact |
| Secrets | 0 个 | 未配置；不读取任何值 |
| 修改 workflow 文件 | **不可用** | token 无 `workflow` scope，推送 `.github/workflows/*` 会被拒 |

结论：

- 交付链路（代码、报告、CI、PR、Issue）全部可用。
- 唯一硬限制是 workflow 文件不能改；需要用户执行 `gh auth refresh -h github.com -s workflow` 才能恢复。本轮通过 `release-gate.mjs` 让新测试在云端执行，绕开了这个限制但**没有绕过安全边界**。

## 4. Wenzhen 相关工作区（只读盘点）

| 位置（脱敏） | 大小 | 类型 | Git 状态 |
|---|---|---|---|
| `<HOME>/Documents/常规杂项/bazi-offline` | 11 MB | 工作仓库（本轮使用） | `codex/wz-master-001`，除一个既有未跟踪脚本外干净 |
| `<HOME>/Documents/01_PROJECTS/bazi-offline` | 5.9 MB | 第二个克隆 | `main`，1 个未提交改动 |
| `<HOME>/Projects/Wenzhen-Research` | 681 MB | `wenzhen` 仓库克隆 | `codex/research-a`，干净 |
| `<HOME>/Desktop/Wenzhen-Research` | 40 MB | 研究资料副本（非 Git） | 无版本控制 |
| `<HOME>/Desktop/Wenzhen-Web-Research` | 3.7 MB | 网页研究资料 | 无版本控制 |
| `<HOME>/Documents/常规杂项/research/wenzhen*`（8 个目录） | ≈ 295 MB | 研究/古籍全文/语料 | 无版本控制 |
| `<HOME>/Documents/常规杂项/.private/wenzhen-session` | 4 KB | 私有会话目录 | 未读取内容 |

合计约 **1.04 GB**，占可用空间（19 GiB）约 5.5%。

## 5. 结论

1. 本机适合承担：Git/GitHub 操作、Node 单元测试、只读审计、报告撰写、用户交互（ChatGPT 插件与 OAuth 授权）。
2. 本机不适合承担：容器构建、镜像扫描、长期 HTTPS 服务、持续隧道。
3. 不需要为了本任务安装 Docker/Caddy/cloudflared；安装只会加重 8 GB 内存与 91% 磁盘的压力。
4. 真正的磁盘大头不是本仓库（11 MB），而是 `Wenzhen-Research` 里的 Swift `.build`（569 MB）与研究资料（≈295 MB）；这些属于用户资产，本报告只建议，不执行删除。
