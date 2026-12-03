# 备份：什么该备份、怎么备份、怎么确认备份能用

> 目标：任何一次「完了」都有一条能退回去的路。
> 本页所有命令 2026-11-11 实跑过，记录见 [README.md#命令验证记录2026-11-11](README.md#命令验证记录2026-11-11)。

---

## 一、备份什么

| 内容 | 在哪 | 怎么备 | 注意 |
|---|---|---|---|
| 代码 + 数据 + 文档（git 跟踪的一切） | `.git` | **git bundle**，单文件含全部历史与分支 | 只含**已提交**内容 |
| 未提交的改动 | 工作树 | 先提交，或 `git stash` | bundle 拿不到它们 |
| 命例产物（解读包、成品稿） | `out/briefs/`、`out/reading/` | `tar` 单独打包，放本地/加密盘 | **含出生年月日时，禁止进公共云** |
| 本机环境 | —— | 无需备份 | 零依赖，装个 Node 20+ 即可 |

> `out/briefs/` 与 `out/reading/` 被 `.gitignore` 排除，是**故意**的（隐私红线）。
> 所以「备份 = bundle + out 的 tar」两件事，缺一不可。

---

## 二、标准备份（一条命令一条命令执行）

```bash
cd "/Users/bigcor/Documents/常规杂项/bazi-offline"

# 0) 确认没有未提交改动；有输出就先提交或 stash（bundle 不含未提交内容）
git status --porcelain

# 1) 选目录：不要用 /tmp（重启即失），用家目录下的固定目录
BACKUP_DIR="$HOME/Backups/bazi-offline"
mkdir -p "$BACKUP_DIR"

# 2) 打包全部历史（所有分支、远端引用、HEAD）
BUNDLE="$BACKUP_DIR/bazi-offline-$(date +%Y%m%d-%H%M).bundle"
git bundle create "$BUNDLE" --all

# 3) 当场校验：必须看到 "The bundle records a complete history."
git bundle verify "$BUNDLE"
git bundle list-heads "$BUNDLE"

# 4) 留一份校验和，防文件损坏/传坏
shasum -a 256 "$BUNDLE" > "$BUNDLE.sha256"
shasum -a 256 -c "$BUNDLE.sha256"
```

预期输出（实测）：

```
The bundle records a complete history.
The bundle uses this hash algorithm: sha1
```

`git bundle verify` 与 `list-heads` **必须在仓库目录里跑**，否则报
`error: need a repository to verify a bundle`（实测过这个错）。

## 三、命例产物单独备份

```bash
cd "/Users/bigcor/Documents/常规杂项/bazi-offline"
BACKUP_DIR="$HOME/Backups/bazi-offline"
mkdir -p "$BACKUP_DIR"
tar -czf "$BACKUP_DIR/out-$(date +%Y%m%d).tgz" out
```

`out/` 里有命主出生信息。**这个 tar 包按隐私文件对待**：只放本机或加密盘，
不要上传公开仓库/公共网盘。若不需要历史成品，可以跳过这一步——引擎本身不依赖 `out/`。

---

## 四、验证备份真的能恢复（每次重要操作前 + 每季度一次）

备份不算数，**能克隆出来才算数**。全程在临时目录做，不碰正在用的仓库：

```bash
cd "/Users/bigcor/Documents/常规杂项/bazi-offline"
BUNDLE="$(ls -1t "$HOME/Backups/bazi-offline"/*.bundle | head -1)"
echo "使用备份：$BUNDLE"

TESTDIR="$(mktemp -d)"
git clone "$BUNDLE" "$TESTDIR/restore-test"
git -C "$TESTDIR/restore-test" rev-parse HEAD
git rev-parse HEAD
```

上面两行 HEAD **必须一致**（实测 bundle 与源仓库同为 `0ad7042…`，123 个跟踪文件）。
再验对象库与工作树：

```bash
git -C "$TESTDIR/restore-test" fsck --no-progress
git -C "$TESTDIR/restore-test" status --short
```

两行都应无输出。如果恢复出的仓库里已包含 `tools/healthcheck.sh`（提交之后打的包），再跑一次自检：

```bash
bash "$TESTDIR/restore-test/tools/healthcheck.sh" --quick
```

最后清理临时目录：

```bash
rm -rf "$TESTDIR"
```

---

## 五、保留策略与存放

- **至少两份**：本机一份 + 外置盘/私有备份一份。同一块盘上的两份不算两份。
- **保留最近 12 份**（约一年，按需调整）。清理**倒数第 13 份之前**的备份：

```bash
BACKUP_DIR="$HOME/Backups/bazi-offline"
ls -1t "$BACKUP_DIR"/*.bundle | tail -n +13 | while read -r f; do
  rm -f "$f" "$f.sha256"
done
```

- **bundle 是完整历史**（`--all`），所以只留最新一份也能恢复全仓库；多留几份是为了防「最新一份本身是坏改动」。
- 每次改完数据/打完 tag 顺手打一份；`docs/CHANGELOG.md` 有版本记录时尤其要打。

---

## 六、怎么知道备份坏了

| 症状 | 判断 | 处理 |
|---|---|---|
| `shasum -a 256 -c` 报 `FAILED` | 文件传输/磁盘损坏 | 换下一份 bundle；`ls -1t` 取次新 |
| `git bundle verify` 报 `need a repository` | 不在仓库目录 | `cd` 回仓库再跑 |
| `git bundle verify` 报 `not a git bundle` | 文件本身不是 bundle / 被截断 | 重新 `git bundle create` |
| `git clone` 报 `remote HEAD refers to nonexistent ref` | bundle 用了单分支且 HEAD 不在其中 | 用 `--all` 重打（本手册默认就是 `--all`） |
| clone 出来缺文件 | 忘了提交就打包 | `git status --porcelain` 确认干净后重打 |

---

## 七、恢复

备份只解决「有没有」。怎么从 bundle 装回去、怎么只捞一个文件，
见 [restore.md](restore.md)；要退版本见 [rollback.md](rollback.md)。
