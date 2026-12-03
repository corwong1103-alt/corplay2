# corplay 代码 / 工程 / 项目链审查（2026-12-01）

审查范围：`feat/corplay-final-delivery` 分支（相对 `feat/corplay-local-multisystem` 的增量）。
审查方式：读代码 + 跑门禁 + 打包实测 + 边界用例，不是形式化签字。

## 1. 代码审查：发现并已修

| # | 问题 | 证据 | 状态 |
|---|---|---|---|
| 1 | 安装包未包含 `gateway/classic-search.mjs`、`data/classics/catalog.json` 与 8 部书，装完调用 `corplay_knowledge` 直接 `ERR_MODULE_NOT_FOUND` | `tools/corplay-coexist.test.mjs` 打包实测 | 已修 `5fbeb02`（build-package include） |
| 2 | `classic-search.mjs` 在模块顶层读 `catalog.json`：语料缺失（旧包/裁剪包）会让整个 gateway 加载失败 | 人为移除 catalog 复现 | 已修（懒加载 + 空书目降级） |
| 3 | 排序用 `localeCompare`，结果受 ICU/locale 影响，违反「离线确定性」 | 代码审查 | 已修（按码点比较） |
| 4 | 引擎 `dataSelfCheck` 用「classics 目录 JSON 总数 = 台账数」自检，新增 9 个语料文件后误报常驻 caveat | `src/index.test.mjs` | 已修 `7a99ed7`（rules 仍计数，classics 改为存在性） |

### 第二轮（三 agent 并行审查后补修）

| # | 问题 | 修复 |
|---|---|---|
| 5 | `import-classics` 把固定 commit 写进 meta，却不校验磁盘字节，换文件仍宣称同源 | 每书登记 expected SHA-256，不符即 fail-closed（`E_SOURCE_SHA256`） |
| 6 | 命例表格残片（时日月年/纯干支行/TAB 合并）混入证据段 | 导入时剔除；8 部段数 27,199 → 22,090 |
| 7 | 滴天髓卷首现代简介/TOC/「全文终」被当原文段落，与「仅收录原文」声明冲突 | 按书级 `skip` 规则剔除；catalog 增 `rights_note` |
| 8 | qiongtong locator 三处越界（甲寅/甲卯/丁丑） | 改为「段落顺序 + 游标」回查源行；shared_with 按内容一致重算 |
| 9 | 检索把 <10 字标题/残句当「按盘命中」证据 | 过滤短段，要求领域词命中；`relevance=lexical_only` |
| 10 | `prov.basis` 回显问题 2-gram（可能泄露私密信息） | 只列领域词，不落问题原文 |
| 11 | `knowledge-research` 透传 null 导致整调用报错；无双分支降级 | 非空透传 + undefined 守卫 + 两段独立 try/catch |
| 12 | `decision-brief` 格局域 id 漂移（`qisha-pattern` 不存在） | 改 `qisha-*`/`yinshou` 精确前缀匹配，附 `classic_section` |
| 13 | `identity.analysis_sha256` 不含检索/决策模块与语料 | 纳入 `classic-search`/`decision-brief`/`qiongtong`/`catalog` |

## 2. 代码审查：仍存在

| 级别 | 问题 | 影响 | 建议 |
|---|---|---|---|
| 中 | 检索是纯词法（2-gram + 词典权重），没有主题/条件映射 | 语义近义问法召回低 | 下一步做「问题→主题标签→条文」映射，并冻结独立分母测召回 |
| 中 | 8 部书按需整本加载进内存（6.9MB JSON），无 LRU 上限 | 长驻 MCP 进程内存随查询增长 | 加 LRU 或改按需分片加载 |
| 低 | `searchClassics` 对同一问题重复扫描 27k 段（无缓存） | 单次 ~100ms 级 | 可加结果缓存（键含问题/盘面哈希） |
| 低 | 段落重复：catalog 只存元数据，正文在 8 个 JSON；无去重 | 体积 | 可接受，保持逐字可回查优先 |

## 3. 工程审查

- **门禁**：`bash tools/ci.sh` 干净树 **7/7 PASS**；新增专项 `classics-coverage`、`classic-search`、`knowledge-classics`、`evidence-classics` 均并入第 ① 组自动执行。
- **数据清单**：`data/manifest.sha256` 由 `tools/verify-offline.js --write` 重生成，39 → 48+ 项逐一致。
- **确定性**：新增模块无网络、无随机、无系统时钟；排序与检索结果可重复（专项测试逐字节比对）。
- **打包**：包含公版语料后包体 ~7.6MB（原 ~0.75MB）；`package/coexist/portable/safety/reproducibility` 全部 PASS。
- **许可**：仅收录公版原文；`子平真诠评注`（徐乐吾评注）权利待核，已明确排除；1937 評註扫描件不入库。
- **版本**：产品仍 3.0.0 / 引擎 1.3.6 — 交付前应 bump 产品版本并补 CHANGELOG（未做）。
- **文档**：`docs/final-delivery/` 记录阻塞、DoD、接入与进度；`SKILL.md` 尚未写入 `question/pillars` 新字段（待补）。

## 4. 项目链审查（用户问题 → 结论）

已接通的链路：

```
用户中文问题
 → Agent 选择工具（corplay_knowledge / corplay_analyze）
 → corplay_knowledge({question, pillars, system})
     → knowledge/search.mjs 元数据（规则卡）
     → classic-search.mjs 公版古籍段落（27,199 段，locator/prov）
 → corplay_analyze({..., question, delivery.view=evidence_pack})
     → classic-passages 分页（同样检索，逐条出处）
 → Agent 依据「盘面事实 + 条文 + 条件」写人话
```

**未接通的一段**：条款到「旺衰/格局成破/取用/喜忌/岁运」的可执行决策。当前
`reading-conditions.mjs` 只编码了局部条件（甲木 1937 本 5 组），其余靠 Agent 依据原文自行综合。
这正是原任务 H 的缺口，不能靠词法检索冒充。

**结论**：取证件（检索 + 定位 + 出处）已可用；决策件仍是 PARTIAL。
`O 真实业务`、`E 专业审核`、`起运秒级` 保持 NOT_RUN/FAIL，不因本次增量改变。


## 5. 项目链复核（2026-12-02）

当前实际链路（均在本机实测过）：

```
自然语言问题
 → Agent 选工具（MCP/CLI/Web 同一 callTool）
   · corplay_knowledge{question,pillars}  → 词法检索（BM25，b=0.3）+ 主题索引加权
   · corplay_knowledge{topic}             → 主题浏览（29 主题/118 段，locator/prov）
   · corplay_analyze{question,evidence_pack}
        → classic-passages 分页 + decision-brief 五域证据单
 → 证据包 export/verify（Web API 实测 valid=true，93 条记录）
 → 隔离安装的运行时同样可用（doctor + MCP 实测）
```

已闭环：取证、定位、证据包校验、安装/卸载、Web API。
未闭环：**裁决**（旺衰/格局成破/取用）与**真实注册客户端**，前者需专业规则+人审，
后者需用户启动；两者均保持 NOT_RUN，不冒充通过。

客观数字：古籍 9 部/24,495 段；主题索引 29/118；召回 holdout3 86.7%；
ci 7/7、accept 12/12、benchmark 30/30。
