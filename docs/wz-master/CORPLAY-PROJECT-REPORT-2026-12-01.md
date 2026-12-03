# CORPLAY 项目完整档案与进展报告

**记录日期：2026-12-01（UTC+08）｜任务：WZ-MASTER-001｜档案性质：事实记录，不是验收报告或新开发指令**

- 工程仓库：`corwong1103-alt/bazi-offline`；协调仓库：`corwong1103-alt/wenzhen`。
- 工作分支：`feat/corplay-local-multisystem`；[主任务 Issue #6](https://github.com/corwong1103-alt/bazi-offline/issues/6)。
- 本档案固定观察点：工程提交 `0bfff39fbe6793cc03a9245a90b0a87f39575cca`（2026-12-01 14:24:04 +08，任务文档更新）；最近开发检查点 `0ae044aa5b3905713f8bcf410bd4acf976353953`（14:04:27 +08）；最新已记录产品代码 `aae67c0f599420f6ebebac1943e72bfca8bea1bd`。
- 执行记录：IN_PROGRESS；交付记录：PARTIAL；release_candidate=null。最后已注册实测安装候选为 `a006a46455eee01016ef82c0b8a06617ed66a844`，不是最新产品源码。
- 用户已明确要求本记录者只负责汇总、归档，不再进行审查、决策或安排开发。本报告不更改任务、运行代码、验收阈值、执行者、配置或发布状态。不代表实际执行者已经停工。原开发及验收约束仅作为历史和当前已登记要求记录。
- 本档案依据固定 GitHub 树、工程报告、清单、实际回执及历史任务资料汇总；本次没有独立重跑本机测试、重新校勘扫描或重新读取实时额度。未归档到远端的本机文件、私人资料及后续提交不在本快照内。

## 1. 项目定位与需求沿革

CORPLAY 原称 Wenzhen，从离线八字排盘引擎扩展为本地优先、可被不同 Agent 使用的传统命理研究工具。主要用户为项目所有者本人。产品目标是让普通中文提问经 Agent 自动选择工具、获得准确的命盘/卦课、按实际问题与盘面检索相关典籍、消费适用条件和反证，并生成可追溯的综合解释。

核心职责：
- 计算工具负责确定性的历法、排盘、起卦和结构事实。
- 知识库保存来源、版本、原文或获准的释义、条件、例外、引用及证据等级。
- 现有规则引擎检查可明确核对的条件；Agent 在证据范围内综合解释。
- 证据及验证机制用于追查事实、引用、适用性、输出质量和版本身份。

交付形态为本机 MCP stdio、兼容 CLI、Skill 使用说明、可选本地 Web 工作台，四者共享计算/知识能力。不是独立云端 SaaS，也不是要求将全部传统推理写成独立程序。当前只要求用户现有 Mac 实际安装使用；Windows/Linux 本轮 N/A。传统命理解释不等于科学有效的预测，不保证现实事件发生。

演变：
1. 早期 bazi-offline / Wenzhen：八字核心与明确口径、事实来源、离线测试、知识卡。
2. 2026-11-12～13：CORPLAY 更名，2.0.0 实际 ZCode 本地安装，随后 V8/3.0.0 改用有界摘要、分页、知识证据及旧合同兼容。
3. 11-13：历史工作流专项记录确认排盘后知识正文与 Agent 综合消费存在断层。
4. 11-29～30：多术数本地分支建立，保留八字核心，接入紫微、合参和现有问事，关闭五仓 Actions，增加本地安装、Web、知识索引、证据包及条件链。
5. 12-01：转入真实业务基准、古籍校读、独立历法对照、多客户端及同候选业务验收；多轮 Codex/ZCode 接力保存实际成果。
6. 12-01 14:24：原任务最新优先级记录要求先完成所有现有术数的古籍知识实际接入和 AI 综合分析，再做整包验收。此为已经存在的用户指令，本档案不再次派单或改变其内容。

历史资料：[旧 V8 总报告](CORPLAY-V8-FINAL-REPORT.md) · [11-13 工作流记录](CORPLAY-WORKFLOW-GAP-AUDIT-2026-11-13.md) · [更名记录](CORPLAY-RENAME-REPORT.md) · [完整原任务](CORPLAY-LOCAL-MULTISYSTEM-TASK.md)。

## 2. 仓库与版本

| 资产 | 身份及职责 |
|---|---|
| bazi-offline | 现用工程仓，工作分支 `feat/corplay-local-multisystem` |
| wenzhen | 协调、任务、历史、参考资料；本报告观察前其分支头 `e442c4da2349cb58fb3f512d1d0a4416a50537a6` |
| bazi-knowledge-base | 独立知识库；运行时锁定 `7f380123ae9ab92e002347bfdaca406c07c9d0b9` |
| wenzhen-classics-corpus | 独立古籍语料；锁定 `8aa712eefee69d635533bde233618cb8a938cad6` |
| 上游参考档案 | 参考锁定 `dbc7118e45dac3077c44be655cd250b99d4e8bbc`；历史参考分支 research/upstream-references |
| 工程基线 | `5717afa29ed13eb000615454ae5492231b8789f2` |
| 八字核心 | engine 1.3.6；保留旧计算合同 |
| 产品与 CLI | 3.0.0（继承），没有新增正式发布版本 |
| 紫微 | iztro 2.6.5；可选锁定依赖；RESEARCH_ONLY |
| MCP 合同 | 2025-06-18（清单记录） |
| 实测环境 | macOS 26.5.2（25F84）arm64，Node 22.23.5 |
| 历史 2.0.0 | `218996158ecd137409c9b01539b41ae14c7c9950`；保留旧安装 |
| 已注册安装 | `a006a46455eee01016ef82c0b8a06617ed66a844` |
| 新知识条件代码 | `aae67c0f599420f6ebebac1943e72bfca8bea1bd`；尚未记录最终全包安装 |

[产品清单](../../CORPLAY-MANIFEST.json) · [项目历史状态](../../PROJECT_STATUS.md) · [版本恢复](../backup/ROLLBACK.md)。

## 3. 技术架构与目录导航

```text
用户中文问题 / 出生与起卦输入
        ↓ Agent 识别问题、检查缺参、发现本地工具
MCP stdio / CLI / 本地 Web（共用产品入口） + Skill 说明
        ↓
gateway/product.mjs + capabilities.mjs
        ├── 八字计算 src/ + gateway/paipan.mjs
        ├── 紫微 systems/ziwei + ziwei-research.mjs
        ├── 问事 systems/yijing, qimen, liuren + divination-research.mjs
        └── 双盘 compare-domains.mjs
        ↓ 盘面事实、版本身份、问题、流派
reading-retrieval / reading-knowledge / knowledge-research / classical-links
        ↓ SQLite FTS5、知识锁、典籍锚点、原文层、候选条件与排除条件
reading-conditions / rule-evaluator / reading-reasoning / timeline
        ↓ 分页结构数据、事实/分析摘要、Evidence Pack
Agent 综合解释 / report / Web 浏览与导出
        ↓
verify-evidence、独立金标、真实客户端及人工审核
```

上述为既有目标结构与已存在模块的关系，不代表每一条箭头均完成全域验证。

| 路径 | 内容 |
|---|---|
| `src/`、`bin/bazi.js` | 继承八字核心及历史 CLI |
| `bin/corplay.mjs`、`gateway/product.mjs` | 当前产品入口、共享工具合同 |
| `gateway/mcp-stdio.mjs` | 本地 MCP 进程 |
| `gateway/capabilities.mjs` | 能力登记与问题路由 |
| `gateway/reading*.mjs` | 读取、检索、知识、条件、时间线、分页、报告与证据导出 |
| `gateway/classical-links.mjs` | 古籍引文及主题关联 |
| `gateway/knowledge-research.mjs` | 本地知识检索 |
| `gateway/compare-domains.mjs` | 八字与紫微分域对照 |
| `gateway/divination-research.mjs` | 现有问事共享入口 |
| `systems/ziwei/` | 紫微计算、锁定依赖及对照 |
| `systems/yijing/`、`systems/qimen/`、`systems/liuren/` | 易经、六爻、梅花、奇门、大小六壬 |
| `data/rules/`、`data/quotes/` | 传统候选、条件与可引用引文层 |
| `skill/corplay/SKILL.md` | Agent 使用说明；不代替计算程序 |
| `tools/install-local.mjs`、`tools/doctor-local.mjs`、`tools/test-local.sh` | 安装、诊断、本地回归 |
| `docs/knowledge/`、`docs/wz-master/evidence/` | 知识审核台账、历法及业务回执 |
| `.handoff/LATEST.md` | 执行者最新实证和历史交接 |

基础 MCP：`corplay_paipan`、`corplay_analyze`、`corplay_evidence`、`corplay_report`。可选研究能力包括紫微、合参、问事、知识检索，锁定紫微依赖与 Node SQLite 可用时记录八工具可见。研究模式与正式结论分离。默认摘要有界，按 sections、claims、timeline、audit、reasoning、research、knowledge、evidence_pack 续读；legacy 保留旧合同。分页须保持同一盘、请求、版本、游标并重组片段，不能把摘要当全文。

[API](API.md) · [MCP](MCP-PROTOCOL.md) · [安装](../../INSTALL_FOR_AGENT.md) · [Skill](../../skill/corplay/SKILL.md) · [各系统说明](../../systems/)。

## 4. 知识资产及实际进展

| 资产 | 已登记成果 | 证据边界 |
|---|---|---|
| 古籍语料 | 154项清洗书目、3589章路径、书级哈希对账 | 机器核验不是逐页底本、授权或专业审核 |
| 知识卡 | 977卡与969旧判据，共1946条记录曾读取实存正文/来源锚 | 不是1946条已审核可执行规则 |
| 朱鹊桥 | 969旧判据及本命/大运/流年分页研究 | research_only，不自动升级结论 |
| SQLite FTS5 | 默认内存、可选只读缓存；历史重建2003行，授权片段摄取有合成测试 | 行数不代表正文覆盖率，独立召回未测 |
| 调候查表 | 十干×十二月令120候选 | lookup_only，不代表实际取用 |
| 典籍引文 | 周易、渊海、梅花卷一卷二、增删卜易、紫微、烟波钓叟歌、大六壬指南、玉匣记等运行时引文 | 不等于整本内容全部入库 |
| 版本身份 | source_id、页码/行锚、哈希、知识锁、条件及事实路径、证据包 | 12条锁一致只是有限引用与锁对账 |
| 专业审核 | 部分机器筛查、扫描页目验及原文定位 | 专业人审 NOT_RUN；两组同源疑似正本人工裁决待定 |

知识等级（原任务）：L0 目录、L1 研究转录、L2 已核正文、L3 经专业审核的可执行规则。不同流派的断法及版本差异保留，不以候选命中替代适用性或确定性判断。

### 4.1 《穷通宝鉴》专项

本机已取得1937年乾乾书社《窮通寶鑑評註》，余春台编辑、东海乐吾评注，馆藏号 MG/B992.3/14，NLC416-12jh004238-48608，277页、7,487,682 bytes；SHA-256 `b7f17fc7fcb7d8faa991efa74d0db391c5066a3793b3fc6787d2612bc6b350a8`。[馆藏条目](https://commons.wikimedia.org/wiki/File:NLC416-12jh004238-48608_窮通寶鑑評註.pdf)。扫描留本机；授权边界及完整校勘未完成，未把受限扫描、转录整体提交 GitHub。Z-Library 现代版仅书目线索；旧114篇和120切片为定位资源，未无权批量复制。

| 日主 | 已部分接入1937原典条件 | 尚未接入该新版 | 全段决策已验收 |
|---|---:|---:|---:|
| 甲 | 5 | 7 | 0 |
| 乙 | 0 | 12 | 0 |
| 丙 | 0 | 12 | 0 |
| 丁 | 0 | 12 | 0 |
| 戊 | 0 | 12 | 0 |
| 己 | 0 | 12 | 0 |
| 庚 | 0 | 12 | 0 |
| 辛 | 0 | 12 | 0 |
| 壬 | 0 | 12 | 0 |
| 癸 | 0 | 12 | 0 |
| 合计 | 5 | 115 | 0 |

统计的是新版 `QIONGTONG_EDITION_CHECKS` 的部分接入，不是整个知识库的完成百分比。历史120候选仍存在，丙子等可有早期引文种子。源码中 application 仍为 unknown。

| 已接入组合 | PDF页 | 当前实际内容 | 未完成 |
|---|---|---|---|
| 甲酉 | 33–35 | 丁、丙、庚原典顺序；癸制丁；丙无癸；木局/金局的三合支及透干筛查 | 成局、制化、全盘取用；与旧庚丁丙候选次序区分 |
| 甲戌 | 35–39 | 丁与壬癸、戊己、庚、火局筛查 | 成局、例造、制化、优先取舍 |
| 甲亥 | 40–41 | 庚丙、庚丁、壬戊透干 | 水过盛与戊土制水等成立条件 |
| 甲子 | 41–43 | 丁庚、丙佐、癸及戊己、水局筛查 | 成局、救应、制化 |
| 甲丑 | 43–45 | 庚丁癸透干；癸伤丁例造页锚 | 透藏配合、伤丁及全局取用 |

已登记原典页锚及释义未等于专业校勘。原任务要求所有120组合映射原典知识、条件、例外和反证，允许共用段落/条件及 Agent 证据驱动解释，不要求120套独立函数。

[详细校读](evidence/local-multisystem/codex-20261201/SOURCE-QIONGTONG.md) · [调候候选表](../../data/rules/01-调候用神-穷通宝鉴-120.json) · [当前知识条件](../../gateway/reading-conditions.mjs) · [五行大义记录](evidence/local-multisystem/codex-20261201/SOURCE-WUXING.md) · [知识台账](../knowledge/)。

## 5. 八字、紫微、合参与问事各模块进展

| 模块 | 已具备和实测范围 | 未完成 / 限制 |
|---|---|---|
| 八字 | 排盘、四柱、十神、藏干、根、比印、岁运；休王/长生标签；正官/七杀/财食等条件链、调候查表、条件式喜忌；源/盘面路径 | 旺衰综合裁决、格局成破救应、印格及其余细则、调候扶抑通关与制化、取用及岁运领域完整分析；源级专业复核 |
| 紫微 | iztro；命身宫、五行局、十四主星独立安星公式对照；卷一49目录/11运行候选；4个既有格例；六域宫位文本140条（历史报告）；三条限运口诀；宫名错索引修复 | 宫位其他适用/排除条件、庙陷加会煞忌、专业校勘、真实完整领域解释 |
| 八字紫微合参 | 同输入双盘、六域分开取证；结构条件及原文来源；8ba8ace 将前提状态与传统观点分离 | 六域共同可比命题及各自证据尚未补齐；agreement 保留 null、shared_conclusion 仍不足；最新修复未进入实际注册包 |
| 易经 | 周易64卦引文层、乾九二修复、卦爻定位 | 同一最终候选完整真实问句与引用适用性 |
| 六爻 | 纳甲、六亲、世应、动变；日干缺失时部分排盘与追问；六类用神主题 | 完整用神选择、旺衰取舍、反证及综合问事 |
| 梅花易数 | 物数/时间等限定起卦，体用、本变、合作/出行按题取文；同卦换题差分与缺参拒绝 | 完整最终业务、各实际主题的适用/反证及解释 |
| 奇门 | 限定时家排局、节气、阴阳遁、值符值使及出行原文 | 问事方向与条件、完整业务及独立验证 |
| 大六壬 | 月将加时、四课三传、九宗门取传条件；伏吟失物引文及元首不适用反例 | 元首失物等其他问事的实质依据及取舍 |
| 小六壬 | 六位循环计数、玉匣记小吉商谈/约见原文、空亡例外 | 完整问事条件与独立业务验证 |
| 七政四余、铁板、太乙、择日、堪舆 | 原有可行性研究资料 | runtime=false；不在本轮实现范围 |

紫微具体口径：900+ 盘网格对照主星、命身宫与五行局一致；生年四化 39/40，壬年化科《紫微斗数全书》天府与 iztro 左辅不同。卷二庙旺七级表168/168为映射对账，131个旧伪分歧已撤销，仍有4处电子版转录歧义，不能当全底本独立校勘通过。安星对照借助已给历法事实，不能代替独立历法验证。Z05 2026/2032限运宫名错误已修，按命盘支位查名。

合参代码变更历史：88a7228 将双方前提布尔值写入 consistent/divergent；8ba8ace 改为 premise_comparison 单独记录，观点 agreement=null，避免把不同命题同时成立视为断语一致。专项正反例已记录通过；没有据此宣称合参完成。

[八字旺衰正官证据](evidence/local-multisystem/h-wangshuai-zhengguan/) · [紫微对照](evidence/local-multisystem/i-ziwei-oracle/) · [合参](evidence/local-multisystem/j-domain-comparison/) · [多术数公开流程](evidence/local-multisystem/public-workflows/) · [11-30 主题证据](evidence/local-multisystem/codex-20261130-topic/)。

## 6. 独立历法与起运

- 历史问真口径144对拍保留；老参考、固定样本、理论边界各自有不同适用范围。当前计算采用已登记的北京时间/真太阳时/晚子时及分钟级问真兼容口径；不能外推未实测地域、时区或精度。
- 2026-12-01 Skyfield 1.54 / DE421 实际独立计算5个年份共120节气，最大绝对差2.584秒。2024立春独立值 2024-02-04 16:27:07.599 +08。
- sxtwl_cpp 独立对照18个输入历法事实；并非全部命理知识的金标。
- 起运同锚点、独立传统折算10/10一致，约定三日一岁及折算方式另列。全链路逐秒等价为 FAIL：8个方向及节名一致的样本最大端到端差250.920秒；两个同分钟节气边界例方向/锚点差异导致约9.84与9.91年的起运结果差。
- D1分钟兼容策略未改算法。新增用户可见局限披露及边界回归；核心指纹由 `5d6398cac6a6b578bc7d4eec3159a1f6c7d553d430072048ad3b01fa3b5f6283` 变为 `f332c3b88cbdf9517932889b260069d65b09859224de71dbf18791d1de03e0c6`（披露行变更）。精确口径的完整等价没有通过。

[独立历法](evidence/local-multisystem/codex-20261201/CALENDAR.md) · [历法金标](evidence/local-multisystem/codex-20261201/GOLD-CALENDAR.md) · [历史起运语义](QIYUN-SEMANTICS.md)。

## 7. 安装、维护、隐私与运行环境

当前本地安装说明（为记录已有使用方式，不在本次执行）：
```sh
# 已检出明确的 Git 提交，使用固定 Node 22.23.5
node tools/install-local.mjs --prefix /absolute/new/corplay-prefix
node tools/doctor-local.mjs --prefix /absolute/new/corplay-prefix
bash tools/test-local.sh
```
紫微依赖可按锁文件 `--ziwei` / `--ziwei-offline`；已缓存后可离线。MCP 使用绝对 Node 路径及新安装内 gateway/mcp-stdio.mjs。独立注册名 `corplay_wz_master_001`；用户自行重载客户端。Web 通过 `corplay serve` 绑定 127.0.0.1，默认系统分配端口。知识索引可在本地生成，默认内存；可选 `CORPLAY_KNOWLEDGE_INDEX` 指向只读缓存。证据包可用 `corplay report --evidence-pack` 和 `corplay verify-evidence` 核对原请求/版本/记录。

隔离新前缀、doctor 文件哈希、同候选 Web/CLI/MCP stdio、浏览器继续阅读及导出、维护性配置切换和回滚已有实测记录。安全卸载使用 dry-run 和 preserve-extras，实测保留额外文件，旧安装及用户配置不覆盖。macOS 进程网络拒绝实测中 CLI 八字、SQLite 及梅花可运行；联网 Agent 的模型调用不等于离线计算，也可能将输入及证据传到模型服务。实际个人出生资料不入 Git，记录使用合成输入。旧历史云端 CI/容器证据保留，但本轮不使用 Actions 或云部署。

| 候选 | 记录的安装/测试事实 |
|---|---|
| f9c8f32 | 基线18组实际注册工具调用，含失败 |
| 1f3c8f0 | 隔离安装、doctor 155文件，浏览器 B01及证据导入导出，更新回滚和安全卸载 |
| 3ffb4b2 | 包 SHA 2383d3aec02ca95610f0d05d9b02b2f63af0b662adbe2fcc80aa9ed9c191ff06；155文件、离线 CLI、全工程退出0；ZCode 直连业务回执基线 |
| b895726 | 包 SHA 4420d67f0ce79a61cecb789fa46bcaf8ee21a267a489e0ed98f9dfeef061c725；两缺陷修复后安装复验及12条知识锁对照 |
| a006a46 | 包 SHA 6b9356473e9ca123f5347fcba46a1b998119a906e8e9f584146c0c9ea1ea200c；隔离安装、doctor、三通道B01及真实浏览器证据包，后由Codex确认真实注册加载 |
| 2e083ea | 最新记录的隔离源码全套本机 test-local.sh 退出0，紫微20/20；首次漏配紫微依赖失败、补齐后通过 |
| aae67c0 | 甲丑 reading-pattern.test.mjs 定向通过；最新源码全量安装/回归未记录 |

a006a46 的 B01 事实 SHA-256 `49fddb8574c9efc941de3d73c554d03b8d52d9b9433da7c7820ebf21d52cd351`，分析 SHA-256 `9e99cfdb23d9446f6261f233768f99f11c17c9c4c5a8a11c55c7ac86c21d3d42`。Web、CLI、stdio、注册入口回执对应摘要一致；导出记录86项、verifyEvidencePack valid:true。该证据不证明所有报告文本或所有术数均正确。最新修改未安装为同一冻结候选。Skill 自动匹配、第二注册端新版及同最终候选全量验证未完成。

[Mac 记录](evidence/local-multisystem/codex-20261201/MAC.md) · [安装完整说明](../../INSTALL_FOR_AGENT.md) · [回滚](../backup/ROLLBACK.md)。

## 8. 真实业务基准及原始回执

CORPLAY Business Benchmark V1：30个预登记合成自然语言案例（开发集19、留出集11），用户问句不含工具名/答案。判据由评审使用。既有执行者已见留出题，不能当真正盲测。覆盖计算事实、主题检索、反证、缺参、流派、分页及最终综合解释。原30组不等于120个调候覆盖测试。

| 类别 | ID及数量 | 内容 |
|---|---|---|
| 八字 | B01–B10（10） | 通根、调候、节气、格局、扶抑冲突、财运、立春边界、反证、岁运 |
| 紫微 | Z01–Z05（5） | 命身、事业、四化、闰月、运限双年 |
| 合参 | C01–C03（3） | 事业、家庭、学习与工作 |
| 梅花 | M01–M04（4） | 合作/出行同卦、物数起卦、缺参 |
| 其他术数 | Y01、L01、Q01、R01、S01（5） | 易经九二、六爻求财、奇门出行、大六壬失物、小六壬约见 |
| 异常边界 | E01–E03（3） | 缺时辰/性别、无效日期、夜子时 |

**不同测试批次不得混合为当前候选的真实业务通过率。**

| 批次 | 实际记录 |
|---|---|
| 11-30 历史 | CLI/MCP结构对照、Web合成、主题差分与限定原文条件；不是新版真实Agent |
| 12-01 Codex 基线 | 18组真实注册调用；包含明确失败。B01曾完整102页、306片段重组86记录；跨盘游标被拒 |
| 12-01 ZCode | 基于3ffb4b2的stdio直连29个预登记ID，Z05两子例曾重复计数；M04后来补跑。R01和Z05缺陷修复后由b895726安装复验；报告更正为30个ID有局部回执/通过记录，跨版本且不是真实注册NL整包 |
| 12-01 ZCode检查点22 | a006a46 同样本三入口及证据导出实测；12条知识锁核验来自b895726；最新包全30题真实注册NL未执行 |
| 12-01 Codex接管 | a006a46 五个代表性注册案例 B01、B02、B04、M01、M02；B02 17页、B04 16页读完，实际暴露综合决策不足；非最终全30题 |
| 当前 | 最新源码 aae67c0 未记录同候选全量真实业务及独立核心检索召回 |

代表性原始结果：B01 甲辰癸酉甲午辛未，年辰乙和时未乙两根；季节标签死、长生胎不能替代整盘强弱。B02甲酉旧查表与1937本先后不同，本盘癸透、丁丙庚未透，完整取用未判。M01/M02 辰时8盆花为地风升初爻变地天泰，合作与出行引用卷二不同章节、同事实摘要；结构与引文差分成立不等于现实结果可预测。B04格局链仍缺已核条件。其他案例及实际参数保留在原始记录，不在档案重造回执。

[完整30题及判据](evidence/local-multisystem/codex-20261201/BENCHMARK.md) · [Codex基线](evidence/local-multisystem/codex-20261201/REGISTERED-CODEX-FIRST.md) · [ZCode 30题及统计更正、全部回执](evidence/local-multisystem/zcode-20261201-benchmark/) · [Codex接管真实轨迹](evidence/local-multisystem/codex-20261201-takeover/)。

## 9. 已登记修复事项与历史边界

| 事项 | 记录 |
|---|---|
| 八字通根 | 将误称三处更正为实际两处；盘面来源与显示分离 |
| 正官格 | 修正辛未透却被当成立的条件、比肩救应错引、无据候选及流派过滤 |
| 调候 | 甲酉1937本丁丙庚与旧表庚丁丙并存；新五组原典条件见第4节 |
| 分页 | 证据按记录范围分页、游标绑定盘面身份；避免重复无关页 |
| 紫微亮度 | 修正表行遗漏末列及累计错误，131伪分歧撤销 |
| 紫微限运 | 6b2e7ec 修复宫支与宫名索引错位，双参考年定向测试 |
| 易经 | 乾九二爻辞缺失修复 |
| 六爻 | 缺日干改为部分结构及显式缺参，不编造六神 |
| 奇门 | 出行主题引文接入，方位仍不足 |
| 大六壬 | 6b2e7ec 伏吟失物与非伏吟反证；元首盘不能直接得失物判断 |
| 小六壬 | 小吉与约见主题、空亡例外 |
| 合参 | 8ba8ace 独立字段保存结构前提，观点不足保持null |
| 起运 | 88a7228 / a006a46 新增D1边界披露、测试和指纹更新，不改变原算法 |
| 封包 | 运行所需 oracle.mjs/外层哈希等历史漏项修复，最新候选 doctor 有范围内通过 |
| 测试统计 | Z05双子例重复计数修正；M04补跑；旧报告保留历史 |

以上均以既有报告或实际源码变更记录为依据，不属于本次新整改。

## 10. 当前 A–P 状态及未完成项目

下表复述固定快照的 CURRENT-GATES，不作新的通过/失败判断。PASS 限于该行已验证范围，不可外推整体验收。

| 阶段 | 已登记状态 | 范围或未完成事项 |
|---|---|---|
| A Actions | PASS | 五仓 API 历史回读关闭 |
| B 备份与回滚 | PASS | 29个远端分支备份、2候选标签；本机独有历史归档仅本机；旧安装保留 |
| C 参考 | PASS | 参考机制与许可登记，Skyfield/sxtwl实际执行 |
| D 基线 | PASS | 固定代码、包、依赖、环境及历史备份 |
| E 古籍 | FAIL | 正文及条件覆盖、120组合逐页核验、专业审核 |
| F 工程 | PASS（范围内） | 2e083ea完整回归，aae67c0最新定向通过；最终统一候选未验 |
| G 检索与决策 | FAIL | 独立预标注分母、召回及综合决策 |
| H 八字 | FAIL | 旺衰、格局成破救应、取用、喜忌及岁运 |
| I 紫微 | FAIL | 其他宫位完整条件、底本歧义裁决、专业审核 |
| J 合参 | FAIL | 六域共同可比命题与综合解释 |
| K 易经/六爻/梅花 | FAIL | 同最终候选真实业务与条件/引用 |
| L 奇门/大小六壬 | FAIL | 问事条件、元首失物、完整实际解释 |
| M 新术数 | N/A | 不在当前实现范围 |
| N 安装维护 | PASS（范围内） | 当前Mac；Skill自动匹配及完整最新客户端切换仍待 |
| O 真实业务 | FAIL | 同最终候选30组真实注册NL、独立召回、第二端/人审，逐秒起运等价 |
| P 统一交付 | NOT_RUN | 未提交本轮最终整体验收 |

实际未完成工作分类：核心功能（古籍实际接入、各术数综合分析、双盘合参）；质量及证据（独立召回、同最终候选全量真实业务、逐秒起运差异）；最终安装验证（新代码冻结后全包回归和实际入口）；真正外部条件（专业审核、两组同源裁决、第二真实客户端需用户启动/授权、可靠底本与许可）。这些是原任务的已登记状态，不是本记录者对开发优先级的新决定。Windows/Linux N/A。

原任务既定验收标准：120组核心调候知识覆盖，事实与引文可追溯；30组业务关键路径、关键事实/引用/路由100%；独立标注核心检索召回≥95%；伪造引用、无据确定断语、流派混用、回归错误为0；同一最终冻结代码、知识及依赖的现机验证。未测不得填PASS。专业人审与真正外部阻塞单列。详见原任务，不在此修改阈值。

[当前原矩阵](evidence/local-multisystem/codex-20261201/CURRENT-GATES.md) · [既有工程总报告](CORPLAY-LOCAL-MULTISYSTEM-FINAL-REPORT.md)。

## 11. 执行与交接历史（主要检查点）

| 时间 UTC+08 | 提交/记录 | 实际内容 |
|---|---|---|
| 11-12～13 | 历史V7/V8 | 2.0.0真实ZCode、本地候选、3.0.0分页和旧合同；专项工作流问题登记 |
| 11-30 | 3dc02e9 / c8038bf / 6eb899d | 多术数离线、引文及知识条件；ZCode报告REVIEW_REQUIRED/PARTIAL；非最终接受 |
| 12-01 10:48左右 | f9c8f32 | 原完整最终优化任务交给Codex（用户范围Mac、古籍补全） |
| 12-01 12:08 | 113e710 | Codex实际5h剩15%/周87%后停止新增工作，最新候选3ffb4b2 |
| 12-01 12:11 | aa67853 | 用户指定ZCode接力 |
| 12-01 12:16 | c0a0c41 | ZCode实际接管；隔离stdio指纹确认，旧会话注册仍2.0.0 |
| 12-01 12:33 | 6b2e7ec | 紫微限运宫名、大六壬失物桥接修复 |
| 12-01 12:44 | dd42b5c | b895726检查点21，局部通过与未测项 |
| 12-01 13:17 | 2dd6b8f | 检查点22，a006a46安装/三通道、统计更正、D1披露、合参结构前提 |
| 12-01 13:44 | d68b36d | 用户指定Codex接力及原审查记录 |
| 12-01 13:49～50 | 8ba8ace / 4cb75f8 | 合参字段修复及注册候选实证 |
| 12-01 13:55～14:02 | 89862b8 / 48e8363 / e8495f9 / 2e083ea / aae67c0 | 甲酉扩充及甲戌、甲亥、甲子、甲丑部分知识条件 |
| 12-01 14:04 | 0ae044a | 当前源码与本机回归检查点 |
| 12-01 14:24 | 0bfff39 | 用户最新原任务优先级文档更新 |

最后记录额度：Codex 13:49:10 +08 五小时96%、周99%；ZCode检查点22约13:2x 五小时51%、周32%，报告称停止新增开发（非15%停工）。均非实时数据；本次不调用额度服务，不启动、停止或切换 Agent。

现有执行约束档案：用户控制 Agent 启停/轮换；20%提醒、15%停新增开发及非必要测试、保全并上传；Codex/ZCode手动接力；无新增付费或共享额度调用；GitHub Actions 保持关闭、代码与获准证据保存在 GitHub、本机运行；不自行合并、发布或标ACCEPTED。原任务保留，用户此刻要求记录者退出审查及决策工作，不代表改写正在执行的 Agent 的状态。

## 12. 参考与采用范围（历史记录）

曾参考 Harvey 可追溯答案、Camunda DMN/Drools 条件策略、Anthropic Agent Evals、Promptfoo、MCP Inspector、Ragas、mingli-skill 计算/知识/解读分层。工程报告明确只借鉴机制、沿用现有 Node/SQLite，未部署商业服务或引入无许可代码。Skyfield/sxtwl 用于独立历法对照。参考版本、授权和原链接：[参考机制记录](evidence/local-multisystem/codex-20261201/REFERENCE-MECHANISMS.md)；[协调参考仓](https://github.com/corwong1103-alt/wenzhen/tree/research/upstream-references)。

## 13. 原始记录索引及档案使用

| 文件/目录 | 用途 |
|---|---|
| [主任务](CORPLAY-LOCAL-MULTISYSTEM-TASK.md) / [Issue #6](https://github.com/corwong1103-alt/bazi-offline/issues/6) | 完整需求、所有既定范围、用户修改及验收条件 |
| [MANIFEST](../../CORPLAY-MANIFEST.json) | 机器可读版本、候选、能力、状态 |
| [PROJECT_STATUS](../../PROJECT_STATUS.md) | 历史状态汇总，部分首段仍为早期额度暂停 |
| [LATEST](../../.handoff/LATEST.md) | 实际最近交接及执行检查点 |
| [FINAL-REPORT](CORPLAY-LOCAL-MULTISYSTEM-FINAL-REPORT.md) | 历次工程报告、检查点21/22，不覆盖原历史 |
| [全部本地多术数证据](evidence/local-multisystem/) | 历次原始工具输出、测试日志、合成结果及源文件核验 |
| [11-30最终跑](evidence/local-multisystem/zcode-20261130-finalrun/REPORT.md) | 历史同样本三入口及安装 |
| [12-01 Codex证据](evidence/local-multisystem/codex-20261201/) | 独立历法、基准、古籍、Mac及当前矩阵 |
| [12-01 ZCode证据](evidence/local-multisystem/zcode-20261201-benchmark/) | 30题对账、原始回执、浏览器与导出 |
| [12-01 Codex接管](evidence/local-multisystem/codex-20261201-takeover/) | 真实注册、完整分页及专项源码记录 |
| [知识档案](../knowledge/) | 审计、重复源与人工决定待办 |
| [备份](../backup/PRE-REFACTOR-BASELINE.json) / [回滚](../backup/ROLLBACK.md) | 备份基线与恢复方式 |
| [固定工程快照](https://github.com/corwong1103-alt/bazi-offline/tree/0bfff39fbe6793cc03a9245a90b0a87f39575cca) | 本报告所有统计的固定源树，优先于后续活动分支链接 |
| [固定协调快照](https://github.com/corwong1103-alt/wenzhen/tree/e442c4da2349cb58fb3f512d1d0a4416a50537a6) | 本报告观察前协调记录 |

相对链接在本档案提交视图下可直接访问；阅读后续活动分支时可使用上述固定快照复核。历史 PROJECT_STATUS、FINAL-REPORT、MANIFEST 的部分嵌套字段和协调仓曾滞后于最新 handoff：本报告按各自实际源码和时间记账，未替执行者改状态、未删除旧记录。

**归档结语：** 已保存项目定位、范围、架构、所有现有模块、知识资产、安装与版本、测试批次、修复历史、未完成事项、原定门禁及完整原始证据索引。原始数据和日志留在现有路径，不重复复制受限资料，不制造新的验收结论。后续开发与验收由用户及其指定执行者自行决定。
