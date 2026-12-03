# Corplay 本地安装与 Agent 启动

WZ-MASTER-001 本地分支使用固定源码提交、Node 22.23.5 和独立新前缀。先使用 Git 核对所选提交，再运行：

```sh
node tools/install-local.mjs --prefix /absolute/new/corplay-prefix
node tools/doctor-local.mjs --prefix /absolute/new/corplay-prefix
bash tools/test-local.sh
```

用诊断输出的 Node 绝对路径和 stdio 入口注册 MCP，经用户控制的客户端重新加载后测试。Skill 在 `skill/corplay/SKILL.md`。四个基础工具为 paipan、analyze、evidence 和 report。CLI 和 MCP 按同一能力清单发现研究工具。

安装时附 `--ziwei` 可按锁文件预装可选依赖。已有 npm 缓存时使用 `--ziwei-offline`。也可在安装版本的 `systems/ziwei` 目录单独运行 `npm ci --ignore-scripts --no-audit --no-fund`；依赖版本匹配时自动发现紫微和双盘工具。问事默认可用，知识检索在 Node 提供内置 SQLite 时可用。工具结果保留各自的研究状态。首次下载依赖后计算可离线运行。诊断核验包记录的文件，额外依赖仍由锁文件管理。若已安装额外依赖，卸载时可先运行包内 `uninstall.mjs --prefix <绝对前缀> --dry-run --preserve-extras`。确认后去掉 `--dry-run`，只移除校验一致的安装文件，额外依赖或用户改动保留。

可选 Web 工作台使用已安装前缀内的 `bin/corplay.mjs serve`。使用固定版本 Node 执行该命令，打开标准输出的回环地址，按 Ctrl+C 停止。默认系统分配端口，可用 `--port` 指定。表单和结果留在当前页面内存，点击导出才会保存文件。

可选知识缓存使用 `corplay knowledge-index --out /绝对路径/index.sqlite` 在已有目录生成。把该绝对路径设为启动进程的 `CORPLAY_KNOWLEDGE_INDEX` 后，CLI、MCP 与 Web 共用只读索引。源版本变化时暂时移除变量，或在新路径重建再切换。索引可重建，默认使用内存，无需设置变量。

Codex 用 `codex mcp add <本次独立名称> -- <固定绝对 Node 路径> <新前缀>/corplay-3.0.0/gateway/mcp-stdio.mjs` 注册。回读 `codex mcp get <本次独立名称>` 后，在用户控制下重新载入 Codex 并验证自然语言调用。注册表可见只证明配置成功。用新前缀安装验证新版本。回滚时对先前版本运行同一诊断，将 Agent 启动参数切回已核验的入口。历史 2.0.0 和 V8 候选恢复使用 [回滚手册](docs/backup/ROLLBACK.md)。

本地证据包用 `corplay report --evidence-pack` 生成。导入复核用 `corplay verify-evidence`，输入 `{"request": 原请求, "pack": 证据包}`。严格和研究输出使用独立身份，证据包与本地版本或原输入不匹配时返回非零退出码。

## 历史 V8 安装与调用记录


这是有限证据范围的阅读版，不是完整专业命理验收。默认 analyze/report 改为 v2 摘要；四工具名、CLI及paipan事实合同保留。旧2.0.0和Wenzhen候选原样保留。

## 下载身份

从 GitHub 分支 codex/wz-master-001 的 docs/wz-master/CORPLAY-V8-CANDIDATE.json 读取 run_id、artifact_name、artifact_url、package_sha256、extractor_sha256、source_commit/source_tree。文件尚不存在时视为未冻结，禁止拿旧2.0.0元数据猜新包哈希。
artifact_name可能为完整三OS候选或仅Linux已验证候选；必须查看platform_validation，不把排队或NOT_RUN当作PASS。该元数据不放进包内以避免自引用哈希。包内 SOURCE.json 与其 source_commit/tree 必须一致。

已登录且有私有仓库权限的 gh：
```sh
gh api 'repos/corwong1103-alt/bazi-offline/contents/docs/wz-master/CORPLAY-V8-CANDIDATE.json?ref=codex/wz-master-001' --jq .content | base64 -d
gh run download <run_id> --repo corwong1103-alt/bazi-offline --name <artifact_name> --dir <用户批准的临时目录>
```
下载 corplay-3.0.0.tar.gz 与 extract-package.mjs；先分别核对元数据中的 SHA256（macOS shasum -a 256；Windows Get-FileHash -Algorithm SHA256）。不符立即停止，未校验前不运行包内代码。

```sh
node extract-package.mjs corplay-3.0.0.tar.gz --sha256 <package_sha256> --out <临时解压目录>
node <临时解压目录>/corplay-3.0.0/install.mjs --prefix <用户批准的新前缀> --package-sha256 <package_sha256>
```
为保护当前已用2.0.0，优先独立前缀，例如 ~/.local/share/corplay-v8；Windows %LOCALAPPDATA%/corplay-v8。安装目录为该前缀/corplay-3.0.0。不需要sudo、npm、服务器或收费API。拒绝覆盖外来启动器；不对未知前缀使用--force。当前Mac上的ZCode配置和2.0.0不得自动修改，本轮开发不会执行本机安装。

## 由用户控制的客户端连接

用户决定在哪个已启动客户端加载 V8。配置 command=node，args=[<绝对新前缀>/corplay-3.0.0/gateway/mcp-stdio.mjs]。每客户端独立进程；不得为了验证自行启动其他Agent。工具发现应恰为corplay_paipan/analyze/evidence/report。真实客户端复验尚需用户执行，SDK/CI为SIMULATED。
Skill：包内 SKILL.md、skill/corplay/SKILL.md、skills/corplay/SKILL.md；用户授权后复制到未占用的技能目录，不能覆盖现有同名技能。

## 调用

Node.js >=22，构建环境固定22.23.5；无需依赖安装。
输入与paipan v1一致，必须显式选择时间口径和性别。分析可加 analysis_mode=strict|research（默认strict），delivery.view=summary|sections|claims|timeline|audit|research|legacy。
默认报告只摘要，完整人话报告经分页重组，可用：
```sh
node <runtime>/bin/corplay.mjs report --in <用户批准的输入JSON> --full --markdown
```
该命令只输出stdout，不自动保存资料。--full不加--markdown输出完整章节JSON；普通report仍输出短摘要。真实命例仅本机运行，禁止上传GitHub或Actions。

MCP：同一输入附 delivery: {view:"sections",section:"career",page_size:2}。读取 structuredContent.items，按record_id和part重组data后JSON.parse；保持原请求和page_size，将next_cursor传回delivery.cursor，直至complete=true。省略section读全报告。claims查条件与来源；timeline查十二步运和逐年立春区间；audit看技术复核；research须analysis_mode:"research"，只可作未核候选研究。全链身份hash须一致。
仅支持text的客户端看不到完整structuredContent，应改用CLI；不能把短text提示当作完整章节。新业务游标不是tools/list游标。

## 边界与迁移

3.0.0是默认分析/报告结构的breaking升级，engine仍1.3.6；显式delivery.view=legacy及旧wenzhen_*别名维持旧合同。legacy不受小页保证，不在低预算客户端常规调用。
RULE_COVERAGE_PARTIAL意味着旺衰/格局/喜忌与人生主题证据未全核准；research_only不能当正式结论。起运秒独立oracle、真实新客户端完整页复验、第二真实客户端和专业人工复核均未以CI代替。
卸载先运行新runtime/uninstall.mjs --prefix <新前缀> --dry-run，检查后再去掉--dry-run；用户新增文件会阻止卸载。只清理本次明确创建的临时目录，不删除旧runtime或备份。

## 本地开发分支验证与研究判据

在已提交的源码检出中，将校验过的 Node 22.23.5 放入 PATH 后执行 `bash tools/test-local.sh`。该命令运行本地工程与验收脚本，保留原门禁中的失败与跳过状态。

分析和报告工具的 `analysis_mode: "research"` 可配合 `delivery.view: "knowledge"` 查询朱鹊桥研究判据。用 `delivery.section` 选择 `natal`、`dayun-1`（从 1 开始）或 `liunian-2026` 等范围，再沿 `next_cursor` 读取。结果保留匹配判据及适用原始行号，状态为 `research_only`。请求指定其他流派时此视图返回错误。研究结果可用于核对证据，正式解读仍以独立审核条件为准。

CLI 默认写入标准输出。本地 MCP 子进程处理工具参数，Agent 客户端会收到工具返回。使用联网模型时，出生参数、盘面和按需证据可能进入该模型的会话上下文，应按用户授权决定向客户端提供哪些资料。

从已核验的 Git 提交安装，无需 Actions Artifact 或依赖下载。传入父目录已经存在的独立新前缀。

```sh
node tools/install-local.mjs --prefix /absolute/path/corplay-candidate
node /absolute/path/corplay-candidate/corplay-3.0.0/bin/corplay.mjs --version
```

安装器检查可用空间，按当前提交生成包并核验归档和逐文件摘要，再安装和探测运行身份。更新时在新的前缀重复安装与测试，客户端确认后才切换入口。回滚时将客户端入口指向先前已验证的版本目录。
