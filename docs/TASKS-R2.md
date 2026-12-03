# 第二轮任务表（修缺陷）

> 上一轮（v1.1.0）已把工程规范四层建好：规格层 / 变更检查层 / 运行恢复层。
> 这一轮的目标是**修掉规格盘点时实测发现的 28 条隐性缺陷**，让验收真的可信。
>
> 依据：`docs/product/specs/HIDDEN-BEHAVIOR.md`
> 前置：`docs/HANDOFF.md`、`docs/CONSTITUTION.md`

定稿：2026-11-11

---

## 〇、工作纪律（最重要，先看这条）

1. **用户说「停」，立刻停。** 不派新 agent、不起后台任务、不轮询。
2. **禁止用 `sleep` / 循环轮询等 agent。** 派出去之后就提交、就干活，等 agent 自己回报。
   上一轮我用 `sleep 180` / `sleep 300` / 循环 `find -newermt` 反复轮询，
   用户看到「还在跑」以为是任务没停，实际是我的垃圾轮询进程。
3. **不许说自己没在跑而有东西在跑。** 汇报前先 `job_list` 确认，如实说。
4. 每个 agent 一个明确的文件范围，**不许越界**。
5. 修完必须跑 `bash tools/ci.sh` 与 `bash tools/healthcheck.sh`，两项都要过。

---

## 一、缺陷总览

共 28 条，分三类：

| 类 | 数量 | 含义 |
|---|---|---|
| A 类 HB-01～18 | 18 | 行为存在但没写进文档（含参数不校验、截断不对等） |
| B 类 HB-19～24 | 6 | 检查项在特定输入下「真空通过」（PASS 但没真检查） |
| C 类 D-01～04 | 4 | 文档/注释声称 A，实现是 B |

**修复优先级（HIDDEN-BEHAVIOR.md 给的建议）**

| 序 | 条目 | 理由 |
|---|---|---|
| 1 | D-01 包内禁词表窄于验收 | 直接造成返工；改数据即可 |
| 2 | HB-01 `--caliber` 不校验 | 拼错即静默降级 |
| 3 | HB-19/20/21 三条真空通过 | 验收的 PASS 在最坏情况下无意义 |
| 4 | HB-18 `pickBrief` 猜包 | ②⑦ 可能对着别人的包判通过 |
| 5 | HB-05 流年不对等截断 | 包内数字自相矛盾 |
| 6 | HB-04 / D-02 常驻台账警告 | 淹没真警告 |
| 7 | HB-17 / HB-16 成品渲染 | 纯清理 |

---

## 二、分派：5 个 agent，文件范围完全不重叠

| Agent | 唯一文件范围 | 负责缺陷 |
|---|---|---|
| **A** | `src/out/render-brief.js` | D-01 |
| **B** | `tools/verify-interpretation.js` | HB-18 / 19 / 20 / 21 / 22 / 23 / 24、D-04 |
| **C** | `bin/bazi.js`、`src/out/render-final.js` | HB-01 / 02 / 14 / 15 / 16 / 17 |
| **D** | `src/read/retrieve.js`、`data/rules/`、`tools/verify-offline.js`（如需） | HB-04 / 05 / 09 / 10 / 11、D-02 |
| **E** | `docs/product/specs/`、`docs/CHANGELOG.md` | 规格同步 + HB-03 / 06 / 07 / 08 / 12 / 13 登记 |

**Lead 不改上面这些文件**，只做集成、复检、发版。

---

### Agent A｜禁词表对齐（最高优先，改动最小）

**文件**：`src/out/render-brief.js`（只这一个）

**问题 D-01**
解读包里输出的禁词表 **75 条**，验收端 `tools/verify-interpretation.js` 的 `BANNED` 是 **83 条**。
差的 8 条（繁简共 10 串）：`调候`、`扶抑`、`专旺`、`从格`、`建禄`、`羊刃`、以及 `古书`、`古本`（上一轮补的）。

后果：模型照着包里的清单写、自查通过，到验收被打回。**这是返工的根源。**

**要做**
1. 让 `render-brief.js` 输出的禁词表与验收端**同源**，不要各维护一份
   —— 建议导出常量，验收端 import，或反过来让 brief 从 `tools/verify-interpretation.js` 取
   （注意：tools 目录被 src 引用在架构上不合适；更稳的做法是把 `BANNED` 提到 `src/out/banned.js`，两边都 import）
2. 加一条测试：断言「brief 输出的词数 == 验收端词数」
3. 在 brief 里标注词表来源，便于以后不再分叉

**验收**
```bash
# 注意：本条验收命令原文是 `grep -c '\`'`，实测得 13——数的是「含反引号的行数」，
# 禁词是顿号串行输出、不带反引号，所以那个数字不是词条数。正确口径（R3 已按此写进 spec 003 S3-22）：
node -e "Promise.all([import('./src/out/banned.js'),import('./src/out/render-brief.js'),import('./tools/verify-interpretation.js')]).then(([a,b,c])=>console.log(a.BANNED.length,b.BANNED.length,c.BANNED.length,a.BANNED===b.BANNED&&a.BANNED===c.BANNED))"
# 输出必须同源同数：85 85 85 true
bash tools/ci.sh    # PASS 7/7
```

---

### Agent B｜让验收不再「真空通过」

**文件**：`tools/verify-interpretation.js`（只这一个）

**要修的 7 条**

| 编号 | 问题 | 修复方向 |
|---|---|---|
| HB-19 | ⑤ 点名：文档里一个 `【】` 板块都没有时，判 `PASS 0 个板块` | 板块数必须 ≥ 期望下限（12），否则 FAIL |
| HB-20 | ⑥ 逐句：0 句时判 `PASS 0%（0%）` | 句子数必须 > 0，否则 FAIL |
| HB-21 | ③ 雷同：两份成品文件名相同时互相覆盖，检查静默跳过 | 检测到同名即 FAIL（不能拿自己跟自己比） |
| HB-22 | ④ 自证：三条正则都能被「蹭」过 | 收紧：必须出现真实四柱干支串、真实性别标记、真实出生日期 |
| HB-23 | ① 禁词只查依据段之前 | 改为查全文（依据段除外则须说明） |
| HB-24 | 门禁第 3 组可被「空目录」跳过 | 若配置了应当有成品，目录为空即 FAIL |
| D-04 | ④ 声称「含四柱、性别、出生时刻」，实际是三条宽松正则 | 与 HB-22 同修；同步顶部注释与文档 |
| HB-18 | `pickBrief` 按「key 命中数」选包，不校验盘的身份 | 必须按**四柱 + 性别**精确匹配包文件名；匹配不上即 FAIL 并说明 |

**关键原则**
- 每一条「真空通过」都必须变成「明确失败」，不许变成「跳过」
- 每条修复都要在 spec 004 里有对应的失败样例（`docs/product/specs/fixtures/` 已有 8 份，按需补）

**验收**
```bash
# 真空通过必须失败
printf '# 只有标题\n' > /tmp/empty.md
node tools/verify-interpretation.js /tmp/empty.md   # 必须非零退出
# 同名文件不得静默跳过
# 正常两份仍应 PASS
node tools/verify-interpretation.js out/reading/*.md --briefs out/briefs
bash tools/ci.sh
```

---

### Agent C｜参数校验与成品渲染

**文件**：`bin/bazi.js`、`src/out/render-final.js`（只这两个）

| 编号 | 问题 | 修复方向 |
|---|---|---|
| HB-01 | `--caliber foo` 不校验，退出码 0，等于静默关闭解读 | 只接受已知值（`wenzhen`/`zhuqiao`），非法即报错退出非零 |
| HB-02 | `--out brief` 未开 caliber 时退出码 0，只打一行提示 | 改为非零退出（脚本不该把失败当成功） |
| HB-14 | `--out report`（LEGACY）无弃用警告 | 输出时打一行 deprecation 警告到 stderr |
| HB-15 | `--out final` 不校验解读稿与命盘是否同一人 | 解析解读稿里的四柱 + 性别，与命盘比对，不一致即报错 |
| HB-16 | `--out final` 把 `# 一级标题` 降级成 `<h3>` | 按 markdown 层级正确映射，`#`→`<h2>` 或按章节结构处理 |
| HB-17 | 依据段在成品里被「抽出后丢弃」（`basis` 死代码） | 要么真正渲染成附录（默认折叠、不进正文），要么删掉这段死代码并注释说明 |

**注意**：HB-15 会改变 `--out final` 的行为。现有两份成品必须仍能生成，请用真实稿件验证。

**验收**
```bash
node bin/bazi.js --date "1993-05-12 02:00" --sex male --caliber foo --out text   # 必须报错
node bin/bazi.js --date "1993-05-12 02:00" --sex male --out brief                # 必须非零退出
node bin/bazi.js --date "1993-05-12 02:00" --sex male --caliber zhuqiao \
  --out final --reading "out/reading/乙亥甲申壬寅壬寅_女.md"                       # 必须报「不是同一人」
bash tools/ci.sh
```

---

### Agent D｜检索层与数据台账

**文件**：`src/read/retrieve.js`、`data/rules/`（如需）、`tools/verify-offline.js`（如需）

| 编号 | 问题 | 修复方向 |
|---|---|---|
| HB-04 / D-02 | `data/rules` 台账写 8，实际 9 个 JSON，**每个盘**都常驻这条警告，真警告被淹 | 台账改为按实际文件数生成或校验；修正后该警告应消失 |
| HB-05 | 流年 `selected: 25` 但包内只展示 4（精简）/6（完整）条，且**缺**本命那种「附：未展示」索引 | 补全量索引段，或把 selected 改成实际展示数——**数字必须自洽** |
| HB-09 | 「覆盖：无缺口」不等于「所有匹配都被归类」 | 覆盖段补一行：未归入任何领域的判据条数 |
| HB-10 | 「单薄」的口径是 `n === 1`，不是「少于 3 条」 | 统一为 `n < 3`，或改文档措辞 |
| HB-11 | 包的统计尾行只报本命缺口 | 改为汇总本命 + 各步大运 + 流年的缺口 |

**验收**
```bash
node bin/bazi.js --date "1993-05-12 02:00" --sex male --caliber zhuqiao --out brief --compact \
  | grep -E "台账|data/rules"    # 修正后应无「9 ≠ 8」这类常驻警告
node bin/bazi.js --date "1993-05-12 02:00" --sex male --caliber zhuqiao --out brief --compact \
  | grep -A2 "流年"              # selected 与展示数、索引必须自洽
bash tools/ci.sh
```

---

### Agent E｜规格与文档同步

**文件**：`docs/product/specs/`、`docs/CHANGELOG.md`（只这两处）

| 编号 | 问题 | 修复方向 |
|---|---|---|
| HB-03 | `refYear` 的「未提供」caveat 在 CLI 路径下永远不可达 | 登记并说明；或在 spec 里明确「CLI 恒有默认值」 |
| HB-06 | 每条判据最多带 2 行原文 | 登记为已知限制，写进 spec 003 |
| HB-07 | 「小兒/小儿」类判据行被无条件过滤 | 登记；说明为何过滤、影响什么 |
| HB-08 | 两个「算了但没用」的字段 | 登记；由 Lead 决定删或保留 |
| HB-12 | `--explain` 只认「同时有 rule 与 source」的节点 | 写进 spec 002 |
| HB-13 | `xiaoyun` 固定 110 条，无开关 | 写进 spec 002 |

**另外必须做**
1. Agent A/B/C/D 修完后，**同步更新** spec 001/003/004 里对应的验收场景
   （本层原则：规格跟着实现走，不反过来）
2. `HIDDEN-BEHAVIOR.md` 里已修的条目，逐条标「已修 vX.Y.Z」，不要删——保留历史
3. `docs/CHANGELOG.md` 开新版本段（Lead 会定版本号，先写 `Unreleased`）

---

## 三、Lead 的收尾（5 个 agent 交稿后）

```
1. bash tools/ci.sh            → 必须 PASS 7/7
2. bash tools/healthcheck.sh   → 必须健康
3. 抽验 B/C/D 各 2 条修复的失败用例，确认真的会失败
4. 重新生成两份成品，确认渲染正常（13 章节 / 换行未塌）
5. 定版本号（建议 1.2.0），更新 CHANGELOG 与 ENGINE.version
6. bash tools/release.sh --publish → 打 tag
7. git push origin main && git push origin <tag>
8. 更新 HIDDEN-BEHAVIOR.md 的修复状态
```

---

## 四、完成标准

```bash
bash tools/ci.sh          # PASS 7/7
bash tools/healthcheck.sh # 健康
git tag -l                # 出现新 tag（如 v1.2.0）

# 真空通过四项必须全部变成失败：
node tools/verify-interpretation.js <空文件>           # 非零
node tools/verify-interpretation.js <同名两份>         # 非零
node bin/bazi.js --caliber foo --out text              # 非零
node bin/bazi.js --out brief --sex male --date ...     # 非零

# 正常路径不受影响：
node tools/verify-interpretation.js out/reading/*.md --briefs out/briefs   # PASS
```

**并且**：`HIDDEN-BEHAVIOR.md` 里每一条都有明确状态（已修 / 已知限制 / 不修及理由），没有「悬空」项。

---

## 五、给执行的 agent 的话

- 这一轮修的是**「验收说 PASS 但其实没查」**的问题。它比任何功能 bug 都重要：
  一个会撒谎的验收，比没有验收更糟。
- 每修一条，都要问：**「现在能不能造出一个让它失败的例子？」**
  造不出来，说明还没修透。
- 修的时候不要顺手扩大范围。文件范围以外的问题，写进回报让 Lead 决定。
