# 本机磁盘保护与清理审计

日期：2026-11-12（+08:00）｜执行者：ZCode｜范围：仅与 Wenzhen 有关的已知路径与本任务临时文件

> 路径中的用户名统一脱敏为 `<HOME>`；未读取任何密钥、浏览器资料、聊天记录或其他项目内容。

## 1. 检查范围

- 本任务使用的工作仓库：`<HOME>/Documents/常规杂项/bazi-offline`
- 已知的 Wenzhen 研究/克隆路径（见 `LOCAL-ENVIRONMENT-AUDIT.md` §4）
- 本任务在 `/tmp` 下创建的临时文件
- 未扫描：照片、邮件、聊天记录、浏览器资料、其他设计项目

## 2. 初始磁盘状态

| 项 | 值 |
|---|---|
| 卷 | `/System/Volumes/Data` |
| 总容量 | 228 GiB |
| 已用 | 178 GiB |
| 可用 | 19,944,048 KB ≈ **19.0 GiB** |
| 使用率 | 91% |

## 3. 发现的 Wenzhen 相关占用

| 项目 | 大小 | 是否 Git 跟踪 | 是否可确认来源 | 结论 |
|---|---|---|---|---|
| 工作仓库本身（含 `.git` 4.9 MB） | 11 MB | 是 | 是（本轮使用） | 保留 |
| `out/reading` + `out/briefs` 私人成品 | 计入上项 | 否（隐私规则） | 是（引擎生成） | **保留**，不入库 |
| 第二个 `bazi-offline` 克隆 | 5.9 MB | 是 | 是（远程同源） | 建议用户决定是否删除 |
| `Wenzhen-Research` 克隆 | 681 MB | 是/部分忽略 | 是（`wenzhen` 仓库） | 保留；见 §6 |
| 其中 Swift `.build` | **569 MB** | 否（被忽略） | 是（`swift build` 缓存） | **建议清理，需批准** |
| 其中页面截图 | 35 MB | 否（被 `.gitignore` 忽略） | 是（研究抓取） | 保留（无云端副本） |
| `Desktop/Wenzhen-Research` | 40 MB | 否 | 是（研究资料副本） | 建议用户决定 |
| `Desktop/Wenzhen-Web-Research` | 3.7 MB | 否 | 是（网页研究） | 保留 |
| `research/wenzhen*`（8 目录） | ≈295 MB | 否 | 是（研究/古籍） | **保留**（版权未评审，不上传） |
| `.private/wenzhen-session` | 4 KB | 否 | 未读取 | 保留 |

## 4. 已确认的重复内容

1. **截图重复**：`Desktop/Wenzhen-Research/08-页面截图档案` 与 `Projects/Wenzhen-Research/08-页面截图档案` 均为 152 个文件、35 MB，数量与大小一致。
2. **研究副本是克隆的子集**：Desktop 副本 226 个文件中，213 个在克隆里同名存在；**13 个是独有**（`00-研究总览.md` 到 `14-会员授权需求.md` 的编号摘要）。
   - 因为存在 13 个独有文件，**不认定为可安全整体删除**。

## 5. 本任务临时文件与实际清理

只删除了本任务自己创建、且可复现或已上传 GitHub 的内容：

| 类别 | 数量/大小 | 说明 |
|---|---|---|
| 测试生成的仓库根 JSON（`release-audit.json`、两个 parity JSON） | 28 KB | 等价证据已提交到 `docs/wz-master/evidence/2026-11-12-zcode/` |
| `/tmp` 临时脚本与日志（服务脚本、登录日志、分析中间文件、python 别名包装） | ≈3.1 MB | 本任务创建，无用户数据 |

测量：

- 清理前可用：19,944,048 KB
- 清理后可用：19,947,096 KB
- **实际释放：3,048 KB ≈ 3.0 MB**

说明：`/tmp` 的释放量大于文件表观大小，是因为包含目录项与临时分配；不夸大。

工作仓库清理后只余一个**既有未跟踪文件** `tools/export-mobile-pages.py`（不是本任务创建，未删除）。

## 6. 建议清理（需用户批准，本轮未执行）

| 项目 | 预计释放 | 风险 | 建议 |
|---|---|---|---|
| `Projects/Wenzhen-Research/tools/iphone-mirror-mcp/.build` | **569 MB** | 低：Swift 构建缓存，`swift build` 可重建；但属另一项目 | 若近期不再构建该工具，可删 |
| `Desktop/Wenzhen-Research` | 40 MB | 中：含 13 个独有 md；截图与克隆重复 | 先把 13 个 md 归档到某处，再删 |
| `Documents/01_PROJECTS/bazi-offline` | 5.9 MB | 中：1 个未提交改动 | 确认改动无用后再删 |
| GitHub Actions artifacts（云端，149 个） | 不占本机 | 低 | 可设保留期，非本机问题 |

本轮**没有**执行上述任何一项。

## 7. 保留文件与原因

- 工作仓库与 `out/` 私人成品：用户数据与工程事实，不可入库、不可删。
- `research/wenzhen*` 与古籍语料：可能含受限全文，未评审权利，**不上传、不删除**。
- 克隆中的截图：本地唯一副本，删了不可恢复。
- `.private/wenzhen-session`：未读取，保留。

## 8. 无法核实的残留

- 本任务未在其他目录创建文件；但无法证明整个磁盘没有历史残留（例如更早轮次或其他 Agent 创建的副本）。
- 因此本报告只声明：**本轮任务创建的文件已核验并清理**；不声明「整机零残留」。
- 结论标记：`LOCAL_CLEANUP_VERIFIED_FOR_THIS_TASK`（仅限本任务）；整机层面仍为 `LOCAL_CLEANUP_NOT_VERIFIED`。
