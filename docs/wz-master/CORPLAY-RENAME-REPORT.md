# corplay｜WZ-MASTER-001 完整更名、测试与安装包交付报告

2026-11-12（UTC+08），实际执行者Codex。**REVIEW_REQUIRED / INSTALLABLE_CANDIDATE_READY；最终完整验收BLOCKED**。唯一任务仍Issue #6、工程PR #7、协调PR #9；没有重新立项。本报告覆盖本轮全部修改、失败、修复、测试、交付及磁盘/额度审计，不是开发计划。

## 1. 接管、授权与版本

- 最新任务：[用户评论6821563920](https://github.com/corwong1103-alt/bazi-offline/issues/6#issuecomment-6821563920)、CORPLAY-RENAME-DECISION.md。实际接管回执[6821700460](https://github.com/corwong1103-alt/bazi-offline/issues/6#issuecomment-6821700460)。
- 开工远端工程HEAD **da686e92d5cc1d84f13ff2b376e29f580787f8aa**（仅更名决议），协调HEAD **e6b286e20fecb53b4a74e19625d2e65804183b1d**。重新读取Issue/PR/决议/AGENTS/SOP1.2/当前状态与交接，不把此前对话当作现状。
- 已读取用户Vault启动/隐私与项目边界；本轮开发成果只保存GitHub，不写Vault或本机工程文件。用户最新GitHub授权优先于其他项目的旧客户端/部署范围。
- 正式对外名称全小写 **corplay**。产品 **2.0.0**：MCP工具ID、CLI命令、安装/Skill路径构成breaking变更；MCP/CLI适配器均2.0.0。确定性八字引擎仍 **1.3.6**，不改算法/规则来配合名称。
- 未重命名GitHub仓库，未合并、转公开、发布正式Release/Tag、购买/绑定服务或改账户设置。全部Agent配置/启动/恢复/切换仅用户本人；未启动其他Agent或读取其凭据。

## 2. 实际交付物与独立回读

**[下载corplay 2.0.0私有Artifact](https://github.com/corwong1103-alt/bazi-offline/actions/runs/43206074458/artifacts/13936764037)**（需要私有仓库权限），[三OS成功构建run 43206074458](https://github.com/corwong1103-alt/bazi-offline/actions/runs/43206074458)。

| 字段 | 实测身份 |
|---|---|
| 归档 / 根目录 | corplay-2.0.0.tar.gz / corplay-2.0.0 |
| Source Commit | 59ca47d2761110a131fcd35c471a89171cd4367b |
| Source Tree | cd700d405752619f43d26b1f9877fb0e1c70d654 |
| tar.gz SHA256 | 9dbeac6aa3dd6e1febfaf17202ceaa9a1d9a7f89ae0fb75c04ed679c7efd6182 |
| 外层extract-package.mjs SHA256 | 8462f68c0dad65306882485fafe2440c1633f4c7b56554b54cb581fcaafafe0c |
| Artifact ZIP SHA256 | fb30dd3f0707cae653a1ba019197f465ced31e0426d2b5d08a328463bc120fda |
| Engine Fingerprint | 5d6398cac6a6b578bc7d4eec3159a1f6c7d553d430072048ad3b01fa3b5f6283 |
| Facts Digest | 39791d12d23c738ee95fb09242c17e15017061195e0a6ea4ba9b2d63f47a747c |
| 文件数 / 安装体积 | 90文件 / 2957471bytes，约2.82MiB，另有少量启动器与安装记录 |
| 包体积 | 745054bytes，约727.6KiB |
| 系统 / Node | Linux x64、macOS arm64、Windows x64实际通过；Node>=22 |
| 规定构建工具 | Nodev22.23.5、zlib1.3.1-e00f703 |
| 保留期限 | 90天，到2027-02-10T11:05:22Z；三副本7天，源码与下列JSON证据永久入库 |
| 冻结源码指针 | codex/corplay-candidate-2.0.0-59ca47d2 |

SOURCE.json明确区分product_name/product_version/engine_version、Source Commit/Tree。CI merge SHA=c256e2e95fff01857dbfb58594cba0315045ba8d仅表示PR上下文，不作为安装包源码。报告/回执提交的SHA也不是产品源码。

Codex已通过GitHub连接器**真正下载并只在内存中解析**Artifact ZIP/tar，独立验证：ZIP/tar/extractor SHA，全部90文件与内层SHA256SUMS、完整文件清单/大小，归档根名、包name/bin/version、SKILL name，规范mtime/uid/gid/权限、无symlink/hardlink。结果PASS。没有将包或解压目录写入Mac。完整逐文件数据在evidence/corplay-2.0.0/package-manifest.json，原始三平台结果在candidate-verification.json。

初次通过源码63f3b4d5…的中间corplay包为a4a979e0…；之后补齐构建器默认文件名，源码变为本次冻结59ca47d2…，归档SOURCE信息随之改变，最终包为9dbeac6a…。这是**不同源Commit的包**，不是同源不可复现，也不把中间包当最终版本；下载必须指定本报告run 43206074458。

## 3. 改名范围与前后行为

| 表面 / 文件 | 已完成行为 |
|---|---|
| 产品/README/docs/CHANGELOG | corplay2.0.0，单列engine1.3.6和breaking工具ID；历史原引擎/产品说明保留 |
| gateway/product.mjs（新增） | 公共适配层映射四个corplay_*到原service.callTool；显式legacy别名继续接受，不复制任何算法 |
| MCP gateway/mcp-stdio.mjs | serverInfo.name=corplay；adapter2.0.0；工具发现只列corplay_paipan/analyze/evidence/report四个 |
| bin/corplay.mjs（新增） | corplay CLI四命令，--version输出name=corplay/product2.0.0/engine1.3.6；旧bin/wenzhen.mjs未修改 |
| skill/corplay/SKILL.md（新增） | name: corplay；说明schema兼容/边界/隐私；旧skill/wenzhen原样保留 |
| tools/build-package.mjs | 产品版本独立于引擎，归档/根目录/元数据/bin/SOURCE/Skill均corplay；不带旧CLI/Skill；默认文件名也按产品版本 |
| canonical-archive.mjs | writer本来接受通用root，无须改归档算法；新root由builder传入，实际PAX/规范头/三OS同SHA证明兼容 |
| tools/extract-package.mjs | 安全根目录明确接受corplay或legacy wenzhen，供共存验证；安全路径/覆盖/链接/截断拒绝仍在 |
| install/uninstall | 默认~/.local/share/corplay、Windows %LOCALAPPDATA%/corplay；版本根corplay-*、启动器corplay/.cmd、归属name/marker均corplay；旧Wenzhen记录即使--force也拒绝覆盖 |
| 配置 / Skill自动发现 | 新MCP注册名corplay；Codex ~/.agents/skills/corplay、Claude ~/.claude/skills/corplay；只提供用户命令，不自动改全局配置/旧条目 |
| gateway/client-verifier | 发现必须四个corplay_*；共享Runtime/独立Agent会话/哈希/用户证据条件不降级 |
| corplay-client-attestations.json（新增） | 新产品回执默认NOT_RUN；旧client-attestations.json不改名迁入或伪造ACTUAL_PASS |
| candidate-identity / release-gate | 当前产品版本2.0.0，单独CORPLAY-CANDIDATE.json；保护新bin/product/Skill打包输入；仍对冻结源实际复建 |
| workflow ci/master/candidate | 新Artifact corplay-2.0.0-installable-candidate，三OS全套新入口/共存/安全；固定Node22.23.5与取完整Git历史以重建旧源 |
| 测试 | 保留原计算/规则/契约门禁；适配层/安装测试更新新名字与版本，新增corplay-rename、corplay-coexist，全部原负例继续执行 |

**零计算核心变更**：GitHub compare已确认src/、data/、contracts/、vendor/和批准知识锁无更改；gateway/service、paipan、complete、rule-evaluator、runtime-inputs/version、原adapters也未改。旧bin、Skill、CANDIDATE.json、evidence/v6与旧报告文件未作为代码更名对象覆盖。Fingerprint和公开例Facts Digest保持完全相同，说明计算输入没有因为品牌变化被重标或污染。产品包SHA不同，保护新增适配器和安装入口。

新corplay_report只将产品标题改为corplay，chart/facts/来源不改。wenzhen.paipan.v1等api_version、engine.name=bazi-offline、WZ数据ID、data/wenzhen、部分WZH构建环境键属于内部兼容/追溯标识，不是对外产品名，禁止无差别替换。服务基础legacy代码保留，当前stdio只从新适配层发现四个工具，不默认出现八工具。

完整27个变更文件、add/delete与四个代码提交永久记录evidence/corplay-2.0.0/code-changes.json：
- c64b98e74742674403ce8da61c051101a49b26c6 — test(corplay): freeze renamed public tools and unchanged legacy computation identity
- 3422bc6955bc0deb44eb98ea637818af4e629ea3 — feat(corplay)!: rename public product to 2.0.0 with frozen engine and isolated legacy coexistence
- 63f3b4d5b13f81c94b215573d371f6103de68e1f — ci(corplay): pin Node build environment and fetch frozen legacy source for coexistence
- 59ca47d2761110a131fcd35c471a89171cd4367b — fix(corplay): default archive filename follows product version, not generic candidate label

## 4. 问题、实际失败、根因与处理

1. **更名未实现的RED回归**：先提交corplay-rename.test，CI43204861876实际失败ERR_MODULE_NOT_FOUND gateway/product.mjs，证明旧产品不满足新接口。随后新增适配器、四工具映射、版本和事实冻结断言；最终PASS。
2. **产品版本原与ENGINE.version绑定**：若直接把引擎改成2.0.0会污染核心身份。改由独立product模块声明2.0.0，builder与gate读取产品版本；ENGINE1.3.6及指纹/事实保留。没有全局替换schema/历史数据。
3. **旧source pin会误用于新产品**：原CANDIDATE.json必须保留旧Wenzhen；新严格门禁只选择CORPLAY-CANDIDATE.json，新旧源/包SHA独立，报告提交后重建新冻结候选。
4. **共存与卸载归属**：若只换标题，旧路径、launcher、record或Skill可能被新安装覆盖。改新namespace和归属marker，完整运行旧包与新包安装/卸载，并对旧Runtime/launcher/Skill/模拟配置逐文件hash快照；旧前缀--force负例拒绝，旧CLI卸载新产品后仍能运行。
5. **初次CI环境未对齐**：43205303254的corplay-coexist失败，日志尾部显示Node20.20.2；审计发现CI工作流仍Node20/浅checkout，与冻结包Node22.23.5及旧源重建要求不符。统一Node22.23.5、固定Action SHA、fetch-depth=0；最终43206074483 PASS。初次日志已被原门禁截尾，不编造没有保留的完整stderr。Master/release/candidate也确保旧275efcd7源可访问。
6. **默认归档仍generic候选名**：实际artifact已corplay-2.0.0，但builder默认名corplay-candidate不满足统一命名；补为由PRODUCT_VERSION生成corplay-2.0.0.tar.gz，再对新的源完整重跑三平台/CI。最终选59ca47d2包，不混用前次SHA。
7. **文件布局核对**：CHANGELOG实际在docs/CHANGELOG.md，初次根路径读取不存在，已读取并更新正确文件；不是缺少历史变更记录。
8. **公开新工具与legacy不能混淆**：测试明确发现仅4个新ID、拒绝未知ID/非法输入；原4个旧ID只显式兼容，legacy schema仍用于所有实际新入口调用。真实用户记录没有自动迁移或由CI冒充。

没有因失败降低阈值、删除原门禁、改冻结样本或改算法。没有技术/授权阻塞导致新包只停在计划。

## 5. 实际测试与证据

| 验证 | 本轮实际结果 |
|---|---|
| corplay三OS独立干净构建 | **PASS** [43206074458](https://github.com/corwong1103-alt/bazi-offline/actions/runs/43206074458)，Linux x64/macOS arm64/Windows x64实际tar.gz哈希完全相同；规范header、重复构建、错源/未跟踪输入负例继续PASS |
| MCP/CLI四工具 | **PASS** 安装后真实stdio子进程initialize/list/call，四新工具与CLI逐字段相同，未知工具/非法规则拒绝、stdout只有协议JSON；serverInfo.name/adapter版本已核对 |
| legacy语义/算法 | **PASS** 四新工具与旧service结果深等（report只有产品标题差），四个显式旧ID兼容；保留旧api_version；固定指纹与facts digest实测完全一致 |
| 旧新共存 | **PASS 三OS** 实际从275efcd7重建旧包SHA仍26b7ff71…，安装旧Wenzhen再安装/卸载corplay；旧Runtime/launcher/Skill/模拟配置hash不变；旧前缀force被拒绝；旧CLI继续运行 |
| 安装安全/回滚/卸载 | **PASS 三OS** 空格路径、force备份、外来launcher、checksum失败、用户新增文件拒删、无残留、模拟corplay2.0.1升级共存、元数据I/O故障注入恢复、显式回滚、Windows目标cwd卸载 |
| Skill与包入口 | **PASS** 包内name=corplay，只有新bin/Skill入口；用户自动发现位置正确说明。真实用户客户端是否发现Skill **NOT_RUN**，不以包内文件存在冒充 |
| 原开发门禁 | **PASS 7/7** [CI43206074483](https://github.com/corwong1103-alt/bazi-offline/actions/runs/43206074483)，包含新增测试与原公开成品七项，不靠私有资料或跳过 |
| WZ Master | **PASS 7 jobs** [43206074434](https://github.com/corwong1103-alt/bazi-offline/actions/runs/43206074434)，原contract/unknown/sdk/tls/container/public_reference等保留 |
| 旧CLI / 参考 | **12/12 PASS**；严格无跳过7/7；52/52独立公开参考与144/144冻结交运继续执行；计算核心与样本没有变更 |
| 完整严格发布 | **FAIL，仅外部门禁** [43206074435](https://github.com/corwong1103-alt/bazi-offline/actions/runs/43206074435)：44项=41PASS+1N/A+2BLOCKED，0意外FAIL；不是完整产品已发布 |
| 真实Agent | **NOT_RUN/BLOCKED**；两个协议进程、SDK、模拟配置只是SIMULATED兼容证据，实际客户端数0 |
| 实物二次回读 | **PASS** 实际下载ZIP/tar、90个文件/清单/SOURCE/包/Skill/所有hash，内存检查无本机解压持久文件 |

永久机器证据：package-manifest.json、candidate-verification.json、coexistence.json、release-audit-code.json、code-changes.json、artifact-readback.json，位于evidence/corplay-2.0.0/。三OS共存证明包含各job ID和旧/新实物SHA，不只口头声称。

复现命令（仅云端或用户明确允许环境）：
```sh
node tools/corplay-rename.test.mjs
node tools/corplay-coexist.test.mjs
node tools/extract-package.test.mjs
node tools/package-portable.test.mjs
node tools/package.test.mjs
node tools/package-safety.test.mjs
node tools/package-reproducibility.test.mjs
node gateway/mcp-stdio.test.mjs
node gateway/client-verifier.test.mjs
node gateway/candidate-identity.test.mjs
node tools/accept.js
bash tools/ci.sh --release
node gateway/release-gate.mjs
```
最后一条在两外部门禁未解除前应退出非零；其失败不妨碍已实测可安装候选交付。冻结源重建通过原wz-candidate.yml，由用户选择冻结分支触发；不启动任何Agent、不购买资源。

## 6. 当前A–H与未完成事项

- A契约、B已实施引擎/严格门禁、C统一核心、D白名单Actions、F批准规则/文献/文化报告全部沿用并验证，没有为改名重复开发或弱化标准。
- E当前本地MCP stdio/CLI已统一corplay；旧公网/域名/OAuth/常驻Docker仅历史，当前要求N/A。
- G协议/恶意输入/安装安全/版本回滚PASS；真实两种Agent仍BLOCKED，只能用户本人注册corplay并启动独立stdio进程，各自发现4工具/真实调用。不能把旧Wenzhen或模拟记录改名算通过。
- B归一化起运完整秒独立oracle仍BLOCKED。52例既有年龄年/月/日及显示交运范围和六分量诊断不是完整秒真值，本轮不重新抓取或伪造证据。
- H真实corplay候选、可复制两客户端/Skill/升级卸载指南、完整源码/证据/报告已交付，**REVIEW_REQUIRED**交用户/ChatGPT一次总审查，不是FINAL_ACCEPTED。
- 正式Release/Tag、合并/转公开仍未授权且未执行；不因改名新增费用或云计划。用户不需要再派下一张阶段开发任务。

## 7. 用户操作与配置边界

[CORPLAY-INSTALL.md](CORPLAY-INSTALL.md)提供实际run/Artifact/SHA、macOS/Linux/Windows命令、Codex CLI/Claude Code注册corplay、/mcp发现4工具、公开输入/预期四柱/指纹/digest、Skill两种自动发现目录、升级/回滚/关闭/卸载和新回执字段。没有假URL或用旧Wenzhen包冒充新包。

默认前缀/Skill/注册条目分别corplay，旧wenzhen全部保留；不自动迁移、不覆盖用户同名Skill、不写~/.zshrc或全局Agent配置。用户可单独保留/停用旧服务；新服务自身仍只发现4工具。两Agent共享Runtime但各自独立stdio；需用户实际版本/会话/原始结果与GitHub证据/用户确认，真实身份仍须人工审查。

## 8. 风险、隐私与历史保护

- EngineFingerprint是计算输入身份，不覆盖产品适配层/品牌；新包SHA保护全部新文件。两种身份不能混用。输出仍使用legacy schema，已明示而非假称新版schema。
- 工具不联网/不开端口/不写命例日志，stderr只记录无出生资料的启动诊断；真实Agent自身数据政策仍由用户控制，不能宣称Agent不外传任何资料。
- 只用公开合成出生例和隔离runner模拟配置；未读取/上传用户真实生辰、完整配置、令牌、Cookie或其他Agent凭据。批准规则/版权边界不变，不再分发现代全文。
- Windows原生tar中文路径问题不作为已修复平台能力；使用实际通过的Node解压器。未在本轮实测的其他CPU/OS版本不外推。
- 旧CANDIDATE.json、evidence/v6、V6报告和旧冻结分支/Artifact原样保留；本轮API再次确认旧Artifact13929379439未过期、ZIP digest仍614df3cb…，并在三OS重建旧tar仍26b7ff71…。当前新身份存CORPLAY-CANDIDATE.json，不能覆盖旧文件。
- 90天Artifact会到期；源与固定Node/zlib、清单、SHA已永久GitHub冻结。将来镜像/工具不可用应明确重建失败，不能悄换环境声称同一包。仅限现有Actions额度，未开新付费计划/改计费设置，不伪造账户免费分钟余额。
- SHA256提供完整性，不冒充独立公钥签名。正式公开发布仍需用户和整体审查批准。旧远程容器风险保留历史，不借本地更名宣称修复所有旧漏洞。

## 9. 本机磁盘、额度、收尾核验

开发/文档修改直接GitHub API；构建/测试/旧Git worktree/临时安装与卸载在GitHub隔离runner。Mac只读用户规则、Skill、路径及df；下载验证在Python内存。**本轮有意创建的本机持久工程文件0，需清理自建工程文件0**；没有clone、node_modules、持久包/解压/报告副本或Runtime，没有删用户文件/缓存、改Agent配置或启动其他Agent。

只读df记录：开工可用18,728,204KiB；报告前18,718,008KiB，容量91%。这是整机快照，其他程序会改变数值，不将空间变化归因任务或声称清理成功。真正安装后Runtime为2957471bytes，仅由用户明确选择后落到指定前缀。

官方get_usage_limits：接管5h剩51%、周剩63%；本报告前5h剩37%、周剩60%。没有触20%/15%停工线，没有消费重置券或自行切换Agent。末次回执会再次读取，若触线只保全GitHub并停止。

上传后必须继续完成：回读报告/指南/新旧pin及两仓HANDOFF；核验新CORPLAY pin在报告提交后实际重建的SHA仍一致；更新Issue/PR/共享状态，回读两个refs完整SHA与实际Artifact；最终工作回执附全部链接/测试head/元数据head区别/剩余阻塞。报告不能自包含其自身Commit SHA，最终远端SHA以Issue #6末条corplay回执为准。没有把纯文档提交说成新代码重新测试。


## 10. 最终核验已完成（2026-11-12 19:16 +08）

报告HEAD `64b45e7005ed5fa4b1c043fe796ce51978656435` 上[CI43207300365](https://github.com/corwong1103-alt/bazi-offline/actions/runs/43207300365)、[Master43207300309](https://github.com/corwong1103-alt/bazi-offline/actions/runs/43207300309)、[三OS构建43207300245](https://github.com/corwong1103-alt/bazi-offline/actions/runs/43207300245)全部PASS。报告HEAD自己的新Artifact是审计版本构建，不替代本次选定源59ca47d2的包，下载仍指定43206074458。

[严格43207300409](https://github.com/corwong1103-alt/bazi-offline/actions/runs/43207300409)已经实际使用新CORPLAY-CANDIDATE.json，在临时worktree重建冻结源59ca47d2761110a131fcd35c471a89171cd4367b，得到同一包SHA 9dbeac6aa3dd6e1febfaf17202ceaa9a1d9a7f89ae0fb75c04ed679c7efd6182；正确区分audit=64b45e7005ed5fa4b1c043fe796ce51978656435、CI merge=5ccc4362910618d47b249c71025b10cf8584217e与源码。结果41PASS、1N/A、2BLOCKED，0意外FAIL；旧CLI12/12、严格7/7保持。

完整原始结果见[release-audit-final.json](evidence/corplay-2.0.0/release-audit-final.json)，全部回读/refs/配额/磁盘记录见[final-verification.json](evidence/corplay-2.0.0/final-verification.json)。工程/协调报告、指南、新pin、AGENTS、共享HANDOFF逐字回读PASS，核心src/data/contracts/vendor变更0，旧CANDIDATE.json/V6证据变更0，旧冻结分支与旧Artifact仍存在且digest不变。

官方结束前实测5h剩31%、周剩59%；最后df可用18,737,788KiB（容量91%），不把整机变化归因本任务。本机有意持久工程文件0、待清理自建文件0，无Runtime/全局配置/其他Agent操作。没有触停工线。

末次仅追加本报告及核验JSON，使用[skip ci]避免重复未变代码测试；不冒充新元数据HEAD重跑CI。提交后再次回读最终两仓完整HEAD、实际Artifact、Issue及PR，并以Issue #6末条corplay工作回执记录最终SHA。任务REVIEW_REQUIRED，下一所有者用户本人/ChatGPT；真实双Agent与完整秒级oracle保持BLOCKED。
