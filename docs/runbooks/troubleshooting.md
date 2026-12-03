# 排障：症状 → 判断方法 → 处理命令

> 目标：把「它坏了」变成「我知道哪里坏了、下一步执行什么」。
> 每条命令 2026-11-11 实跑过，记录见 [README.md#命令验证记录2026-11-11](README.md#命令验证记录2026-11-11)。

**统一入口：**

```bash
cd "/Users/bigcor/Documents/常规杂项/bazi-offline"
bash tools/healthcheck.sh
```

输出分六组 18 项：① 运行环境 ② 仓库完整性 ③ 数据完整性 ④ 代码自测 ⑤ 端到端冒烟 ⑥ 备份与恢复。
每个 ✗ 都会带一行处理提示；按下面的症状表对号入座。

| 症状 | 跳转 |
|---|---|
| `command not found: node` | [1](#1-找不到-node--版本过低) |
| 参数错误、`--sex 必填` | [2](#2-cli-参数错误) |
| 排出来的盘和预期不一致 | [3](#3-排盘结果与预期不一致) |
| 黄金集「18/20」 | [4](#4-黄金集默认-1820不是故障) |
| 模块自测红了 | [5](#5-模块自测失败) |
| 离线三查 / 清单哈希不符 | [6](#6-离线三查清单哈希不符) |
| JSON 解析失败、判据条数不对 | [7](#7-json-坏了--判据异常) |
| 解读包生成失败或为空 | [8](#8-解读包生成失败或为空) |
| 成品验收 FAIL | [9](#9-成品验收-fail) |
| 命例文件被 git 跟踪 | [10](#10-命例文件被提交隐私) |
| `git fsck` 报错 / `.git` 异常 | [11](#11-仓库对象损坏) |
| 文件里有 `<<<<<<<` | [12](#12-合并冲突标记) |
| 脚本 Permission denied | [13](#13-脚本不可执行) |
| 恢复后 origin 指向 bundle | [14](#14-恢复后-origin-不对) |

---

## 1. 找不到 node / 版本过低

### 症状

`node: command not found`；或 `node --version` 低于 18；healthcheck 第 1 组 ✗。

### 判断

```bash
command -v node
node --version
```

### 处理

本项目**零运行时依赖**，不需要 npm install。装 Node.js 20+（验收环境 v26），重开终端即可：

```bash
node --version
node bin/bazi.js --date "1990-01-01 00:00" --sex male --out text | head -5
```

---

## 2. CLI 参数错误

### 症状

```
参数错误：--sex 必填（male / female）。性别决定大运顺逆，不能默认。
```

或 `--out` 值不认识、日期格式不对。

### 判断

```bash
node bin/bazi.js --help
```

**以 `--help` 为准**：README §1 的示例省略了 `--sex`，引擎现在要求必填（实测缺省会退出 2）。

### 处理

```bash
node bin/bazi.js --date "1990-01-01 00:00" --sex male --out text
```

农历：`--date "lunar:2023-02-25:leap 16:28" --sex female --lng 103.85`。

---

## 3. 排盘结果与预期不一致

### 症状

和问真站点/旧报告对不上，差几分钟或差一天。

### 判断

```bash
node bin/bazi.js --date "1990-01-01 00:00" --sex male --compare --out text
```

`--compare` 并列 `lunar-js` 与 `wz` 两种节气源，并列出差异（实测本例「无差异」）。
已知口径差：`lunar-js` 的 2024 立春是 16:27:07，站点是 16:26:53，即 **D3 的 14 秒差**。

### 处理

- 与站点对齐：加 `--jieqi-source wz`；
- 真太阳时：默认 **off**（自审 P1-2 后改为显式开启），需要时 `--truesolar on`；
- 早晚子时：`--late-zi on`。

```bash
node bin/bazi.js --date "2024-02-04 16:26" --sex male --jieqi-source wz --out text
```

口径定义见 `docs/DECISIONS.md`（D1–D11）。

---

## 4. 黄金集默认「18/20」（不是故障）

### 症状

`node tests/run.js` 输出 `18/20 用例通过`。

### 判断

```bash
node tests/run.js
node tests/run.js --source wz
```

默认口径固定 18/20（失败的是 T0005 / T0010，属 D3 已知 14 秒口径差）；`wz` 口径应 20/20。

### 处理

无需处理。判断「引擎有没有坏」看 `--source wz`：

```bash
node tests/run.js --source wz
```

不是 20/20 才是问题 → 走 [6](#6-离线三查清单哈希不符) 或 [5](#5-模块自测失败)。

---

## 5. 模块自测失败

### 症状

healthcheck 第 4 组报「模块自测 N/M 失败」，或 `ci.sh` 第 1 组红。

### 判断

```bash
for f in $(find src bin -name '*.test.mjs' | sort); do node "$f" || echo "FAIL $f"; done
```

实测 28 个全过、无 FAIL 输出。定位到具体文件后单独跑，看断言信息：

```bash
node src/core/relations.test.mjs
```

### 处理

- 先看是不是自己的改动引起：`git diff` / `git log --oneline -5`；
- 改坏了：按 [rollback.md](rollback.md) A / B 退回；
- 是测试期望过时：改测试（并在 `docs/EVIDENCE.md` 留证据）。

---

## 6. 离线三查/清单哈希不符

### 症状

```
[2/3] 数据清单（data/manifest.sha256）  FAIL  22 个数据文件 / 清单 22 条，1 处问题
        ✗ data/manifest.sha256:-  哈希不符
```

### 判断

```bash
node tools/verify-offline.js
git status --short
git diff --stat
```

确认是**有意改数据**还是**文件被改坏**。

### 处理

有意改数据（加判据、修数据）：确认改动无误后重算清单，并把清单一起提交：

```bash
node tools/verify-offline.js --write
node tools/verify-offline.js
```

文件被改坏/误删：从 git 取回（见 [restore.md](restore.md) C / D）：

```bash
git checkout HEAD -- "data/rules/09-朱鹊桥-解释判据.json"
node tools/verify-offline.js
```

> 实测：写坏文件后 `FAIL 哈希不符`；`git checkout HEAD --` 恢复后回到 `PASS（3/3）`。
> `--write` 只能在**确认新哈希是对的**之后用，否则等于把错误固化成基准。

---

## 7. JSON 坏了 / 判据异常

### 症状

healthcheck 报「data 下有 JSON 无法解析」或「判据库异常」；`ci.sh` 第 4 组红。

### 判断：找出是哪个文件

```bash
node -e 'const fs=require("fs"),path=require("path");(function w(d){for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,e.name);if(e.isDirectory())w(p);else if(e.name.endsWith(".json")){try{JSON.parse(fs.readFileSync(p,"utf8"))}catch(err){console.log(p,err.message)}}}})("data")'
```

无输出 = 全部可解析。再看判据库统计：

```bash
node -e 'const d=JSON.parse(require("fs").readFileSync("data/rules/09-朱鹊桥-解释判据.json","utf8"));const r=d.records;const miss=r.filter(x=>{const a=x.anchor||{};return !a.source_id||a.pdf_page==null||a.book_page==null||a.seq_on_pdf_page==null||!a.quote_sha1});console.log("records",r.length,"missing_anchor",miss.length)'
```

实测正常值：`records 969 missing_anchor 0`。

### 处理

- 手工编辑截断：`git checkout HEAD -- <坏文件>`（见 restore.md C）；
- 已提交的坏数据：`git revert` 那条提交（见 rollback.md C）；
- 恢复后复验：`node tools/verify-offline.js`。

---

## 8. 解读包生成失败或为空

### 症状

`--out brief` 输出为空，或提示「解读包需要 --caliber zhuqiao」。

### 判断

```bash
node bin/bazi.js --date "1990-01-01 00:00" --sex male \
  --caliber zhuqiao --out brief --compact > /tmp/brief.md
wc -c /tmp/brief.md
head -20 /tmp/brief.md
```

实测：179523 字节，开头是 `# 解读包 · 己巳 丙子 丙寅 戊子`。缺 `--caliber zhuqiao` 时会得到一句提示而不是正文。

### 处理

补上缺的参数即可；仍是空则看 stderr，并按 [5](#5-模块自测失败) / [7](#7-json-坏了--判据异常) 排查引擎或数据。

---

## 9. 成品验收 FAIL

### 症状

`ci.sh` 第 3 组红，或 `verify-interpretation.js` 报某项 FAIL。

### 判断

```bash
node tools/verify-interpretation.js out/reading/*.md --briefs out/briefs
```

七项：① 禁词 ② 溯源 ③ 雷同 ④ 自证 ⑤ 点名 ⑥ 逐句 ⑦ 行级。
实测两份成品全 PASS（男稿 2 条标推断、74 处引用全成立；女稿 57 句全挂 key；雷同 4.8%）。

| 失败项 | 含义 | 改法 |
|---|---|---|
| ① 禁词 | 出现书名/页码/「书里说」等内部术语 | 删出处话术，书是内功不是话术 |
| ② 溯源 | 引用的 key 不在解读包里 | 只引用包里有的判据 |
| ③ 雷同 | 两盘整句重复率 ≥10% | 按本盘事实重写 |
| ④ 自证 | 缺四柱/性别/出生 | 补命盘表 |
| ⑤ 点名 | 有板块没点到具体对象 | 每个板块至少点一个具体对象 |
| ⑥ 逐句 | 有句子没挂 key 也没标 `[推断]` | 每句挂 key 或标推断 |
| ⑦ 行级 | `[key#行号]` 行号越界/不成立 | 核对 logic 数组行号 |

### 处理

按上表改 `out/reading/*.md`，改完**必须复跑**：

```bash
node tools/verify-interpretation.js out/reading/*.md --briefs out/briefs
```

---

## 10. 命例文件被提交（隐私）

### 症状

`git ls-files` 里出现 `out/briefs/` 或 `out/reading/`；`ci.sh` 第 5 组红。

### 判断

```bash
git ls-files | grep -E '^out/(briefs|reading)/'
git check-ignore -v out/briefs/x.md
```

第一条有输出 = 已被跟踪；第二条应命中 `.gitignore:9:out/briefs/`。

### 处理：停止跟踪，但保留磁盘文件

```bash
git rm -r --cached --ignore-unmatch out/briefs out/reading
git status --short
git commit -m "fix: 命例数据移出版本库"
git ls-files | grep -E '^out/(briefs|reading)/'    # 应为空
```

实测：`--ignore-unmatch` 让「目录不存在」不报错（不加会 `fatal: pathspec ... did not match`），
提交后文件仍在磁盘上，但再 `git add` 会被 `.gitignore` 拦住。

### 如果已经推送

工作树干净只解决「以后」；已经进历史的要用 [rollback.md](rollback.md) G 重写历史。

---

## 11. 仓库对象损坏

### 症状

```
error: object file .git/objects/... is empty
fatal: loose object ... is corrupt
```

或 `git fsck` 非零退出。

### 判断

```bash
git fsck --no-progress
git count-objects -vH
```

### 处理

**不要**先 `git gc` 试图「修好」——那会加重损坏。直接从最近一份 bundle 恢复
（见 [restore.md](restore.md) A），用 `git fsck` 和 `healthcheck` 确认恢复出的仓库可用后，
再决定是否用恢复出的版本替换现有目录。

---

## 12. 合并冲突标记

### 症状

文件里出现 `<<<<<<<` / `=======` / `>>>>>>>`；healthcheck 第 2 组 ✗。

### 判断

```bash
git grep -nI -E '^(<{7}|={7}|>{7})( |$)'
```

有输出即命中（实测无冲突时无输出、退出码 1）。

### 处理

手工解决冲突，删掉三行标记；或放弃这次合并：

```bash
git merge --abort        # 合并冲突时
git rebase --abort       # rebase 冲突时
```

解决后 `node tools/healthcheck.sh --quick` 复验。

---

## 13. 脚本不可执行

### 症状

`bash: tools/ci.sh: Permission denied`（直接执行而不是 `bash ...` 时）。

### 判断

```bash
ls -l tools/*.sh
```

### 处理

```bash
chmod +x tools/*.sh
bash tools/healthcheck.sh --quick
```

> 本项目文档统一用 `bash tools/xxx.sh` 调用，不依赖执行位；`chmod` 只为方便。

---

## 14. 恢复后 origin 不对

### 症状

从 bundle 克隆后，`git remote -v` 显示 `origin` 是某个 `.bundle` 文件路径；
`git fetch`/`git push` 行为异常。

### 判断

```bash
git remote -v
```

### 处理

```bash
git remote set-url origin https://github.com/corwong1103-alt/bazi-offline.git
git remote -v
git fetch origin
git log --oneline -1 origin/main
```

实测：改指 GitHub 后 `fetch` 正常，`origin/main` 指向远端最新。

---

## 还搞不定

1. 打一份 bundle（[backup.md](backup.md)），把当前状态固定住；
2. 在临时目录里复现，别在原目录反复试；
3. 把 `healthcheck` 的 ✗ 行、报错原文、`git log --oneline -5` 记下来，写进 `docs/CHANGELOG.md` 的「问题」段；
4. 如果这次故障本可以被一条自动检查拦住，按 `docs/CONSTITUTION.md` 第 13 条补一条门禁——每次出事，门禁要多一条。
