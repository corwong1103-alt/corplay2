# 运维手册（runbooks）

> **L4 运行恢复层。** 只回答三个问题：
> 现在这套工具还能用吗 / 坏了怎么退回去 / 备份靠不靠得住。
>
> 每条命令都在 2026-11-11 实跑过（node v26.0.0、git 2.50.1、macOS arm64），
> 验证记录见文末。**没实跑过的命令，不写进本目录。**

---

## 从哪开始

```bash
cd "/Users/bigcor/Documents/常规杂项/bazi-offline"
bash tools/healthcheck.sh
```

`tools/healthcheck.sh` 是**人工安全网，不属于 CI 门禁**：CI 拦「这次改动有没有破坏东西」，
它答「三个月后这台机器上它还好不好用」。全量 18 项、约 10 秒；`--quick` 跳过 28 个模块自测，约 3 秒。
退出码 `0` = 健康，`1` = 有问题，`2` = 用法错误。

> 工作树完全干净时 18 项全 ✓；有未提交改动会多一行「! 工作树有 N 项未提交改动」——
> 那是提醒，不计失败（通过项会相应变成 17）。

## 按症状找手册

| 你遇到的情况 | 打开 | 典型症状 |
|---|---|---|
| 不确定工具还能不能跑 | 本页 → `tools/healthcheck.sh` | —— |
| 排盘/测试/数据报错，想找原因 | [troubleshooting.md](troubleshooting.md) | 命令报错、清单哈希不符、测试红了 |
| 最近的改动把东西搞坏了，要退版本 | [rollback.md](rollback.md) | 改完跑不通、行为回归 |
| 仓库没了、文件误删、历史被改 | [restore.md](restore.md) | clone 失败、文件不见了、HEAD 不对 |
| 要备份 / 要确认备份能用 | [backup.md](backup.md) | 换机器、重要操作前、季度演练 |

## 判断流程

```
工具还能用吗？
└─ bash tools/healthcheck.sh
   ├─ 全绿 ──────────────→ 没事，回去干活
   └─ 有 ✗
      ├─ 是「数据/文件」类 ──→ restore.md（先备份再动手）
      ├─ 是「代码/测试」类 ──→ rollback.md
      └─ 原因不明 ─────────→ troubleshooting.md
```

## 五条通用纪律

1. **破坏性操作前，先打一份 bundle。** 见 [backup.md](backup.md)。2026-11-11 那次历史重写，
   备份放在 `/tmp/git-backup/`——机器一重启就没了，事后无法回退验证。
2. **动 git 历史前，先钉住当前 HEAD：** `git branch backup/pre-rewrite HEAD`。
   有了这个分支，任何重写都能一条 `git reset --hard` 退回来。
3. **演练在临时目录做。** `TESTDIR="$(mktemp -d)"`，别在生产目录里试回滚。
4. **恢复/回滚后必须复验：** `bash tools/healthcheck.sh` 与 `bash tools/ci.sh` 都要过。
5. **隐私红线：** `out/briefs/`、`out/reading/` 含出生年月日时，不进 git、不进公共云；
   `git clean -x` 会连它们一起删掉（`-f` 不会）。

---

## 命令验证记录（2026-11-11）

环境：`node v26.0.0`、`git 2.50.1 (Apple Git-155)`、macOS arm64，
工作目录 `/Users/bigcor/Documents/常规杂项/bazi-offline`。
破坏性命令（回滚、强推、gc、清理）全部在本仓库的**临时克隆**或**本地 bare 仓库**里执行，
未改动真实仓库历史；`git clone https://github.com/...` 为真实联网执行。

### backup.md

| 命令 | 结果 |
|---|---|
| `git bundle create "$BUNDLE" --all` | ✓ 生成 1.0 MB bundle |
| `git bundle verify "$BUNDLE"` | ✓ `The bundle records a complete history.` |
| `git bundle list-heads "$BUNDLE"` | ✓ 列出 main / origin/main / HEAD |
| `shasum -a 256 "$BUNDLE" > "$BUNDLE.sha256"` + `shasum -a 256 -c` | ✓ `<文件>: OK` |
| `git status --porcelain` | ✓ 干净时无输出 |
| `tar -czf "$BACKUP_DIR/out-$(date +%Y%m%d).tgz" out` | ✓ 打包成功（含 out/briefs） |
| `git clone "$BUNDLE" restore-test` + `rev-parse HEAD` 对比 | ✓ 两边 HEAD 一致，123 个跟踪文件 |
| `ls -1t "$BACKUP_DIR"/*.bundle \| head -1` | ✓ 取到最新一份 |
| 保留策略 `ls -1t ... \| tail -n +2 \| while read f; do rm -f "$f" "$f.sha256"; done` | ✓ 文件数按预期减少 |

### restore.md

| 命令 | 结果 |
|---|---|
| `git clone "$BUNDLE" bazi-offline-restored` | ✓ 克隆成功 |
| `git clone https://github.com/corwong1103-alt/bazi-offline.git` | ✓ 联网克隆成功（HEAD `0ad7042`） |
| `git -C ... fsck --no-progress` / `git status --short` | ✓ 无输出、无错误 |
| bundle clone 后 `git remote set-url origin <GitHub>` + `git fetch origin` | ✓ origin 改指 GitHub，fetch 成功 |
| `git checkout HEAD -- "data/rules/09-朱鹊桥-解释判据.json"` | ✓ 工作树恢复，`git status` 干净 |
| `git restore --source=HEAD --staged --worktree -- <path>` | ✓ 索引+工作树一起恢复 |
| 已提交的误删：`git log --oneline -5 -- <path>` + `git checkout HEAD^ -- <path>` | ✓ 取回 1.4 MB 判据库，哈希与清单一致 |
| `git show 3b6fa7e:"data/rules/09-朱鹊桥-解释判据.json" > /tmp/09-old.json` | ✓ 969 条可解析 |
| `shasum -a 256 <path>` 与 `data/manifest.sha256` 对照 | ✓ 两值一致（`5e849cb7…`） |
| 恢复演练后 `bash tools/healthcheck.sh --quick` | ✓ 在恢复目录里也通过 |
| 目录替换 `mv bazi-offline bazi-offline.broken-$(date +%Y%m%d)` 等 | ✓ 临时目录模拟通过 |

### rollback.md

| 命令 | 结果 |
|---|---|
| `git stash push -u -m "..."` / `git stash list` / `git stash pop` | ✓ 暂存并取回未提交改动 |
| `git restore .` / `git clean -nd` / `git clean -fd` | ✓ dry-run 只列不删；`-fd` 保留被忽略的 `out/` |
| `git switch -c "rescue/$(date +%Y%m%d-%H%M)"` | ✓ 建救援分支 |
| `git reset --hard "$GOOD"` + `git reflog -5` + `git reset --hard HEAD@{1}` | ✓ 退回后可用 reflog 反悔 |
| `git revert --no-edit "$BAD"` | ✓ 生成反向提交，坏文件删除 |
| revert 后 `git push origin main`（本地 bare remote） | ✓ 推送成功，远端 HEAD 不再含坏文件 |
| `git branch backup/pre-rewrite HEAD` + `git reset --hard backup/pre-rewrite` | ✓ 重写后可退回 |
| `FILTER_BRANCH_SQUELCH_WARNING=1 git filter-branch --force --index-filter ... -- --all` | ✓ 语法与行为验证（26 个提交重写） |
| `git for-each-ref --format='%(refname)' refs/original \| xargs -n 1 git update-ref -d` | ✓ 清空 refs/original |
| `git reflog expire --expire=now --all` + `git gc --prune=now` | ✓ 回收后 `fsck` 无错误 |
| `git fetch origin` + `git log --oneline --left-right main...origin/main` | ✓ 正确显示 `<` 本地 / `>` 远端 |
| `git rebase origin/main` | ✓ 本地提交重放到远端之上 |
| `git push --force-with-lease origin main`（本地 bare） | ✓ 成功；远端已变时被拒：`! [rejected] ... (stale info)` |
| `git push --dry-run origin main` | ✓ 只试不推 |

### troubleshooting.md

| 命令 | 结果 |
|---|---|
| `command -v node` / `node --version` / `git --version` | ✓ 定位运行时 |
| `node bin/bazi.js --date "1990-01-01 00:00"`（缺 `--sex`） | ✓ 退出 2，提示 `--sex 必填` |
| `node bin/bazi.js --date "..." --sex male --out json` | ✓ 正常出盘 |
| `node tests/run.js` / `--source wz` / `--file tests/edge.json` | ✓ 18/20（已知 D3）/ 20/20 / 33/33 |
| `for f in $(find src bin -name '*.test.mjs' \| sort); do node "$f" \|\| echo "FAIL $f"; done` | ✓ 28 个全过、无 FAIL |
| `node tools/verify-offline.js` | ✓ PASS 3/3 |
| `node tools/verify-offline.js --write`（临时克隆） | ✓ 重写清单后 PASS |
| 破坏数据后 `node tools/verify-offline.js` | ✓ FAIL，报 `哈希不符` |
| `git checkout HEAD -- <坏文件>` 后复跑 | ✓ 恢复 PASS |
| `node tools/verify-interpretation.js out/reading/*.md --briefs out/briefs` | ✓ PASS（2 份成品、七项全过） |
| `node bin/bazi.js ... --caliber zhuqiao --out brief --compact > /tmp/brief.md` | ✓ 179523 字节 |
| `node -e '<判据统计>'` | ✓ `records 969 missing_anchor 0` |
| `node -e '<坏 JSON 定位>'` | ✓ 无输出（全部可解析） |
| `git ls-files \| grep -E '^out/(briefs\|reading)/'` | ✓ 无输出（未被跟踪） |
| `git rm -r --cached --ignore-unmatch out/briefs out/reading`（临时克隆） | ✓ 停止跟踪、磁盘文件保留 |
| `git check-ignore -v out/briefs/x.md` | ✓ 命中 `.gitignore:9` |
| `git grep -nI -E '^(<{7}\|={7}\|>{7})( \|$)'` | ✓ 无冲突标记（退出 1） |
| `git fsck --no-progress` | ✓ 无错误 |
| `git count-objects -vH` | ✓ 输出对象数与体积 |
| `chmod +x tools/*.sh` | ✓ 生效 |

> 说明：`push` / `--force-with-lease` / `revert` 类命令用**本地 bare 仓库**模拟远端验证
> （`git clone --bare . remote.git`），没有向 GitHub 实际推送或强推——验证文档不应改线上历史。
> 联网部分只做了只读的 `git ls-remote` 与 `git clone`。

---

## 目录约定

- 本目录只放**运维**文档；口径决策见 `docs/DECISIONS.md`，工程规则见 `docs/CONSTITUTION.md`。
- 手册按「症状 → 判断方法 → 处理命令 → 验证」组织，命令均可直接复制执行。
- 新增命令必须实跑后再写，并在上面的验证记录里补一行。
