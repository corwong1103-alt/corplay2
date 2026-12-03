# 任务表（可并行分派）

> 本文件是**可执行的任务规格**。每个任务给一个 agent，按「写作用域」并行，互不冲突。
> 配套：`docs/HANDOFF.md`（背景）、`docs/SOP.md`（规范）、`docs/CONSTITUTION.md`（红线）

最后更新：2026-11-11

---

## 分派总则

| 项 | 规定 |
|---|---|
| 并行度 | **可同时派 6 个**（写作用域完全不重叠）|
| 每个 agent 的提示词 | **≤300 字**，只写「读 TASKS.md 的 A? 段，按它做」，细节让它自己读文件 |
| 完成后 Lead 必做 | `bash tools/ci.sh` + `git diff --stat` 核验，不合格打回重做 |
| 冲突处理 | 两个 agent 若同时改了同一文件，以**后交稿者**为准，另一份手工合并 |

---

## A1　spec-排盘

**角色**：需求分析师
**写作用域**：`docs/product/specs/spec-排盘.md`、`docs/product/specs/README.md`
**只写文档，不许改 src/**

**要写什么**

`spec-排盘.md` —— 输入生日 → 四柱/大运/流年/神煞 的完整规格。

必含：
- **用户故事**（P1/P2 排序）
- **验收场景（Given/When/Then）**，至少 8 条，每条对应一个可执行命令
- 「不做什么」（明确排除项）
- 依赖的口径决策（引用 `docs/DECISIONS.md` 编号）

**必须先读懂的现有行为**（按真实实现写，不许写理想化规格）
- `src/index.js` 的 `cast()` 输入输出
- `src/core/pillars.js`（年柱立春分界、月柱节气换月、时柱五鼠遁）
- `src/core/yun.js`（起运、顺逆）
- `docs/DECISIONS.md` 的 D1–D11

**验收命令示例**（写进 spec 时必须可执行）
```bash
node bin/bazi.js --date "1993-05-12 02:00" --sex male --truesolar off --out json
# Then: pillars[0].gz == "壬申" 且 pillars[3].gz == "癸丑"
```

**红线**：禁用「应该/尽量/合理/友好/适当」这类不可判定的词。

**验收**：≥8 条 Given/When/Then，每条能指向一个真实命令。

---

## A2　spec-判据检索 + spec-解读生成

**角色**：需求分析师
**写作用域**：`docs/product/specs/spec-判据检索.md`、`docs/product/specs/spec-解读生成.md`
**只写文档，不许改 src/**

**要写什么**

**`spec-判据检索.md`** —— 逐步检索、去重、覆盖记录。

必含的关键语义（按现有真实实现）：
- 本命、每步大运、每个流年**分别检索**，不共用候选
- `matched`（完整匹配数）、`selected`（入选数）、`truncated`（是否截断）
- 覆盖记录**基于完整匹配集**，不是截断后的列表
- 领域保底：8 个领域各取最少 3 条

**`spec-解读生成.md`** —— 解读包 → 人话成品 → 七项验收。

必含：
- 解读包的六节结构
- **行级引用** `[key#行号]` 的格式与语义
- 七项验收各自的判定标准与阈值

**必须先读**
- `src/read/retrieve.js`（matched/selected/truncated 真实语义）
- `src/out/render-brief.js`（解读包六节）
- `tools/verify-interpretation.js`（七项检查的判定逻辑）
- `docs/SKILL-解读.md`（写作铁律）
- `docs/adr/0002`、`docs/adr/0003`

**验收**：两份 spec 合计 ≥10 条 Given/When/Then。

---

## A3　CI 扩展 + 提交钩子

**角色**：工程实现
**写作用域**：`tools/ci.sh`、`.githooks/commit-msg`
**不许动 src/**

**要做什么**

1. `tools/ci.sh` 从 **5 组扩到 7 组**：
   - **第 6 组「规格一致性」**：若 `docs/product/specs/` 下存在 spec，跑其中标注的验收命令；
     spec 未就绪则**打印「未就绪，跳过」并以非零退出？不** —— 优雅跳过但**打印明确原因**，不许假装通过
   - **第 7 组「版本一致性」**：`docs/CHANGELOG.md` 最新版本号与 `package.json`（若有）一致；无则跳过并说明

2. `.githooks/commit-msg`：约定式提交检查
   - 格式 `type(scope): subject`
   - type ∈ feat|fix|docs|refactor|test|chore|perf|build|ci
   - 允许 `Merge`/`Revert` 开头的自动提交

**关键要求**：新检查必须**真的能失败**。
实现后故意造一次失败（写一条不合规提交信息 / 临时让版本号不一致），确认被拦，然后还原。
在回报里说明你怎么验证的。

**验收**
```bash
bash tools/ci.sh        # 输出 7 组
echo "bad message" | .githooks/commit-msg /dev/stdin; echo $?   # 非零
```

---

## A4　发布脚本 + DoD + Git 工作流

**角色**：工程实现
**写作用域**：`tools/release.sh`、`docs/DoD.md`、`docs/git-workflow.md`
**不许动 src/、不许动 tools/ci.sh**

**要做什么**

1. **`tools/release.sh`**
   - 顺序：跑 `tools/ci.sh` → **不过就拒绝并退出非零** → 从 `docs/CHANGELOG.md` 取最新版本 →
     `git tag -a vX.Y.Z -m ...` → 提示推送命令
   - 已有同名 tag 时要报错并退出

2. **`docs/DoD.md`** —— Definition of Done 清单
   - 五类：功能 / 测试 / 文档 / 数据 / 发布
   - 每类若干条可勾选项
   - **核心规则：豁免必须在 commit message 里写 `DoD waivers:` 加理由**
   - 引用「静默豁免是坏味道」这条原则

3. **`docs/git-workflow.md`**
   - 分支策略（main + 短功能分支，做完即合）
   - 提交规范（约定式，给例子）
   - 何时打 tag（功能完成且 ci 全绿）
   - hook 安装：`git config core.hooksPath .githooks`

**验收**：`bash tools/release.sh` 在 ci 失败时拒绝；DoD 每条可勾选、有豁免说明。

---

## A5　健康自检脚本

**角色**：运维/可靠性
**写作用域**：`tools/healthcheck.sh`
**不许动 src/、tools/ci.sh**

**要做什么**

`tools/healthcheck.sh` —— 回答一个问题：**「现在这个工具还能正常用吗」**

必须覆盖：
1. **运行环境**：node 版本、必需文件存在（`bin/bazi.js`、`data/rules/09-*.json`、`src/index.js`）
2. **数据完整性**：969 条判据可加载、锚点齐备（`anchor.pdf_page` 非空）、manifest 一致
3. **排盘冒烟**：2 个已知命盘，四柱与预期**逐字一致**
   - `1993-05-12 02:00 male` → `癸酉 丁巳 癸巳 癸丑`
   - `1990-01-01 00:00 male` → `己巳 丙子 丙寅 戊子`
4. **解读链路冒烟**：`--out brief --compact` 与 `--out final --reading <已有稿件>` 产出非空
5. 明确输出 **PASS/FAIL** 与失败原因，退出码非零即失败

**红线**：**不许联网**，全部本地可跑。

**验收**：`bash tools/healthcheck.sh` 能跑出 PASS，退出码 0。

---

## A6　运维手册

**角色**：运维/可靠性
**写作用域**：`docs/runbooks/`
**不许动 src/、tools/**

**要做什么**

1. **`docs/runbooks/README.md`** —— 索引（每个手册管什么、什么时候看）
2. **`docs/runbooks/rollback.md`** —— 三类场景，各给可复制执行的命令：
   - 新版本跑不通 → 回退到上一个 tag
   - 数据被改坏 → `git show <ref>:data/rules/09-*.json > ...` 还原
   - 历史被误改 → 从 `git bundle` 恢复（本项目 2026-11-11 用过）
3. **`docs/runbooks/troubleshooting.md`** —— 至少 8 条，每条「症状 / 判断方法 / 处理命令」
   必须包含：缺 `--sex` 报错、真太阳时开关致时柱不同、解读包过大、验收第⑦项不成立、
   数据清单不符、CI 在别的机器上过期、`out/reading` 缺失导致 final 失败、`JP-` 前缀 key 未剥离
4. **`docs/runbooks/backup.md`** —— 什么该备份（判据库/解读稿/brief）、什么不该进 git（命例隐私）、
   `git bundle` 命令与**恢复验证步骤**

**最关键的一条**：**所有写进 runbook 的命令，你必须实跑一遍确认可用**，再写进文档。
没验证过的回滚脚本 = 没有回滚。每条命令后面标 `<!-- verified: YYYY-MM-DD -->`。

**验收**：每条命令都标了已验证；rollback 的 tag 回退路径实测通过。

---

## 汇总：6 个任务的写作用域

| 任务 | 写哪里 | 冲突风险 |
|---|---|---|
| A1 | `docs/product/specs/spec-排盘.md`、`README.md` | 与 A2 共享 README ← **A1 独占 README** |
| A2 | `docs/product/specs/spec-判据检索.md`、`spec-解读生成.md` | 无 |
| A3 | `tools/ci.sh`、`.githooks/commit-msg` | 无 |
| A4 | `tools/release.sh`、`docs/DoD.md`、`docs/git-workflow.md` | 无 |
| A5 | `tools/healthcheck.sh` | 无 |
| A6 | `docs/runbooks/` | 无 |

**唯一重叠**：A1 与 A2 都要碰 `docs/product/specs/`。规避：**README.md 由 A1 独占**，
A2 只在 README 已存在时补一行自己的索引（若不存在则不写）。

---

## Lead 的收尾清单（六个 agent 都交稿后）

```
1. bash tools/ci.sh                    ← 必须 PASS 7/7
2. bash tools/healthcheck.sh           ← 必须 PASS
3. bash tools/release.sh               ← 打第一个 tag v0.1.0
4. 抽查 3 条 runbook 命令实跑
5. 抽查 3 条 spec 的 Given/When/Then 是否真能对应命令
6. git push origin main --tags
7. 更新 docs/HANDOFF.md 的「待办三任务」→ 标为已完成
```

## 完成标准

```bash
bash tools/ci.sh          # PASS 7/7
bash tools/healthcheck.sh # PASS
ls docs/product/specs/    # README + 3 份 spec
ls docs/runbooks/         # README + rollback + troubleshooting + backup
ls .githooks/             # commit-msg
ls tools/                 # ci.sh release.sh healthcheck.sh
git tag -l                # v0.1.0
```

**并且**：随便问「这条需求怎么验收」能在 spec 里找到 Given/When/Then；
随便问「坏了怎么回滚」能在 runbook 里找到可复制执行的命令。
