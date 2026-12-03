# 剩余漏洞证据复核（容器镜像）

数据来源：`docs/wz-master/evidence/2026-11-12-code-1db53221/container-security-index.json`
扫描器：Grype 0.121.3，数据库构建时间 `2026-11-11T06:21:32Z`
镜像：`node:22.23.5-trixie-slim@sha256:68c76cfad89921b927eae28ba21407475e29d0ce450afcdbe70c1532db042b64`
运行时：`user=node(1000)`、`read_only=true`、`privileged=false`、`cap_drop=[ALL]`、`no-new-privileges`、`mem=256MiB`、`cpus=1`、`pids=64`

## 1. 总量

| 严重度 | 数量 |
|---|---|
| High | 58 |
| Medium | 58 |
| Low | 14 |
| Unknown | 10 |
| Negligible | 49 |
| 合计 | 189 |

## 2. High 的修复状态：全部是 `wont-fix`

58 条 High **没有一条存在可用修复版本**（`fixed_versions` 全空，`fix_state=wont-fix`）。这不是「忘了升级」，而是 Debian 对这批包明确表示不会回补。因此「换一个补丁版本」这条路不存在；只有三种处理：移除包、改变基础镜像、或记录为已评估的残余风险。

按包分布：

| 包 | High 条数 | 是否会被本服务执行 |
|---|---|---|
| util-linux 家族（`bsdutils`/`mount`/`login`/`libmount1`/`libblkid1`/`libuuid1`/`libsmartcols1`/`liblastlog2-2`） | 32 | 否：镜像 CMD 直接 `node gateway/server.mjs`，无 entrypoint 脚本，不调用 mount/login/su |
| `libc6` / `libc-bin` | 6 | 间接：Node 进程使用 glibc；不能笼统声称不受影响，见 §3 |
| `libsqlite3-0` | 3 | 否：代码不使用 `node:sqlite`，也无 SQLite 依赖 |
| `perl-base` | 2 | 否：镜像已删除 npm/yarn，运行期无 perl 调用 |
| `gcc-14-base` / `libgcc-s1` / `libstdc++6` | 6 | 否：Node 官方二进制的 C++ 运行时不走系统 `libstdc++` |
| `ncurses-base` / `ncurses-bin` / `libtinfo6` / `libacl1` | 5 | 否：无交互终端、无 TUI 依赖 |

## 3. 能证明什么、不能证明什么

**能证明的**

- 攻击面被运行时配置压到很小：非 root、根文件系统只读、全部 capability 丢弃、禁止提权、无 shell 入口、无包管理器、无出站请求（网关只做本地计算，不 fetch 外部 URL）。
- 请求侧有 16KiB 体积上限、5s 超时、4 worker 并发上限、worker 128MiB 堆上限、单令牌 60 次/分钟限流；错误不回显输入。
- 镜像内不含任何令牌、口令或私人命例；令牌经 secret 文件挂载。

**不能证明的**

- 不能证明 `libc6` 的每条 CVE 在本服务调用路径上不可达。glibc 是 Node 的运行基础，只能按 CVE 逐条分析，本轮没有做逐条 exploit-path 分析。
- 不能证明这些 `wont-fix` 条目永远无害；它们可能被后续上游变更重新分类。
- 因此**不宣称零漏洞、不宣称全部不可利用**。

## 4. 结论与后续条件

- High 58 全部为发行商 `wont-fix`，不存在「升级即消除」的动作；为本轮不更换基础镜像提供了依据（用户已明确反对为扫描零告警反复换镜像）。
- 若要把这批风险真正降下来，需要单独立项：逐 CVE 可达性分析，或改用不含 util-linux/perl 的最小镜像并重新做全量回归（会改变工具链，风险不低于现状）。
- 生产发布前仍需：密钥轮换演练、跨实例限流、云监控与灾备、镜像再扫描（数据库会变）。这些都在 `gateway/deployment/README.md` 的已知限制里，未完成。
