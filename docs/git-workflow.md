# Git 工作流与变更检查层

> 面向 `bazi-offline` 这个**单人、离线、自用**的仓库。
> 目标不是流程好看，而是：**每次改动都有东西在拦；每个 tag 都对应一个当时全绿的版本。**
>
> 相关文件：
> - `tools/ci.sh` —— 7 组全量门禁
> - `tools/release.sh` —— 发布（全绿才打 tag）
> - `.githooks/` —— commit-msg / pre-commit / pre-push
> - `docs/DoD.md` —— Definition of Done 清单与豁免规则

---

## 1. 分支策略

只有 `main` 一条长期分支，单人直提，不走 PR。

| 场景 | 做法 |
|---|---|
| 小改动（文档、错别字） | 改 → `bash tools/ci.sh`（或至少让 pre-push 跑） → 约定式提交 |
| 中改动（加判据、改模块） | 先看 `docs/CONSTITUTION.md`；改代码 + 加测试；`bash tools/ci.sh` 全过再提交 |
| 大改动（改架构、换口径） | 先写 ADR（`docs/adr/`）与 spec 的验收场景，再动代码；分批提交，每批门禁全过 |
| 发布 | `bash tools/release.sh`（见 §5） |

原则：

- **一个提交一件事**。提交信息里的 body 写「改了什么 / 为什么 / 怎么验证」。
- **不把 WIP 提交进来**。半成品留在工作区或本地分支；`main` 上每个提交都应当能过门禁。
- **不直接 push 未验证的提交**。pre-push 会替你再跑一遍 7 组门禁。

---

## 2. 提交规范（Conventional Commits）

格式：

```
type(scope): subject

body（为什么改、改了什么、验收结果）
```

- `type` 取值：`feat | fix | docs | refactor | perf | test | build | ci | chore | style | revert`
- `scope` 可省；小写，允许 `a-z 0-9 _ . / -`（如 `fix(cli):`、`feat(data):`）
- **首行不超过 72 个字符**（中文按 1 个字符算），结尾不加 `。` 或 `.`
- 破坏性变更在 type/scope 后加 `!`：`feat!: 移除 --out report`
- 合并提交（`Merge ...`）不检查；`git revert` 生成的 `Revert "..."` 请改成 `revert: ...`

好 / 坏示例：

| 提交信息 | 判定 | 原因 |
|---|---|---|
| `fix(cli): --sex 缺失时报错，不再默认男命` | ✓ | type + scope + 说清改了什么 |
| `feat(ci): 加第 7 组版本一致性检查` | ✓ | 同上 |
| `docs: 交接文档补 task-15 验收口径` | ✓ | 文档类型明确 |
| `update stuff` | ✗ | 没有 type，且是空话 |
| `fix: 修了个问题` | ✗ | subject 是空话，三个月后查不回来 |
| `feat: 加功能。` | ✗ | 结尾有句号 |
| `feature(cli): 加参数` | ✗ | type 不在允许集合（是 `feat`） |

检查器：`node tools/check-commits.js`（范围 = 最新 `v*` tag..HEAD；无 tag 则全历史）。

### 豁免必须写明

确实要跳过某项检查（例如只改文档、没有可断言的代码路径），在提交 body 里写：

```
DoD waivers:
- DOD-T-02 关键路径断言：本次只改文档，无可断言路径，下次改解读层时补
```

`tools/check-dod.js` 会核对：只写 `DoD waivers:` 却没有条目、条目写成 `TODO / 无 / 略 / 待补`、
或理由短到看不出所以然 —— 一律 FAIL。**静默豁免是坏味道。**

---

## 3. 钩子：安装与行为

安装（一次性，clone 后做一遍）：

```bash
bash tools/install-hooks.sh          # 等价于 git config core.hooksPath .githooks
bash tools/install-hooks.sh --status # 看是否生效
bash tools/install-hooks.sh --uninstall
```

为什么用 `core.hooksPath` 而不是往 `.git/hooks/` 复制：钩子随仓库走版本管理，换机器一条命令恢复，
不会出现「`.git/hooks` 是旧版、仓库里是新版」的漂移。

| 钩子 | 什么时候跑 | 拦什么 | 耗时 |
|---|---|---|---|
| `.githooks/pre-commit` | `git commit` 前 | 命例数据 / `reports/` / `.env` / 私钥 / token 形态、冲突标记、`debugger`、`.only(`、单文件 >4MB 或合计 >8MB | 毫秒级 |
| `.githooks/commit-msg` | `git commit` 时 | 不合规的提交信息（见 §2） | 毫秒级 |
| `.githooks/pre-push` | `git push` 前 | 7 组全量门禁（`tools/ci.sh`） | 约 10–15 秒 |

临时绕过：

- `git commit --no-verify`：跳过 pre-commit + commit-msg。用之前先在提交信息里写 `DoD waivers:` 说明原因。
- `BAZI_SKIP_CI=1 git push`：跳过 pre-push 门禁。会打印跳过记录；**跳过不是通过**。

钩子被绕过不会改变远端 CI 的结果 —— `.github/workflows/ci.yml` 仍会跑 `bash tools/ci.sh`。

---

## 4. 门禁：7 组

`bash tools/ci.sh`，任何一组失败即非零退出。

| 组 | 检查 | 拦的是什么 |
|---|---|---|
| ① | 模块自测（28 个 `*.test.mjs`） | 改 A 破坏 B |
| ② | 离线三查（无网络 / 清单一致 / 无随机源） | 不小心引入联网或系统时间 |
| ③ | 解读成品验收（七项） | 术语外泄、引用不成立、雷同 |
| ④ | 数据完整性（969 条判据锚点/原文） | 判据录坏了 |
| ⑤ | 隐私（命例数据未被跟踪） | 出生信息再次入库 |
| ⑥ | 规格一致性（`specs/` 或 `docs/product/specs/`） | spec 里的验收命令指向不存在的入口，或场景内命令跑出非预期退出码 |
| ⑦ | 版本一致性（`ENGINE.version` ↔ CHANGELOG ↔ tag） | 发了版但没记录；tag 跑在版本号前面；tag 命名不合规 |

第 ⑥ / ⑦ 组的「跳过」语义：

- spec 层还没就绪（找不到 spec 文件）→ **打印原因后跳过**，结论行写「N/7 组通过，1 组跳过」。
  跳过不是 PASS；spec 就绪后本组自动开始检查。
- 版本声明或 `docs/CHANGELOG.md` 缺失 → 同样跳过并打印原因。
- 任何**不一致**都是 FAIL，不是跳过。

### 新增检查的规矩

> 一条检查如果从来没失败过，就不知道它是不是摆设。

新增或修改任何门禁检查，必须同时：

1. 在 `tools/verify-checks.sh` 里加一条**能失败的负向用例**（坏输入 → 期望非零退出）；
2. 跑 `bash tools/verify-checks.sh`，全部 `PASS`；
3. 在 `docs/DoD.md` 补一条对应条目（写清「怎么查」）。

`tools/verify-checks.sh` 会在临时目录里造样本，不碰仓库、不联网。

---

## 5. 发布：打 tag

```bash
bash tools/release.sh --version 1.0.1          # 演练：跑完 1–5 步，打印将要执行的 tag 命令
bash tools/release.sh --version 1.0.1 --publish # 真打 tag（全绿 + 干净工作区）
```

版本来源：`src/index.js` 的 `ENGINE.version`（项目版本声明的唯一出处）。
`docs/CHANGELOG.md` 必须有对应版本条目，否则第 ⑦ 组与 `release.sh` 都会拒绝。

tag 格式：`vX.Y.Z`，annotated tag，message 为 `release: vX.Y.Z`。
脚本**不 push**；打完 tag 由人执行 `git push origin vX.Y.Z`。

### 拒绝逻辑（release.sh 的 6 步）

| 步 | 检查 | 拒绝条件 |
|---|---|---|
| 1 | 版本号 | 不是 `X.Y.Z`；与 `ENGINE.version` 不一致；CHANGELOG 无条目；`vX.Y.Z` 已存在 |
| 2 | 工作区 | 有未提交改动（`--allow-dirty` 仅演练可用，且会大声警告） |
| 3 | 提交信息 | 范围内有不合规提交（`tools/check-commits.js`） |
| 4 | DoD | 五类结构不全、条目缺「怎么查」、`DoD waivers:` 没写理由（`tools/check-dod.js`） |
| 5 | 门禁 | `bash tools/ci.sh` 非零退出 |
| 6 | tag | 已存在 / `git tag` 失败 |

前置规则：`--publish` 与 `--skip-ci` 互斥（真实发布不许跳过门禁）。

拒绝时退出码为 1，并打印 `✗ 拒绝发布：<具体原因>`。

### 这套拒绝逻辑怎么验证

```bash
# 演练（工作区脏时加 --allow-dirty，会警告但不会打 tag）
bash tools/release.sh --allow-dirty --skip-ci --version 9.9.9   # 期望：拒绝（版本不一致）
bash tools/release.sh --allow-dirty --skip-ci --version 1.0.0   # 期望：演练通过（tag 未创建）

# tag 占用：造一个同名 tag → 应拒绝 → 删掉还原
git tag v1.0.0 && bash tools/release.sh --allow-dirty --skip-ci --version 1.0.0
git tag -d v1.0.0
```

验证完必须还原（删掉临时 tag），并复跑 `bash tools/ci.sh` 确认 7 组仍全过。

---

## 6. 离线约束

整套检查层不联网：

- 提交信息 / 版本 / DoD 检查只读本地文件与 `git log`；
- 规格一致性只跑 spec 里已有的本地命令；
- `release.sh` 只创建本地 tag，不 push；
- 没有「提交到远端后才检查」的环节。

---

## 7. 常见问题

| 症状 | 处理 |
|---|---|
| `git commit` 报提交信息格式错 | 按提示改首行；`git commit --amend` 重写；别 `--no-verify` 了事 |
| pre-commit 报命例数据被暂存 | `git restore --staged out/briefs out/reading`；它们已在 `.gitignore` |
| pre-push 卡在门禁 | 看 FAIL 组；本地修好再 push；确实要紧急推送用 `BAZI_SKIP_CI=1`（会留记录） |
| 第 ⑥ 组一直跳过 | `specs/`（或 `docs/product/specs/`）还没有 spec 文件；这是未就绪，不是通过 |
| 第 ⑦ 组报版本不一致 | 对 `src/index.js` 的 `ENGINE.version` 与 `docs/CHANGELOG.md` 的版本条目 |
| release.sh 拒绝但看不出原因 | 它会在 `✗ 拒绝发布：` 后给出具体一步；也可单独跑对应检查器 |
