# 回滚：新版本跑不通、数据被改坏、历史被误改

> 目标：用最小代价退回到「上次还能用」的状态，并且退得回来。
> 本页所有命令 2026-11-11 实跑过（破坏性命令在临时克隆/本地 bare 仓库验证），
> 记录见 [README.md#命令验证记录2026-11-11](README.md#命令验证记录2026-11-11)。

**先记住两条：**

1. **已推送的历史用 `revert`，不要用 `reset`。** `reset` 改写历史，会把别人（或另一台机器）搞乱。
2. **任何 `reset --hard` / `clean -fd` / `gc --prune` 之前，先 `git branch` 钉住当前 HEAD，再打一份 bundle。**

---

## 0. 先判断该走哪条路

```bash
cd "/Users/bigcor/Documents/常规杂项/bazi-offline"
bash tools/healthcheck.sh          # 哪里坏了
git log --oneline -10              # 最近改了什么
git status --short                 # 改动提交了没有
git remote -v                      # 推没推
git log --oneline -3 origin/main   # 远端到哪了
```

| 情况 | 走哪节 |
|---|---|
| 改动还没提交 | [A](#a-未提交的改动坏了) |
| 已提交、没推送 | [B](#b-已提交未推送) |
| 已提交、已推送 | [C](#c-已提交已推送用-revert) |
| 只是数据文件内容坏了 | [D](#d-数据被改坏代码没问题) |
| 历史被 rebase/amend/filter-branch 改坏 | [E](#e-历史被误改) |
| 本地与远端分叉 | [F](#f-本地与远端分叉) |
| 要重新做一次隐私历史清理 | [G](#g-重写历史清理隐私文件) |

---

## A. 未提交的改动坏了

### 判断

```bash
git status --short
git diff            # 看具体改了什么
```

### 处理：先暂存（可后悔）

```bash
git stash push -u -m "wip-$(date +%Y%m%d-%H%M)"
git status --short
git stash list
```

`git status` 应干净。要拿回来：

```bash
git stash pop
```

### 处理：确认不要了，直接丢弃

```bash
git restore .          # 已跟踪文件回到 HEAD
git clean -nd          # 先看会被删的未跟踪文件
git clean -fd          # 确认后再删
```

> ⚠ `git clean -fd` **不会**删被 `.gitignore` 忽略的 `out/`（实测保留），
> 但 `git clean -fdx` **会连 `out/briefs`、`out/reading` 的命例数据一起删**。不要用 `-x`。

### 验证

```bash
bash tools/healthcheck.sh --quick
```

---

## B. 已提交、未推送

### 判断

```bash
git log --oneline -5
git status -sb        # 若显示 "ahead of 'origin/main' by N commits"，说明还没推
```

### 处理

先钉一个救援分支（这一步让任何操作都可后悔），再退：

```bash
git switch -c "rescue/$(date +%Y%m%d-%H%M)"
GOOD=$(git rev-parse HEAD~1)      # ← 换成确认要回到的提交：git log 里那一串
git reset --hard "$GOOD"
git log --oneline -1
```

### 后悔了

```bash
git reflog -5
git reset --hard HEAD@{1}         # 回到 reset 之前
```

`HEAD@{1}` 就是上一步操作前的状态；reflog 里每一步都有记录（实测有效）。

### 验证

```bash
bash tools/healthcheck.sh
bash tools/ci.sh
```

---

## C. 已提交、已推送（用 revert）

已推送的提交不要 `reset`，用 `revert` 生成一个反向提交，历史可追溯、别人不受影响。

### 判断

```bash
git log --oneline -5
git log --oneline -3 origin/main    # 坏提交已经在 origin/main 里
```

### 处理

```bash
BAD=$(git rev-parse HEAD)           # ← 换成要撤回的提交
git revert --no-edit "$BAD"
git log --oneline -3
git push origin main
```

实测：revert 后坏文件被删除，推送后远端 HEAD 为 `Revert "…"`，且不再包含坏文件。
若 revert 冲突：`git revert --abort` 回到操作前，再手工处理。

### 验证

```bash
bash tools/healthcheck.sh
bash tools/ci.sh
```

---

## D. 数据被改坏（代码没问题）

只恢复文件、不动代码，见 [restore.md](restore.md) 的 C / D 节：

```bash
git checkout HEAD -- "data/rules/09-朱鹊桥-解释判据.json"
node tools/verify-offline.js
```

如果是**有意的数据更新**（加了判据），清单会报 `哈希不符`，确认改动无误后重算清单：

```bash
node tools/verify-offline.js --write   # 重写 data/manifest.sha256
node tools/verify-offline.js           # 复跑应 PASS 3/3
```

---

## E. 历史被误改

场景：`git commit --amend`、`git rebase`、`git filter-branch` 之后发现退不回去了；
或者 HEAD 指向了错误的提交。

### 判断

```bash
git reflog -10                                     # 每一步 HEAD 移动都有记录
git for-each-ref --format='%(refname)' refs/original   # filter-branch 留下的旧 ref
git rev-parse --short HEAD
```

### 处理：用 reflog 退回

```bash
git branch "rescue/$(date +%Y%m%d-%H%M)" HEAD   # 先钉住现状
git reset --hard HEAD@{1}
git log --oneline -1
```

### 处理：用重写前钉的分支退回

重写前若按纪律钉过 `backup/pre-rewrite`：

```bash
git branch "rescue/$(date +%Y%m%d-%H%M)" HEAD
git reset --hard backup/pre-rewrite
git log --oneline -1
```

实测：`filter-branch` 把 26 个提交全部重写后，`git reset --hard backup/pre-rewrite` 仍能完整退回。

### 已经强推到远端

```bash
git fetch origin
git log --oneline --left-right main...origin/main   # < 本地独有，> 远端独有
git push --force-with-lease origin main
```

- `--force-with-lease` 会在远端已被别人更新时**拒绝**（实测报
  `! [rejected] main -> main (stale info)`），比 `--force` 安全；被拒就先 `git fetch`，确认后再推。
- 强推会改写远端历史；另一台机器上的旧克隆需要重新 `git clone`（或 `git fetch` 后 `git reset --hard origin/main`）。

### 清理重写残留（确认不再需要旧历史之后！）

```bash
# 先备份：这一步之后旧提交不可恢复
BUNDLE="$HOME/Backups/bazi-offline/pre-cleanup-$(date +%Y%m%d-%H%M).bundle"
git bundle create "$BUNDLE" --all
git bundle verify "$BUNDLE"

git for-each-ref --format='%(refname)' refs/original | xargs -n 1 git update-ref -d
git reflog expire --expire=now --all
git gc --prune=now
git fsck --no-progress
```

实测：清理后 `refs/original` 为空、`fsck` 无错误、旧隐私提交不再可达。

---

## F. 本地与远端分叉

### 判断

```bash
git fetch origin
git log --oneline --left-right main...origin/main
```

`<` 是本地独有，`>` 是远端独有。两边都有 = 分叉。

### 处理：把本地提交重放到远端之上

```bash
git rebase origin/main
git log --oneline -3
```

实测：本地 1 个提交被重放到远端最新之后。冲突时 `git rebase --abort` 可完整退回。

> 若本地提交不要了：`git reset --hard origin/main`（会丢本地提交，先 `git branch rescue/...` 钉住）。

---

## G. 重写历史清理隐私文件

> 这是 **2026-11-11 真实发生过的事**：命主出生信息被推到 GitHub，
> 用 `git filter-branch --index-filter` 清掉历史后强推，远端全历史命中 0，`.git` 4.5M → 1.1M。
> 教训：那次的备份放在 `/tmp/git-backup/`，重启即失；**备份必须放持久目录**。

**不要在生产目录直接做。** 先备份、先演练：

```bash
cd "/Users/bigcor/Documents/常规杂项/bazi-offline"

# 1) 备份 + 钉 ref
BUNDLE="$HOME/Backups/bazi-offline/pre-rewrite-$(date +%Y%m%d-%H%M).bundle"
git bundle create "$BUNDLE" --all
git bundle verify "$BUNDLE"
git branch backup/pre-rewrite HEAD

# 2) 在临时克隆里演练，确认清得掉
TESTDIR="$(mktemp -d)"
git clone "$BUNDLE" "$TESTDIR/drill"
cd "$TESTDIR/drill"
FILTER_BRANCH_SQUELCH_WARNING=1 git filter-branch --force --index-filter \
  'git rm -r --cached --ignore-unmatch out/briefs out/reading' \
  --prune-empty -- --all
git log --all --oneline -- out/briefs out/reading   # 应为空
```

确认无误后，回生产目录执行同样的 `filter-branch`，再按 [E](#e-历史被误改) 的清理 + 强推步骤收尾：

```bash
cd "/Users/bigcor/Documents/常规杂项/bazi-offline"
git log --all --oneline -- out/briefs out/reading
git push --force-with-lease origin main
```

> `filter-branch` 已被 git 官方标记为弃用，新项目建议 `git filter-repo`；
> 本项目只有这一处历史案例，沿用已验证过的 `filter-branch` 写法，避免引入新工具。

---

## H. 回滚后必做

```bash
cd "/Users/bigcor/Documents/常规杂项/bazi-offline"
bash tools/healthcheck.sh
bash tools/ci.sh
git status --short
```

- `healthcheck` 18 项全 ✓、`ci.sh` 全绿，才算回滚完成；
- 有命例成品在 `out/reading/` 时，`ci.sh` 会顺带跑七项验收；
- 回滚原因与影响写进 `docs/CHANGELOG.md`，下次才知道这条门禁该不该加。
