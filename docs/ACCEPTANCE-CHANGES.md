# corplay 更名与验收口径

2026-11-12｜当前corplay权威状态

用户6821563920/CORPLAY-RENAME-DECISION明确授权breaking公共名称变更。产品2.0.0/engine1.3.6分开，旧schema/旧ID显式兼容但不默认发现8工具；旧包/历史不改，新旧共存。保留原旧CLI与新工具双门禁均须达标，12/12、7/7阈值不改；秒级独立oracle、真实新corplay双Agent仍BLOCKED。新记录不继承旧产品回执。当前安装候选允许交付而非FINAL_ACCEPTED。详[更名总报告](https://github.com/corwong1103-alt/bazi-offline/blob/codex/wz-master-001/docs/wz-master/CORPLAY-RENAME-REPORT.md)。


<details><summary>以下为历史Wenzhen产品/执行与审计记录，保持原名；当前入口以上方corplay为准</summary>

# 验收口径与用户裁决（V6 当前）

2026-11-12 · V6.0 当前权威状态

- 用户明确选择旧CLI人话成品与新工具溯源**两套门禁均须达标**；本轮未替换或降低标准。旧CLI12/12、开发/严格无跳过7/7实际通过。
- 用户V6§7明确允许两种真实Agent共享同一已验证Runtime。修改的是错误的安装路径数量条件，不是允许一个Agent/一个stdio进程冒充两个客户端。新增独立会话与Agent别名反例；真实用户回执/证据审查不变。
- 用户V5/V6明确当前产品为GitHub分发的本地stdio/CLI工具；历史生产公网授权N/A，不再作为候选安装前提。
- Source Commit、Tree、CI merge、包SHA、计算指纹、facts digest分开；冻结候选实物重建，不比较临时merge或报告提交来误拒绝原安装包。
- 可安装候选INSTALLABLE_CANDIDATE_READY与最终FINAL_ACCEPTED分开；真实双Agent及归一化秒级独立oracle仍BLOCKED。当前REVIEW_REQUIRED是完整工程与候选交给ChatGPT审查，不是最终发布已验收。
- 完整依据：[用户V6报告](https://github.com/corwong1103-alt/bazi-offline/blob/codex/wz-master-001/docs/wz-master/V6-CLOSEOUT-2026-11-12.md)；身份与下载：[CANDIDATE](https://github.com/corwong1103-alt/bazi-offline/blob/codex/wz-master-001/docs/wz-master/CANDIDATE.json)。


<details>
<summary>以下全部为历史记录（不作为当前执行者、产品形态、Windows测试、门禁或授权状态）</summary>

# WZ-MASTER-001 验收对象冲突与待裁决方案

状态：DECIDED_A / NO_REPLACEMENT（用户2026-11-12明确选择保留两套门禁，均须达标）。未修改docs/CONSTITUTION.md、旧L2-05阈值或tools/ci.sh七项旧成品检查。本文不是豁免、不是发布通过。

## 需要人裁决的冲突

旧宪法§7：**“成品不显示出处。不许出现书名、页码、判据编号”**；§8禁内部术语。旧tools/verify-interpretation.js还要求12个人话板块、指定亲属/生活对象、低于10%跨报告重复、逐句及ZQ/JP行级证据。out/reading为空时旧L2-05必须FAIL，不允许SKIP冒充PASS。

本次Issue #6 F明确要求机器/中文报告含规则ID、流派、条件、来源、冲突和限制，且不捏造无依据的人生事件。当前gateway/report-audit.mjs核验七类工具结果完整性：API/状态、输入身份、确定性事实、版本、批准条件决定、限制、完整未篡改Markdown。它已具备错人、改事实、改来源/条件、伪造断语、去限制等负例，但**它不等价于旧人话成品的七项质量验收**。不能用两个“七项”偷换门槛。

ACCEPTANCE§5规定：**“不要自行放宽阈值。若认为阈值不合理，写进 docs/ACCEPTANCE-CHANGES.md 并给理由，由人裁决。”** 因此执行者保留旧门禁失败，不擅自切换发布对象。

## 可审核方案

A（保守默认）：同时保留现有旧CLI成品与新工具报告门禁。旧L2-05仍须真实成品7/7；新工具报告单独进行完整性与Schema验收。旧成品缺失继续阻止完整发布，不为了绿色CI生成凑板块/凑引用的伪成品。

B（需明确批准）：把本次WZ-MASTER-001新工具作为独立验收对象，在tools/ci.sh新增显式--product wenzhen选择；默认/--product legacy继续原七项与原阈值，任一真实legacy成品出现仍须全部旧检查。wenzhen模式用生成的两个公开合成工具报告执行七类完整性检查、批准注册表精确Schema及负例；空输出仍FAIL，不能SKIP。tools/accept.js按明确选择记验收对象，报告分别输出legacy/new-tool结果，不称旧CLI已达标。所有核心100%参考、L4/L5、真实双Agent、隐私、部署授权要求保持。

若未获得B批准，保持A，不应用任何替代路径。代码中的现有report-audit.mjs仅为新增工具报告的独立检查，不接管旧Group3。

## 本方案不解除的其他阻塞

旧20条App观测抓取日期未知，禁止以Git提交日代替；起运完整秒级独立参考尚不足；两位真实Agent仅用户可启动；公网部署、费用、私人数据与对外分发授权未取得。无论A/B都不得把这些改成PASS。

## 用户决定（2026-11-12）

用户已明确选择A：保留两套门禁，完整发布均须达标。不应用B，不替换legacy成品七项检查，不降低任何阈值。新工具报告完整性检查独立增加，旧成品缺口仍阻塞完整发布。Codex继续其他未受阻工程。

---

## V5.0 产品形态变更（2026-11-12，用户决定）

用户确认最终产品改为 **GitHub 分发的可安装 Agent 工具**：MCP stdio 为主、CLI 为兼容入口、SKILL.md 为使用说明、GitHub Releases 为分发方式；不再要求公网托管、域名或付费云。

验收口径调整（记录，不是删除历史）：

| 原项 | 新口径 |
|---|---|
| `production-authorization` | 标记 **`N/A`**：本地工具不需要公网部署。历史远程要求与当时的 BLOCKED 记录保留，不改写成 PASS |
| `two-real-agent-clients` | 改名为 `two-real-agent-local-install`：两位真实 Agent 各自安装并调用，仍由用户本人操作 |
| 新增 `local-release` | 安装包构建 → 解压 → 安装 → CLI → MCP → 一致性 → 卸载无残留，必须 PASS |
| `normalized-start-second-independent-oracle` | **保持不变**，仍 BLOCKED；形态变化不降低秒级标准 |

旧 CLI 12/12、七组门禁 7/7、52/52 公开参考、144 冻结集全部继续有效。实现与安装说明见 `docs/wz-master/PRODUCT-V5-LOCAL-TOOL.md`。

### V5.1 补充（2026-11-12）

`two-real-agent-local-install` 的判定改为本地 MCP stdio：需两位不同 Agent、各自独立安装、包哈希/版本/engine fingerprint/facts digest/Commit/四工具/用户回执均一致；CLI-only 记录不计入。验收器只做结构与一致性校验，真实身份由 ChatGPT 复核链接。安装安全与冲突保护纳入 `package-safety` 门禁。


</details>


</details>
