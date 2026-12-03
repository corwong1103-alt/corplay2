# 恢复：从备份、从远端、从历史里把东西拿回来

> 目标：把「丢了」变成「拿回来」。
> 本页所有命令 2026-11-11 实跑过（恢复类操作在 `mktemp -d` 临时目录与临时克隆里演练），
> 记录见 [README.md#命令验证记录2026-11-11](README.md#命令验证记录2026-11-11)。

**通用顺序：先确认丢的是什么 → 先备份现状 → 在临时目录演练 → 再动真仓库 → 恢复后复验。**

---

## A. 整个仓库没了 / 目录损坏

### 症状

- 目录被误删、移动到别处、或 `.git` 坏到 `git fsck` 报错；
- `git status` 报 `not a git repository`。

### 判断

```bash
ls -la "/Users/bigcor/Documents/常规杂项/bazi-offline"
ls -lh "$HOME/Backups/bazi-offline/"
```

确认有没有 bundle、最新一份是什么时候的。

### 处理：从 bundle 恢复

```bash
cd "/Users/bigcor/Documents/常规杂项"

# 取最新一份 bundle（也可手动指定某一份）
BUNDLE="$(ls -1t "$HOME/Backups/bazi-offline"/*.bundle | head -1)"
echo "使用备份：$BUNDLE"

git clone "$BUNDLE" bazi-offline-restored
cd bazi-offline-restored
git rev-parse HEAD
git fsck --no-progress
git status --short
```

`fsck` 与 `status` 应无输出。然后**原位替换**（旧目录先改名留证，不直接删）：

```bash
cd "/Users/bigcor/Documents/常规杂项"
mv bazi-offline "bazi-offline.broken-$(date +%Y%m%d)"
mv bazi-offline-restored bazi-offline
cd bazi-offline
git status --short
```

> 从 bundle 克隆出来的仓库，`origin` 指向的是**那个 bundle 文件**，不是 GitHub。
> 要恢复与远端的关系，见下面「E. 恢复后」。

### 验证

```bash
cd "/Users/bigcor/Documents/常规杂项/bazi-offline"
bash tools/healthcheck.sh --quick
```

18 项（`--quick` 跳过模块自测）逐项通过。若恢复出的版本早于 `tools/healthcheck.sh`，
改用 `bash tools/ci.sh`，或按 `README.md` §7 的三条命令验。

---

## B. 本机全丢，但 GitHub 还在

### 判断

```bash
git ls-remote --heads https://github.com/corwong1103-alt/bazi-offline.git
```

能列出 `refs/heads/main` 说明远端可达（实测输出 `c1a7ace… refs/heads/main`，随仓库推进变化）。

### 处理

```bash
cd "/Users/bigcor/Documents/常规杂项"
git clone https://github.com/corwong1103-alt/bazi-offline.git bazi-offline-restored
cd bazi-offline-restored
git log --oneline -1
git fsck --no-progress
```

联网克隆实测通过（HEAD 为当时远端最新）。之后同样按 A 的「原位替换」换回正式目录。

> 远端是**公开仓库**，只有已提交内容；`out/` 命例产物不在里面。
> 那些只能从本机 `out-YYYYMMDD.tgz` 备份恢复（见 [backup.md](backup.md)）。

---

## C. 只坏了一个文件（未提交）

### 症状

- `node tools/verify-offline.js` 报 `哈希不符`；
- `node tools/healthcheck.sh` 报「data 下有 JSON 无法解析」；
- 手工编辑把 JSON 改坏了，但还没提交。

### 判断

```bash
cd "/Users/bigcor/Documents/常规杂项/bazi-offline"
git status --short -- "data/rules/09-朱鹊桥-解释判据.json"
git diff -- "data/rules/09-朱鹊桥-解释判据.json"
```

### 处理

```bash
git checkout HEAD -- "data/rules/09-朱鹊桥-解释判据.json"
git status --short -- "data/rules/09-朱鹊桥-解释判据.json"
```

`git status` 应无输出。等价写法（索引与工作树一起恢复，实测同样有效）：

```bash
git restore --source=HEAD --staged --worktree -- "data/rules/09-朱鹊桥-解释判据.json"
```

### 验证

```bash
shasum -a 256 "data/rules/09-朱鹊桥-解释判据.json"
grep -F "  data/rules/09-朱鹊桥-解释判据.json" data/manifest.sha256
node tools/verify-offline.js
```

两行 sha256 必须相同（实测 `5e849cb7…`），`verify-offline` 应 PASS 3/3。

---

## D. 文件被误删，而且删除已经提交

### 症状

`ls` 找不到文件，`git status` 却是干净的——说明删除进了历史。

### 判断

```bash
cd "/Users/bigcor/Documents/常规杂项/bazi-offline"
git log --oneline -5 -- "data/rules/09-朱鹊桥-解释判据.json"
```

找到写着删除/误删的那条提交（实测会看到 `chore: 误删判据库` 这样的记录）。

### 处理

从**删除提交的父提交**里取回，再提交一次恢复：

```bash
# 用删除提交的父提交取回文件（HEAD 就是删除提交时）
git checkout HEAD^ -- "data/rules/09-朱鹊桥-解释判据.json"
git status --short
git commit -m "fix(data): 恢复判据库"
```

如果不是删在 HEAD，把 `HEAD^` 换成 `git log` 里删除提交的前一个提交哈希。

### 验证

```bash
node -e 'const d=JSON.parse(require("fs").readFileSync("data/rules/09-朱鹊桥-解释判据.json","utf8"));const r=d.records;const miss=r.filter(x=>{const a=x.anchor||{};return !a.source_id||a.pdf_page==null||a.book_page==null||a.seq_on_pdf_page==null||!a.quote_sha1});console.log("records",r.length,"missing_anchor",miss.length)'
node tools/verify-offline.js
```

预期 `records 969 missing_anchor 0`，随后 PASS 3/3。

---

## E. 恢复后：把 origin 接回 GitHub

从 bundle 恢复的仓库，`origin` 是本地 bundle 路径，`git fetch/push` 会指向错地方。

```bash
cd "/Users/bigcor/Documents/常规杂项/bazi-offline"
git remote -v
git remote set-url origin https://github.com/corwong1103-alt/bazi-offline.git
git remote -v
git fetch origin
git log --oneline -1 origin/main
```

`git remote -v` 应显示 `fetch`/`push` 都是 GitHub 地址；`fetch` 后能看到远端最新提交。

> 若只是想看历史、不想接远端，可以跳过本节；但**不要**在 `origin` 还指向 bundle 时执行
> `git push`（会失败或推错地方）。

---

## F. 只想看某个历史版本（不替换当前文件）

```bash
cd "/Users/bigcor/Documents/常规杂项/bazi-offline"
git log --oneline --all -- "data/rules/09-朱鹊桥-解释判据.json"
git show 3b6fa7e:"data/rules/09-朱鹊桥-解释判据.json" > /tmp/09-3b6fa7e.json
node -e 'const d=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));console.log("records",d.records.length)' /tmp/09-3b6fa7e.json
```

实测：`3b6fa7e` 版本为 969 条、可正常解析，sha256 与当前版本不同（历史版本，属正常）。

---

## G. 恢复后必做

```bash
cd "/Users/bigcor/Documents/常规杂项/bazi-offline"
bash tools/healthcheck.sh
bash tools/ci.sh
```

两个都过，才算恢复完成。若 `healthcheck` 有 ✗，按 [troubleshooting.md](troubleshooting.md) 对应条目处理。
